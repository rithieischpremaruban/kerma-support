// Play volume per game (rounds and players from Kerma's ClickHouse), for the Issues page. Kerma team sign in only, read only.
// Small on purpose: same staff token check as support-api. Fold into support-api once functions deploy from GitHub.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (() => { try { return String(Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] ?? ""); } catch { return ""; } })();
const db = createClient(SB_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", ...CORS } });

const enc = new TextEncoder();
const keyP = crypto.subtle.importKey("raw", enc.encode("kerma-support:" + SERVICE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function verify(token: string) {
  if (!token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (b64(await crypto.subtle.sign("HMAC", await keyP, enc.encode(body))) !== sig) return null;
  try { const p = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/"))); return p.exp > Date.now() ? p : null; } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const p = await verify((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")) as { email?: string; staff?: boolean } | null;
  if (!p?.staff || !p.email) return json({ error: "Kerma team sign in needed." }, 401);
  const { data: me } = await db.from("support_staff").select("active").eq("email", p.email).maybeSingle();
  if (!me?.active) return json({ error: "Kerma team sign in needed." }, 401);
  const { data, error } = await db.from("support_game_volume").select("operator_key, game, days, rounds, players, data_until").not("game", "is", null);
  if (error) return json({ error: error.message }, 500);
  return json({ volume: data ?? [] });
});
