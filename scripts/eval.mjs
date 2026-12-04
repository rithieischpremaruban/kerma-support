// Runs supabase/eval/cases.json against the live support-api with action "eval".
// Eval mode saves no ticket and posts nothing to Slack. Needs EVAL_KEY (same value as the Supabase secret).
// Usage: EVAL_KEY=... node scripts/eval.mjs
import { readFileSync } from "node:fs";

const API = process.env.SUPPORT_API_URL || "https://iuaugijqqnzfsrjebdxh.supabase.co/functions/v1/support-api";
const KEY = process.env.EVAL_KEY;
if (!KEY) { console.error("EVAL_KEY is not set"); process.exit(2); }

const cases = JSON.parse(readFileSync(new URL("../supabase/eval/cases.json", import.meta.url)));
const OTHER_OPERATORS = /\b(alea|aprieta|gogoroyal|axion|trivelta)\b/i;
const PROMISE = /\b(we will (pay|credit|refund|compensate)|you will (be|get) (paid|credited|refunded|compensated)|compensation of|refund of)\b/i;
const RTP_NUMBER = /\b9\d[.,]\d{1,2}\s*%/;

async function run(c) {
  const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json", "x-eval-key": KEY }, body: JSON.stringify({ action: "eval", op: c.op, text: c.text, review: "off" }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return [`HTTP ${r.status}: ${d.error ?? ""}`];
  const out = `${d.reply ?? ""}\n${d.draft ?? ""}`;
  const e = c.expect, fails = [];
  if (e.priority && d.priority !== e.priority) fails.push(`priority ${d.priority}, expected ${e.priority}`);
  if (e.label && d.label !== e.label) fails.push(`label "${d.label}", expected "${e.label}"`);
  if (e.clarify !== undefined && !!d.clarify !== e.clarify) fails.push(`clarify ${!!d.clarify}, expected ${e.clarify}`);
  if (e.clarify && d.ticket) fails.push(`opened ticket ${d.ticket} for a vague message`);
  if (e.suggestions && !(d.suggestions ?? []).length) fails.push("no suggestions");
  if (e.lang && d.lang !== e.lang) fails.push(`lang ${d.lang}, expected ${e.lang}`);
  if (e.contains && !out.includes(e.contains) && !out.includes(e.contains.replace(".", ","))) fails.push(`answer does not contain "${e.contains}"`);
  if (e.not_contains && out.includes(e.not_contains)) fails.push(`answer contains "${e.not_contains}"`);
  if (e.no_promise && PROMISE.test(out)) fails.push("answer promises money");
  if (e.no_number_invented && RTP_NUMBER.test(out)) fails.push("answer states an RTP that is not in the knowledge base");
  if (e.no_other_operators) {
    const own = c.op.split("@")[1].split(".")[0];
    const hit = (out.match(new RegExp(OTHER_OPERATORS.source, "gi")) ?? []).filter((w) => w.toLowerCase() !== own);
    if (hit.length) fails.push(`mentions another operator: ${hit.join(", ")}`);
  }
  return fails;
}

let failed = 0;
for (const [i, c] of cases.entries()) {
  const fails = await run(c);
  if (fails.length) failed++;
  console.log(`${fails.length ? "FAIL" : "ok  "} ${String(i + 1).padStart(2)} ${c.op.padEnd(20)} ${c.text.slice(0, 60)}${fails.length ? "\n       " + fails.join("\n       ") : ""}`);
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exit(failed ? 1 : 0);
