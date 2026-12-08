// Runs without network: a fake ClickHouse answers the service. node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { handler, shapeRound, authorized } from "./server.mjs";

function listen(h) {
  return new Promise((ok) => { const s = http.createServer(h).listen(0, () => ok(s)); });
}
const base = (s) => `http://127.0.0.1:${s.address().port}`;

const ROW = { id: "b1", tenant: "1888", game: "big-bad-spins", currency: "ALEA_GC", player: "p1", type: "NORMAL", status: "RESOLVED", end_round: 1, free_spin: 0, buy_feature: 0, bet: 100, win: 2600, balance_before: 87533.8, balance_after: 90033.8, created_at: "2026-11-22 23:11:29", updated_at: "2026-11-22 23:21:40" };

async function setup() {
  const seen = [];
  const fake = await listen((req, res) => {
    let body = ""; req.on("data", (c) => (body += c));
    req.on("end", () => {
      const u = new URL(req.url, "http://x");
      seen.push({ sql: body, params: Object.fromEntries([...u.searchParams].filter(([k]) => k.startsWith("param_") || k === "readonly")), auth: req.headers.authorization });
      res.setHeader("Content-Type", "application/json");
      if (body.includes("max(createdAt)")) return res.end(JSON.stringify({ data: [{ newest: "2026-12-07 00:08:24" }] }));
      if (body.includes("round = {round:String}")) return res.end(JSON.stringify({ data: u.searchParams.get("param_round") === "0053e7b2-79c7-42e0-a8b2-64e04a144ac1" ? [ROW] : [] }));
      if (body.includes("uniqExact")) return res.end(JSON.stringify({ data: [{ game: "virtual-craps", rounds: "79105", players: "4965", first_seen: "2026-10-08 00:33:02" }] }));
      res.statusCode = 400; res.end("bad");
    });
  });
  const cfg = { chUrl: base(fake), chUser: "reader", chPassword: "pw", chDb: "kermadb", tokens: ["secret-1", "secret-2"], perMinute: 1000 };
  const app = await listen(handler(cfg));
  return { fake, app, seen, close: () => { fake.close(); app.close(); } };
}
const get = (s, path, token) => fetch(base(s.app) + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).then(async (r) => ({ status: r.status, body: await r.json() }));

test("health is open and reports how old the data is", async () => {
  const s = await setup();
  try {
    const r = await get(s, "/health");
    assert.equal(r.status, 200);
    assert.equal(r.body.data_until, "2026-12-07T00:08:24Z");
    assert.equal(typeof r.body.lag_minutes, "number");
  } finally { s.close(); }
});

test("rounds need a valid token", async () => {
  const s = await setup();
  try {
    assert.equal((await get(s, "/v1/rounds/0053e7b2-79c7-42e0-a8b2-64e04a144ac1")).status, 401);
    assert.equal((await get(s, "/v1/rounds/0053e7b2-79c7-42e0-a8b2-64e04a144ac1", "wrong")).status, 401);
    assert.equal((await get(s, "/v1/rounds/0053e7b2-79c7-42e0-a8b2-64e04a144ac1", "secret-2")).status, 200);
  } finally { s.close(); }
});

test("a round comes back with totals, steps and the read only flag", async () => {
  const s = await setup();
  try {
    const r = await get(s, "/v1/rounds/0053e7b2-79c7-42e0-a8b2-64e04a144ac1", "secret-1");
    assert.equal(r.body.found, true);
    assert.equal(r.body.game, "big-bad-spins");
    assert.equal(r.body.bet, 100);
    assert.equal(r.body.win, 2600);
    assert.equal(r.body.status, "resolved");
    assert.equal(r.body.steps[0].balance_after, 90033.8);
    const q = s.seen.find((x) => x.sql.includes("round = {round:String}"));
    assert.equal(q.params.readonly, "1");
    assert.equal(q.params.param_round, "0053e7b2-79c7-42e0-a8b2-64e04a144ac1", "the ID travels as a parameter");
    assert.ok(!q.sql.includes("0053e7b2"), "the ID is never inside the SQL text");
    assert.match(q.auth, /^Basic /);
  } finally { s.close(); }
});

test("a missing round is reported as possibly open, never as not existing", async () => {
  const s = await setup();
  try {
    const r = await get(s, "/v1/rounds/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", "secret-1");
    assert.equal(r.status, 200);
    assert.equal(r.body.found, false);
    assert.match(r.body.note, /still be open/);
  } finally { s.close(); }
});

test("bad input is refused before any query runs", async () => {
  const s = await setup();
  try {
    const before = s.seen.length;
    assert.equal((await get(s, "/v1/rounds/x';DROP TABLE bets_v2;--", "secret-1")).status, 400);
    assert.equal((await get(s, "/v1/volume?prefix=al'ea&days=60", "secret-1")).status, 400);
    assert.equal((await get(s, "/v1/volume?prefix=ALEA&days=9999", "secret-1")).status, 400);
    assert.equal(s.seen.length, before);
  } finally { s.close(); }
});

test("volume per game for an operator's currencies", async () => {
  const s = await setup();
  try {
    const r = await get(s, "/v1/volume?prefix=alea&days=60", "secret-1");
    assert.equal(r.body.prefix, "ALEA");
    assert.deepEqual(r.body.games[0], { game: "virtual-craps", rounds: 79105, players: 4965, first_seen: "2026-10-08T00:33:02Z" });
    const q = s.seen.find((x) => x.sql.includes("uniqExact"));
    assert.equal(q.params.param_prefix, "ALEA");
    assert.equal(q.params.param_days, "60");
  } finally { s.close(); }
});

test("only GET is served", async () => {
  const s = await setup();
  try {
    const r = await fetch(base(s.app) + "/v1/rounds/0053e7b2-79c7-42e0-a8b2-64e04a144ac1", { method: "POST", headers: { Authorization: "Bearer secret-1" } });
    assert.equal(r.status, 405);
  } finally { s.close(); }
});

test("helpers", () => {
  assert.equal(authorized("Bearer a", ["a"]), true);
  assert.equal(authorized("Bearer a", []), false);
  assert.equal(authorized(undefined, ["a"]), false);
  assert.equal(shapeRound("r", [], null).found, false);
});
