// Slack side of Kerma Support: the team answers operators from Slack.
//   Events API (message in a ticket thread) and Interactivity (buttons, the answer form) both point here.
//   Every request is checked with SLACK_SIGNING_SECRET. Slack gets its answer at once; the work runs after.
//   A thread reply stays internal until someone presses "Send to operator".
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (() => { try { return String(Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] ?? ""); } catch { return ""; } })();
const SITE = "https://kerma-support.vercel.app";
const db = createClient(SB_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const enc = new TextEncoder();
const ok = (body: unknown = "", status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "Content-Type": typeof body === "string" ? "text/plain" : "application/json" } });
const later = (p: Promise<unknown>) => { const w = (globalThis as unknown as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime; if (w) w.waitUntil(p.catch((e) => console.error("slack-events", e instanceof Error ? e.message : e))); else p.catch(() => {}); };

async function signed(req: Request, raw: string) {
  const secret = (Deno.env.get("SLACK_SIGNING_SECRET") ?? "").trim();
  const ts = req.headers.get("x-slack-request-timestamp") ?? "", sig = req.headers.get("x-slack-signature") ?? "";
  if (!secret || !ts || !sig || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`v0:${ts}:${raw}`)));
  const mine = "v0=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (mine.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < mine.length; i++) diff |= mine.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}
async function setting(key: string) { const { data } = await db.from("support_settings").select("value").eq("key", key).maybeSingle(); return data?.value ?? null; }
async function slack(method: string, body: Record<string, unknown>) {
  const token = (Deno.env.get("SUPPORT_SLACK_BOT_TOKEN") ?? "").trim();
  // Hard rule: writes go only into the internal support channel, never into an operator channel the bot listens to
  if (method.startsWith("chat.") && body.channel && body.channel !== (await setting("slack_channel"))) { console.error("slack blocked: not the support channel", body.channel); return { ok: false, error: "blocked_channel" } as Record<string, unknown>; }
  const r = await fetch(`https://slack.com/api/${method}`, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({})) as Record<string, unknown>;
  if (!d.ok) console.error("slack " + method, d.error, JSON.stringify(d.response_metadata ?? "").slice(0, 300));
  return d;
}
const names = new Map<string, string>();
async function who(user: string) {
  if (names.has(user)) return names.get(user)!;
  // users.info only takes form or query parameters, not a JSON body
  const token = (Deno.env.get("SUPPORT_SLACK_BOT_TOKEN") ?? "").trim();
  const d = await fetch(`https://slack.com/api/users.info?user=${encodeURIComponent(user)}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()).catch(() => ({})) as Record<string, unknown>;
  if (!d.ok) { console.error("slack users.info", d.error); return "Kerma team"; }
  const u = d.user as { real_name?: string; name?: string; profile?: { display_name?: string; real_name?: string } } | undefined;
  const n = u?.profile?.real_name || u?.real_name || u?.profile?.display_name || u?.name || "Kerma team";
  names.set(user, n);
  return n;
}
const num = (n: number) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
function ticketText(ref: string, t: Record<string, unknown>, opLabel: string) {
  const p = String(t.priority);
  const icon = p === "P1" ? ":red_circle:" : p === "P2" ? ":large_orange_circle:" : p === "P3" ? ":large_blue_circle:" : ":white_check_mark:";
  return [
    `${icon} *${p === "AUTO" ? "Answered by assistant" : p}* · ${ref} · ${t.label}${t.status === "closed" ? " · *closed*" : ""}`,
    t.channel === "slack" || t.channel === "telegram" ? `Operator: ${opLabel} · asked in their ${t.channel === "telegram" ? "Telegram group" : "Slack channel"}${t.source_url ? ` (<${t.source_url}|message>)` : ""}` : `Operator: ${opLabel} · ${t.user_email}`,
    t.round_id ? `Round \`${String(t.round_id).slice(0, 8)}\` · status ${t.status}${t.owed ? ` · owed ${num(Number(t.owed))} ${t.currency}` : ""}` : `No round ID · ${t.status}`,
    t.internal ? `Why: ${t.internal}` : "",
    ["win_refused", "settled_check", "auto_closed", "change", "incident"].includes(String(t.kind)) && t.status !== "closed" ? ":lock: *Critical: nothing goes to the operator until someone here approves the answer.*" : "",
  ].filter(Boolean).join("\n");
}
function ticketBlocks(ref: string, t: Record<string, unknown>, opLabel: string) {
  const open = t.status !== "closed";
  const btn = (text: string, action_id: string, style?: string) => ({ type: "button", text: { type: "plain_text", text }, action_id, value: ref, ...(style ? { style } : {}) });
  const actions: Record<string, unknown>[] = [];
  const inChannel = t.channel === "slack" || t.channel === "telegram";
  const botPosts = inChannel && !!t.reply_in_channel;
  if (open && botPosts && t.draft) actions.push(btn(["win_refused", "settled_check", "auto_closed", "change", "incident"].includes(String(t.kind)) ? "Approve and post in their channel" : "Post in their channel", "send_draft", "primary"));
  if (open && botPosts) actions.push(btn(t.draft ? "Edit and post" : "Write answer", "write_answer"));
  if (open && inChannel && !botPosts && t.source_url) actions.push({ type: "button", text: { type: "plain_text", text: "Answer in their channel" }, url: String(t.source_url), action_id: "open_source", style: "primary" });
  if (open && inChannel && !botPosts) actions.push(btn("Mark answered", "mark_answered"));
  if (open && !inChannel && t.draft) actions.push(btn(/already credited by hand/i.test(String(t.internal ?? "")) ? "Approve, send and close" : ["win_refused", "settled_check", "auto_closed", "change", "incident"].includes(String(t.kind)) ? "Approve and send" : "Send proposed answer", "send_draft", "primary"));
  if (open && !inChannel) actions.push(btn(t.draft ? "Edit and send" : "Write answer", "write_answer", t.draft ? undefined : "primary"));
  if (open) actions.push(btn("Assign to me", "assign_me"));
  actions.push(open ? btn("Close", "close") : btn("Reopen", "reopen"));
  actions.push({ type: "button", text: { type: "plain_text", text: "Console" }, url: `${SITE}/console?t=${ref}`, action_id: "console" });
  return [
    { type: "section", text: { type: "mrkdwn", text: ticketText(ref, t, opLabel).slice(0, 2900) } },
    ...(t.question ? [{ type: "context", elements: [{ type: "mrkdwn", text: ("*Operator:* " + String(t.question)).slice(0, 2900) }] }] : []),
    ...(t.draft ? [{ type: "section", text: { type: "mrkdwn", text: ((t.channel === "slack" || t.channel === "telegram" ? `*Proposed answer, check it and post it in their ${t.channel === "telegram" ? "Telegram group" : "channel"}:*\n` : "*Proposed answer:*\n") + String(t.draft)).slice(0, 2900) } }] : []),
    ...(t.assignee ? [{ type: "context", elements: [{ type: "mrkdwn", text: `Assigned to ${t.assignee}` }] }] : []),
    { type: "actions", elements: actions },
    { type: "context", elements: [{ type: "mrkdwn", text: "Reply in this thread to talk to the team. Replies stay internal until you press *Send to operator*." }] },
  ];
}
async function ticket(ref: string) { const { data } = await db.from("support_tickets").select("*").eq("ref", ref).maybeSingle(); return data as Record<string, unknown> | null; }
async function refresh(ref: string) {
  const t = await ticket(ref);
  const ch = await setting("slack_channel");
  if (!t || !t.slack_ts || !ch) return;
  const { data: op } = await db.from("support_operators").select("label").eq("key", t.operator_key).maybeSingle();
  const label = op?.label ?? String(t.operator_key);
  await slack("chat.update", { channel: ch, ts: t.slack_ts, text: ticketText(String(t.ref), t, label), blocks: ticketBlocks(String(t.ref), t, label) });
}
async function say(t: Record<string, unknown>, text: string, broadcast = false) {
  const ch = await setting("slack_channel");
  if (ch && t.slack_ts) await slack("chat.postMessage", { channel: ch, thread_ts: t.slack_ts, text, ...(broadcast ? { reply_broadcast: true } : {}) });
}
// The one way an answer reaches the operator from Slack: shows in their Support Center, same as a console answer
// The bot posts into an operator channel only for a ticket from that channel, when the operator allows it, in the thread of the question
async function postToOperatorThread(t: Record<string, unknown>, text: string) {
  const { data: c } = await db.from("support_channel_cases").select("channel, ts").eq("ticket_ref", String(t.ref)).maybeSingle();
  const { data: op } = await db.from("support_operators").select("bot_replies, slack_channels").eq("key", String(t.operator_key)).maybeSingle();
  if (!c || !op?.bot_replies || !((op.slack_channels as string[]) ?? []).includes(String(c.channel))) return false;
  const token = (Deno.env.get("SUPPORT_SLACK_BOT_TOKEN") ?? "").trim();
  const d = await fetch("https://slack.com/api/chat.postMessage", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8", Authorization: `Bearer ${token}` }, body: JSON.stringify({ channel: c.channel, thread_ts: c.ts, text, unfurl_links: false }) }).then((r) => r.json()).catch(() => ({ ok: false }));
  if (!d.ok) console.error("operator post", d.error);
  return !!d.ok;
}
async function answer(t: Record<string, unknown>, text: string, by: string) {
  const now = new Date().toISOString();
  const id = Number(t.id);
  if (t.channel === "slack" && t.reply_in_channel) {
    if (!(await postToOperatorThread(t, text))) throw new Error("could not post in the operator channel");
    await db.from("support_tickets").update({ reply: text.slice(0, 4000), draft: null, status: "waiting_client", updated_at: now, ...(t.first_response_at ? {} : { first_response_at: now }) }).eq("id", id);
    await db.from("support_ticket_events").insert({ ticket_id: id, actor: by, event: "reply", detail: { text: text.slice(0, 4000), via: "operator channel" } });
    return;
  }
  await db.from("support_tickets").update({ reply: text.slice(0, 4000), draft: null, updated_at: now, ...(t.first_response_at ? {} : { first_response_at: now }) }).eq("id", id);
  await db.from("support_ticket_events").insert({ ticket_id: id, actor: by, event: "reply", detail: { text: text.slice(0, 4000), via: "slack" } });
  // Only general questions become knowledge; incidents, rounds and changes are one off answers
  if (t.question && ["question", "faq_draft"].includes(String(t.kind))) {
    await db.from("support_kb").upsert({ slug: `learned-${id}`, title: String(t.question).slice(0, 160), body: `Operator question: ${t.question}\nAnswer approved by ${by}: ${text.slice(0, 4000)}`, audience: "operator", tags: ["learned"], source_url: `${SITE}/console?t=${t.ref}`, active: true, updated_at: now }, { onConflict: "slug" });
  }
}
async function setStatus(t: Record<string, unknown>, to: string, by: string) {
  if (t.status === to) return;
  await db.from("support_tickets").update({ status: to, closed_at: to === "closed" ? new Date().toISOString() : null, updated_at: new Date().toISOString() }).eq("id", t.id);
  await db.from("support_ticket_events").insert({ ticket_id: t.id, actor: by, event: "status", detail: { from: t.status, to, via: "slack" } });
}

// An operator channel the bot listens to (Slack Connect): hand the message to support-api, which drafts internally and learns
async function onWatched(e: Record<string, unknown>) {
  const token = (Deno.env.get("SUPPORT_SLACK_BOT_TOKEN") ?? "").trim();
  const link = await fetch(`https://slack.com/api/chat.getPermalink?channel=${encodeURIComponent(String(e.channel))}&message_ts=${encodeURIComponent(String(e.ts))}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()).catch(() => ({})) as { permalink?: string };
  const key = await setting("cron_key");
  const r = await fetch(`${SB_URL}/functions/v1/support-api`, { method: "POST", headers: { "Content-Type": "application/json", "x-cron-key": String(key ?? "") }, body: JSON.stringify({ action: "channel_event", event: { channel: e.channel, ts: e.ts, thread_ts: e.thread_ts ?? "", team: e.user_team ?? e.team ?? "", user: e.user, text: e.text, permalink: link.permalink ?? "" } }) });
  console.log("channel_event", r.status, (await r.text()).slice(0, 200));
}
// A message in a ticket thread written by a person: keep it as an internal note and offer to send it
async function onMessage(e: Record<string, unknown>) {
  if (e.bot_id || (e.subtype && e.subtype !== "thread_broadcast") || !e.user || !String(e.text ?? "").trim()) return;
  if (e.channel !== (await setting("slack_channel"))) {
    const { data: w } = await db.from("support_operators").select("key").contains("slack_channels", [String(e.channel)]).maybeSingle();
    if (w) await onWatched(e);
    return;
  }
  if (!e.thread_ts || e.thread_ts === e.ts) return;
  const { data: t } = await db.from("support_tickets").select("*").eq("slack_ts", String(e.thread_ts)).maybeSingle();
  if (!t) return;
  const by = await who(String(e.user));
  const text = String(e.text).replace(/<@[A-Z0-9]+>/g, "").trim();
  const { data: note } = await db.from("support_ticket_events").insert({ ticket_id: t.id, actor: by, event: "note", detail: { text, via: "slack", slack_ts: e.ts } }).select("id").single();
  const { data: op } = await db.from("support_operators").select("label").eq("key", t.operator_key).maybeSingle();
  await slack("chat.postMessage", { channel: e.channel, thread_ts: e.thread_ts, text: `Send this to ${op?.label ?? "the operator"}?`, blocks: [
    { type: "context", elements: [{ type: "mrkdwn", text: `Internal note from ${by}. Send it to *${op?.label ?? "the operator"}* as the answer?` }] },
    { type: "actions", elements: [
      { type: "button", text: { type: "plain_text", text: "Send to operator" }, style: "primary", action_id: "send_note", value: `${t.ref}|${note?.id}`, confirm: { title: { type: "plain_text", text: "Send to operator?" }, text: { type: "mrkdwn", text: text.slice(0, 280) }, confirm: { type: "plain_text", text: "Send" }, deny: { type: "plain_text", text: "Cancel" } } },
      { type: "button", text: { type: "plain_text", text: "Keep internal" }, action_id: "keep_note", value: `${t.ref}|${note?.id}` },
    ] },
  ] });
}

async function onAction(p: Record<string, unknown>) {
  const a = ((p.actions as Record<string, unknown>[]) ?? [])[0] ?? {};
  const id = String(a.action_id ?? ""), value = String(a.value ?? "");
  const user = (p.user as { id?: string })?.id ?? "";
  const by = user ? await who(user) : "Kerma team";
  const ch = (p.channel as { id?: string })?.id ?? (await setting("slack_channel"));
  const msg = p.message as { ts?: string } | undefined;
  if (id === "send_note" || id === "keep_note") {
    const [ref, noteId] = value.split("|");
    const t = await ticket(ref);
    if (!t || !msg?.ts) return;
    if (id === "keep_note") { await slack("chat.update", { channel: ch, ts: msg.ts, text: "Kept internal", blocks: [{ type: "context", elements: [{ type: "mrkdwn", text: `:lock: Kept internal by ${by}` }] }] }); return; }
    const { data: n } = await db.from("support_ticket_events").select("detail").eq("id", Number(noteId)).maybeSingle();
    const d = (n?.detail ?? {}) as { text?: string; sent?: boolean };
    if (!d.text) return;
    if (d.sent) return; // pressed twice: the operator gets it once
    await db.from("support_ticket_events").update({ detail: { ...d, sent: true } }).eq("id", Number(noteId));
    await answer(t, d.text, by);
    await slack("chat.update", { channel: ch, ts: msg.ts, text: "Sent to operator", blocks: [{ type: "context", elements: [{ type: "mrkdwn", text: `:white_check_mark: Sent to the operator by ${by}` }] }] });
    await refresh(ref);
    return;
  }
  const t = await ticket(value);
  if (!t) return;
  if (id === "send_draft") {
    if (!t.draft) return;
    await answer(t, String(t.draft), by);
    // Nothing left to do when the operator already credited the player: approving closes the request too
    const done = /already credited by hand/i.test(String(t.internal ?? ""));
    if (done) await setStatus(t, "closed", by);
    await say(t, `:white_check_mark: ${by} sent the proposed answer to the operator${done ? " and closed the request" : ""}:\n> ${String(t.draft).slice(0, 1500).replace(/\n/g, "\n> ")}`);
  } else if (id === "mark_answered") {
    // Answered by hand in the operator's own channel: the clock stops, the request waits for the operator
    const now = new Date().toISOString();
    await db.from("support_tickets").update({ first_response_at: t.first_response_at ?? now, draft: null, status: "waiting_client", updated_at: now }).eq("id", t.id);
    await db.from("support_ticket_events").insert({ ticket_id: t.id, actor: by, event: "status", detail: { to: "waiting_client", via: "slack", note: "answered in the operator channel" } });
    await say(t, `:white_check_mark: ${by} answered in the operator's channel. Waiting for the operator now.`);
  } else if (id === "assign_me") {
    await db.from("support_tickets").update({ assignee: by, updated_at: new Date().toISOString() }).eq("id", t.id);
    await db.from("support_ticket_events").insert({ ticket_id: t.id, actor: by, event: "assigned", detail: { to: by, via: "slack" } });
    await say(t, `:bust_in_silhouette: ${by} took this`);
  } else if (id === "close" || id === "reopen") {
    await setStatus(t, id === "close" ? "closed" : "open", by);
    await say(t, id === "close" ? `:lock: Closed by ${by}` : `:unlock: Reopened by ${by}`);
  }
  await refresh(String(t.ref));
}

async function onSubmit(p: Record<string, unknown>) {
  const v = p.view as { private_metadata?: string; state?: { values?: Record<string, Record<string, { value?: string; selected_options?: { value: string }[] }>> } };
  const ref = String(v.private_metadata ?? "");
  const text = String(v.state?.values?.answer?.text?.value ?? "").trim();
  const close = (v.state?.values?.after?.close?.selected_options ?? []).some((o) => o.value === "close");
  const t = await ticket(ref);
  if (!t || !text) return;
  const by = await who((p.user as { id?: string })?.id ?? "");
  await answer(t, text, by);
  if (close) await setStatus(t, "closed", by);
  await say(t, `:white_check_mark: ${by} answered the operator${close ? " and closed the request" : ""}:\n> ${text.slice(0, 1500).replace(/\n/g, "\n> ")}`);
  await refresh(ref);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return ok("Kerma Support Slack endpoint", 200);
  const raw = await req.text();
  if (!(await signed(req, raw))) return ok("bad signature", 401);
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const b = JSON.parse(raw) as Record<string, unknown>;
    if (b.type === "url_verification") return ok({ challenge: b.challenge });
    if (b.type === "event_callback") {
      const eid = String(b.event_id ?? "");
      if (eid) { const { error } = await db.from("support_slack_events").insert({ event_id: eid }); if (error) return ok(); } // already seen: a Slack retry
      const e = (b.event ?? {}) as Record<string, unknown>;
      if (e.type === "message") later(onMessage(e));
    }
    return ok();
  }
  // Slash command /kerma: round checks and the queue, for the Kerma team in the support channel only. Answers are private (ephemeral).
  const form = new URLSearchParams(raw);
  if (form.get("command")) {
    if (form.get("channel_id") !== (await setting("slack_channel"))) return ok({ response_type: "ephemeral", text: "Use /kerma in the Kerma support channel." });
    const [sub, arg] = String(form.get("text") ?? "").trim().split(/\s+/);
    const url = String(form.get("response_url") ?? "");
    const call = async (payload: Record<string, unknown>) => {
      const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/support-api`, { method: "POST", headers: { "Content-Type": "application/json", "x-cron-key": (await setting("cron_key")) ?? "" }, body: JSON.stringify(payload) }).then((x) => x.json()).catch(() => ({ text: "The support service did not answer." }));
      await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ response_type: "ephemeral", text: String(r.text ?? r.error ?? "No answer.").slice(0, 3000) }) });
    };
    if (sub === "round") { later(call({ action: "team_round", round: arg ?? "" })); return ok({ response_type: "ephemeral", text: `Checking round ${(arg ?? "").slice(0, 8)}…` }); }
    if (sub === "status") { later(call({ action: "digest", post: false })); return ok({ response_type: "ephemeral", text: "Getting the queue…" }); }
    return ok({ response_type: "ephemeral", text: "*/kerma round <round ID>*: what happened in a round, its money steps and any request for it\n*/kerma status*: open requests, overdue, waiting for approval" });
  }
  // Interactivity: buttons and the answer form arrive form encoded
  const p = JSON.parse(form.get("payload") ?? "{}") as Record<string, unknown>;
  if (p.type === "block_actions") {
    const a = ((p.actions as Record<string, unknown>[]) ?? [])[0] ?? {};
    if (a.action_id === "console" || a.action_id === "open_source") return ok();
    if (a.action_id === "write_answer") {
      // the form has to open within 3 seconds of the click, so this runs before Slack gets its answer
      const t = await ticket(String(a.value ?? ""));
      if (t) await slack("views.open", { trigger_id: p.trigger_id, view: {
        type: "modal", callback_id: "answer", private_metadata: t.ref, title: { type: "plain_text", text: `Answer ${t.ref}` }, submit: { type: "plain_text", text: "Send to operator" }, close: { type: "plain_text", text: "Cancel" },
        blocks: [
          { type: "context", elements: [{ type: "mrkdwn", text: (`*${t.label}*\n` + String(t.question ?? t.reply ?? "")).slice(0, 2900) }] },
          { type: "input", block_id: "answer", label: { type: "plain_text", text: "Answer for the operator" }, element: { type: "plain_text_input", action_id: "text", multiline: true, ...(t.draft ? { initial_value: String(t.draft).slice(0, 2900) } : {}) } },
          { type: "input", block_id: "after", optional: true, label: { type: "plain_text", text: "After sending" }, element: { type: "checkboxes", action_id: "close", options: [{ text: { type: "plain_text", text: "Close the request" }, value: "close" }] } },
        ],
      } });
      return ok();
    }
    later(onAction(p));
    return ok();
  }
  if (p.type === "view_submission") { later(onSubmit(p)); return ok(); }
  return ok();
});
