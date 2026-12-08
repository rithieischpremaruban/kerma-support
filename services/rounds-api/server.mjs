// Kerma rounds API: a small read only service in front of Kerma's ClickHouse.
// It answers three questions for the support tool and nothing else:
//   GET /health                         is the service up, and how fresh is the data
//   GET /v1/rounds/:roundId             every step of one round (bets, wins, balances, times)
//   GET /v1/volume?prefix=ALEA&days=60  rounds and players per game for one operator's currencies
// Every query is fixed; inputs travel as ClickHouse query parameters, never inside the SQL text.
import http from "node:http";
import { timingSafeEqual, createHash } from "node:crypto";

const env = (k, d) => (process.env[k] ?? d ?? "").trim();
const CFG = {
  port: Number(env("PORT", "8080")),
  chUrl: env("CLICKHOUSE_URL"), // e.g. https://abc123.us-east-2.aws.clickhouse.cloud:8443
  chUser: env("CLICKHOUSE_USER"),
  chPassword: env("CLICKHOUSE_PASSWORD"),
  chDb: env("CLICKHOUSE_DATABASE", "kermadb"),
  tokens: env("SERVICE_TOKENS").split(",").map((t) => t.trim()).filter(Boolean),
  perMinute: Number(env("RATE_PER_MINUTE", "120")),
};

const ROUND_ID = /^[A-Za-z0-9-]{8,64}$/;
const PREFIX = /^[A-Z0-9_-]{2,20}$/;

// ---------- ClickHouse, read only ----------
export async function ch(sql, params = {}, cfg = CFG) {
  const u = new URL(cfg.chUrl);
  u.searchParams.set("database", cfg.chDb);
  u.searchParams.set("default_format", "JSON");
  u.searchParams.set("readonly", "1");
  u.searchParams.set("max_execution_time", "20");
  u.searchParams.set("max_result_rows", "5000");
  for (const [k, v] of Object.entries(params)) u.searchParams.set(`param_${k}`, String(v));
  const r = await fetch(u, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${cfg.chUser}:${cfg.chPassword}`).toString("base64"), "Content-Type": "text/plain" },
    body: sql,
    signal: AbortSignal.timeout(25000),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`clickhouse ${r.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text).data ?? [];
}

// A bet row can be written more than once as it settles: keep its latest version, then order the steps in time
const Q_ROUND = `
SELECT * FROM (
  SELECT id, tenant, game, currency, player, type, status, isEndRound AS end_round, isFreeSpin AS free_spin, isBuyFeature AS buy_feature,
         betAmount AS bet, winAmount AS win, startingBalance AS balance_before, endingBalance AS balance_after,
         toString(createdAt) AS created_at, toString(updatedAt) AS updated_at
  FROM bets_v2
  WHERE round = {round:String} AND isDemo = 0
  ORDER BY updatedAt DESC
  LIMIT 1 BY id
)
ORDER BY created_at, updated_at
LIMIT 2000`;
const Q_FRESH = `SELECT toString(max(createdAt)) AS newest FROM bets_v2 WHERE createdAt > now() - INTERVAL 7 DAY`;
const Q_VOLUME = `
SELECT game, uniqExact(round) AS rounds, uniqExact(player) AS players, toString(min(createdAt)) AS first_seen
FROM bets_v2
WHERE createdAt >= now() - toIntervalDay({days:UInt16}) AND startsWith(currency, {prefix:String}) AND isDemo = 0
GROUP BY game ORDER BY rounds DESC`;

const n = (v) => Math.round(Number(v) * 100) / 100;
const utc = (s) => (s ? s.replace(" ", "T") + "Z" : null);

export function shapeRound(roundId, rows, newest) {
  if (!rows.length) {
    // Only finished rounds reach ClickHouse. Missing means open, not yet imported, or a wrong ID; never "does not exist".
    return { round_id: roundId, found: false, note: "Not in Kerma's analytics data. The round may still be open, may not be imported yet, or the ID may be wrong.", data_until: utc(newest) };
  }
  const first = rows[0], last = rows[rows.length - 1];
  const bet = rows.reduce((a, r) => a + Number(r.bet), 0), win = rows.reduce((a, r) => a + Number(r.win), 0);
  return {
    round_id: roundId,
    found: true,
    tenant: first.tenant,
    game: first.game,
    currency: first.currency,
    player: first.player,
    status: rows.every((r) => r.status === "RESOLVED") ? "resolved" : String(last.status).toLowerCase(),
    ended: rows.some((r) => Number(r.end_round) === 1),
    opened_at: utc(first.created_at),
    closed_at: utc(rows.reduce((m, r) => (r.updated_at > m ? r.updated_at : m), first.updated_at)),
    bet: n(bet),
    win: n(win),
    buy_feature: rows.some((r) => Number(r.buy_feature) === 1),
    free_spins: rows.filter((r) => Number(r.free_spin) === 1).length,
    steps: rows.map((r) => ({ at: utc(r.created_at), bet: n(r.bet), win: n(r.win), free_spin: Number(r.free_spin) === 1, buy_feature: Number(r.buy_feature) === 1, end_round: Number(r.end_round) === 1, balance_before: n(r.balance_before), balance_after: n(r.balance_after) })),
    data_until: utc(newest),
    note: "Kerma game server records. The operator wallet's answer to the credit is not in this data.",
  };
}

// ---------- auth and limits ----------
const hash = (s) => createHash("sha256").update(s).digest();
export function authorized(header, tokens = CFG.tokens) {
  const m = /^Bearer\s+(.+)$/i.exec(header ?? "");
  if (!m || !tokens.length) return false;
  const got = hash(m[1].trim());
  return tokens.some((t) => timingSafeEqual(got, hash(t)));
}
const hits = new Map();
function limited(ip, max = CFG.perMinute) {
  const now = Date.now(), w = hits.get(ip)?.filter((t) => now - t < 60000) ?? [];
  w.push(now); hits.set(ip, w);
  return w.length > max;
}

// ---------- http ----------
function send(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(body));
}
let freshCache = { at: 0, newest: null };
async function newest(cfg) {
  if (Date.now() - freshCache.at < 60000) return freshCache.newest;
  const [r] = await ch(Q_FRESH, {}, cfg);
  freshCache = { at: Date.now(), newest: r?.newest ?? null };
  return freshCache.newest;
}

export function handler(cfg = CFG) {
  return async (req, res) => {
    const url = new URL(req.url, "http://x");
    const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",")[0].trim();
    try {
      if (req.method !== "GET") return send(res, 405, { error: "GET only" });
      if (url.pathname === "/health") {
        const nw = await newest(cfg);
        const lag = nw ? Math.round((Date.now() - Date.parse(utc(nw))) / 60000) : null;
        return send(res, 200, { ok: true, data_until: utc(nw), lag_minutes: lag });
      }
      if (!authorized(req.headers.authorization, cfg.tokens)) return send(res, 401, { error: "token needed" });
      if (limited(ip, cfg.perMinute)) return send(res, 429, { error: "too many requests" });
      const m = /^\/v1\/rounds\/([^/]+)$/.exec(url.pathname);
      if (m) {
        const id = decodeURIComponent(m[1]);
        if (!ROUND_ID.test(id)) return send(res, 400, { error: "not a round ID" });
        const [rows, nw] = await Promise.all([ch(Q_ROUND, { round: id }, cfg), newest(cfg)]);
        return send(res, 200, shapeRound(id, rows, nw));
      }
      if (url.pathname === "/v1/volume") {
        const prefix = String(url.searchParams.get("prefix") ?? "").toUpperCase(), days = Number(url.searchParams.get("days") ?? 60);
        if (!PREFIX.test(prefix) || !Number.isInteger(days) || days < 1 || days > 366) return send(res, 400, { error: "prefix (for example ALEA) and days 1 to 366 needed" });
        const [rows, nw] = await Promise.all([ch(Q_VOLUME, { prefix, days }, cfg), newest(cfg)]);
        return send(res, 200, { prefix, days, data_until: utc(nw), games: rows.map((r) => ({ game: r.game, rounds: Number(r.rounds), players: Number(r.players), first_seen: utc(r.first_seen) })) });
      }
      return send(res, 404, { error: "not found" });
    } catch (e) {
      console.error(new Date().toISOString(), url.pathname.replace(/\/v1\/rounds\/.+/, "/v1/rounds/:id"), e instanceof Error ? e.message : e);
      return send(res, 502, { error: "data source unavailable" });
    }
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const missing = ["chUrl", "chUser", "chPassword"].filter((k) => !CFG[k]);
  if (missing.length || !CFG.tokens.length) {
    console.error("missing settings:", [...missing.map((k) => ({ chUrl: "CLICKHOUSE_URL", chUser: "CLICKHOUSE_USER", chPassword: "CLICKHOUSE_PASSWORD" })[k]), ...(CFG.tokens.length ? [] : ["SERVICE_TOKENS"])].join(", "));
    process.exit(1);
  }
  http.createServer(handler()).listen(CFG.port, () => console.log(`rounds api on :${CFG.port}`));
}
