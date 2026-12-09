// Kerma Support · Telegram intake. Reads messages in operator groups and hands them to support-api as channel events.
// It never writes into a group: answers are posted by a person (same rule as Slack Connect).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const db = createClient(SB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const ok = () => new Response("ok");
async function setting(key: string) { const { data } = await db.from("support_settings").select("value").eq("key", key).maybeSingle(); return data?.value ?? null; }
const later = (p: Promise<unknown>) => { const w = (globalThis as unknown as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime; if (w) w.waitUntil(p.catch((e) => console.error(e))); else p.catch((e) => console.error(e)); };
async function forward(payload: Record<string, unknown>) {
  const r = await fetch(`${SB_URL}/functions/v1/support-api`, { method: "POST", headers: { "Content-Type": "application/json", "x-cron-key": String((await setting("cron_key")) ?? "") }, body: JSON.stringify(payload) });
  console.log("telegram forward", r.status, (await r.text()).slice(0, 200));
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Kerma Support Telegram endpoint");
  // Telegram sends the secret we gave it at setWebhook; anything else is refused
  const secret = await setting("telegram_webhook_secret");
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) return new Response("forbidden", { status: 401 });
  const u = await req.json().catch(() => ({})) as Record<string, any>;
  // The bot was added to or removed from a group: remember it so it can be assigned to an operator
  if (u.my_chat_member) {
    const c = u.my_chat_member.chat ?? {}, st = u.my_chat_member.new_chat_member?.status;
    later(forward({ action: "telegram_group", chat_id: String(c.id), title: String(c.title ?? c.username ?? c.id), kind: String(c.type ?? ""), active: !["left", "kicked"].includes(String(st)) }));
    return ok();
  }
  const m = u.message ?? u.edited_message;
  if (!m || !m.chat || m.from?.is_bot) return ok();
  if (!["group", "supergroup"].includes(String(m.chat.type))) return ok();
  const text = String(m.text ?? m.caption ?? "").trim();
  if (!text) return ok();
  const kerma = String((await setting("telegram_kerma_usernames")) ?? "").toLowerCase().split(",").map((s) => s.trim().replace(/^@/, "")).filter(Boolean);
  const isKerma = !!m.from?.username && kerma.includes(String(m.from.username).toLowerCase());
  const link = m.chat.username ? `https://t.me/${m.chat.username}/${m.message_id}` : (String(m.chat.id).startsWith("-100") ? `https://t.me/c/${String(m.chat.id).slice(4)}/${m.message_id}` : "");
  later(forward({ action: "channel_event", source: "telegram", event: {
    channel: `tg:${m.chat.id}`, ts: String(m.message_id), thread_ts: m.reply_to_message ? String(m.reply_to_message.message_id) : "",
    text, team: isKerma ? "kerma" : "operator", user: String(m.from?.id ?? ""), permalink: link,
  } }));
  return ok();
});
