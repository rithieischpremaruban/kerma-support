# Kerma Support

Operator support for Kerma Games, running in shadow mode. Operators ask about rounds and games in the client portal. An assistant reads the round in Kerma's back office (read only), answers what it can and opens a ticket for everything that needs a person. The Kerma team works the tickets in the support console.

Live: https://kerma-support.vercel.app (Kerma team only, one time code by email)

## Parts

| Folder | What | Hosted on |
| --- | --- | --- |
| `site/` | Static site: overview, client portal, support console, operators, knowledge, insights | Vercel project `kerma-support` |
| `supabase/functions/support-api/` | The whole backend in one edge function | Supabase project `kerma-support` (iuaugijqqnzfsrjebdxh), function `support-api`, JWT verification off (own tokens) |
| `supabase/eval/cases.json` | Test set for the assistant (24 cases, EN, ES, PT) | run from the browser against the live API |

## How a request is handled

1. The operator message goes to `support-api` (`action: ask`).
2. If `ANTHROPIC_API_KEY` is set, Claude reads the message: language, intent (`round`, `incident`, `question`, `other`) and, for questions, a draft answer from the knowledge base (`support_kb`).
3. Round IDs are handled by fixed rules only, never by the model:
   - finished: answered and closed
   - unpaid with win 0: loss, nothing owed, closed
   - unpaid with a win: P3, or P2 at 1,000x the bet or more, or when 5 or more credits were refused on the same wallet and operator within 15 minutes
   - failed: bet not taken, closed
   - round of another wallet: blocked and logged
   - round not readable: P3 manual check
4. Incidents (game down for several players) become P2.
5. Questions: with `review_mode` on, the draft waits in the console; the team sends it, and every sent answer is saved to the knowledge base. The Knowledge page (`/knowledge`) lets the team edit, add or switch off entries.
6. Replies are translated into the operator's language; numbers, IDs and amounts stay unchanged.
7. Every new ticket and every status change is posted to Slack.

The back office is only read. The function sends no mutations to Tequity and refuses any query containing `mutation`, except the login call.

## Secrets (Supabase, project kerma-support, Edge Functions, Secrets)

| Name | Purpose | Needed for |
| --- | --- | --- |
| `RESEND_API_KEY` | Sends one time sign in codes from support@kermagames.com | Team login |
| `SUPPORT_SLACK_BOT_TOKEN` | Bot "Kerma Support" in the Kerma Slack workspace | Slack notifications |
| `ANTHROPIC_API_KEY` | Claude for language, intent, answers and translation | AI layer (without it the rules still work) |
| `TEQUITY_EMAIL`, `TEQUITY_PASSWORD` | Reporting account, needs the `gameplay` permission, never `closeTransaction` | Live round data (without it: snapshot only) |
| `SUPPORT_MODEL` (optional) | Model ID, default `claude-sonnet-5-5` | |

Never commit secrets to this repository.

## Settings (table `support_settings`)

| Key | Value |
| --- | --- |
| `slack_channel` | Slack channel ID for notifications |
| `staff_domains` | Comma separated email domains allowed to sign in, e.g. `kermagames.com` |
| `review_mode` | `on`: assistant answers wait for review. `off`: assistant answers questions directly |

## Tables

- `support_staff`: Kerma team members (email, name, role, active). Anyone on a `staff_domains` domain is added on first sign in. Set `active = false` to lock someone out.
- `support_login_codes`: hashed one time codes, 10 minutes, 5 attempts, 3 codes per 15 minutes.
- `support_operators`, `support_users`: operators with their wallets, and the people allowed to open tickets for them. Managed on the Operators page (`/operators`): every Kerma user can view, only `admin` in `support_staff` can create operators, edit wallets and switch people on or off. The client portal demo lists every operator with an active person.
- `support_tickets`, `support_ticket_events`: tickets (ref `KS-00001`), status, priority, SLA, draft, question, and the full history.
- `support_rounds_cache`: rounds read from the back office (snapshot of 3 Dec 2026 until live access exists).
- `support_refused_credits`: refused credits used to detect wallet incidents.
- `support_kb`: knowledge base. `audience = operator` entries are used by the assistant; `learned-*` entries come from answers the team sent.

All tables have row level security on and no policies; only the edge function (service role) reads and writes them.

## Deploy

Site: deploy `site/` to the Vercel project `kerma-support` (static, no build step).

Backend: deploy `supabase/functions/support-api/index.ts` as function `support-api` with JWT verification off:

```
supabase functions deploy support-api --project-ref iuaugijqqnzfsrjebdxh --no-verify-jwt
```

## Open points

- `gameplay` permission on the reporting account, then live data, replay links and live insights.
- Summary of RTP and max win per game from the math team.
- Bet limits per operator and currency.
- Decisions: who re-sends refused wins, automatic retry, compensation policy.
