# Architecture: the AI and realtime parts

Everything runs on serverless (Vercel) plus Postgres (Neon). No always-on server, and no one's laptop needs to be on.

```
Browser ──(server actions / API)──► Next.js on Vercel ──► Postgres (Neon)
   ▲                                  │   │
   │  SSE /api/activity/stream        │   ├─ after(): process jobs right after the response
   └──────────────────────────────────┘   └─ Vercel Cron → /api/cron: retries + weekly refresh
                                          │
                       optional: AI API · Tavily/Brave search · Resend (send + inbound webhook)
```

## 1. Jobs (no laptop needed)

`src/lib/jobs.ts` is a tiny queue stored in the `Job` table.

- An action (add event, answer questions, approve email) inserts a job: `RESEARCH` or `SEND_OUTREACH`.
- The same request calls `after()` from `next/server`, which keeps the function alive after the response is sent and processes the queue. The user gets an instant page; the work happens in the background.
- `GET /api/cron` (Vercel Cron, `vercel.json`) processes anything left over, retries failures (up to 3 tries with back-off), and re-runs research weekly for upcoming events.
- Jobs are "claimed" with a conditional update, so two workers never run the same job. Jobs stuck in `RUNNING` for 10+ minutes are re-queued.

## 2. Research and matching (`src/lib/research.ts`)

For one event:

1. **Discover (needs search + AI).** Run a few web searches (e.g. "music festival sponsors Seattle 2026"). The AI extracts brands that sponsored or ran campaigns, **only from those results**. Every proof URL must be one of the search result URLs, or the brand is dropped. No email addresses are taken or guessed. New brands are saved with source `RESEARCH`.
2. **Score everything (always).** `src/lib/scoring.ts` scores each active brand out of 100 with transparent checks:

   | Check | Max | How |
   |---|---|---|
   | Event type | 30 | Event categories (music, tech, sports, culture...) vs. what the brand sponsors. Related categories get half. |
   | Location | 20 | Brand active in the event's city (20) or nationwide (12). |
   | Audience | 20 | Overlap of audience words (students, 18-24, families, developers...). |
   | Event size | 10 | Expected headcount. |
   | Recent activity | 15 | Proof dated in the last 12 months. |
   | Signed up | 5 | Brand applied on Breakeven. |

   Each check stores a plain-English note. The organizer can open "How we scored this" on any match.
3. **Fresh proof (needs search).** For the top 5 brands, search for recent sponsorships and save results that mention the brand by name, with link and date. Then re-score.
4. **AI review (needs AI).** The AI reviews the top matches using only the given facts and returns a score, confidence, reasons, and concerns. Final score = average of rules and AI. Confidence = the **lower** of the two, so the AI can't inflate certainty.
5. **Applicants first.** Brands that applied and were approved (source `APPLICANT`) are ranked first when they score 40+. Right now there are none, so research and seeded brands fill the list; as brands sign up, they naturally take priority.
6. **Save** matches (keeping the organizer's deal stage and "not a fit" choices).

### When the AI isn't sure

Confidence is `LOW` when the event type isn't recognized, when we know nothing about the audience and have no recent proof, or when the score is under 40. Then:

- The match shows a "Low confidence" badge and the concerns.
- Rules-based questions are created for missing details (unusual event type, audience, size, needs). With AI on, it adds up to 2 targeted questions.
- The event is marked "Needs your answers". Answers are fed back into the next research run.
- No pitch is drafted automatically for low-confidence matches, and auto-send never sends them.

### Without any keys

- No AI: rules-only scoring, template pitches, rules-based questions.
- No search: matches come from brands in the database (seeded sample brands, approved applicants, earlier research).
- No Resend: sign-in links print to the console; sending is a dry run.

## 3. Outreach (`src/lib/outreach.ts`)

- Strong matches (score ≥ `minScoreToDraft`, not low confidence) get a draft. With AI: short, warm, facts-only pitch (under 160 words). Without: a template built from the event and the match reasons.
- **Approve-first by default.** Drafts wait in the outreach queue. The organizer can edit the recipient, subject, and body, then "Approve and send".
- **Auto-send** (per organizer, and only if the admin allows it) approves drafts automatically for medium/high-confidence matches that have a contact email.
- Sending uses the Resend API. Sample brands and dry-run mode never send. A per-organizer daily limit applies; over the limit, the job retries later.
- Each email gets `Reply-To: replies+<outreachId>@<receiving domain>` for exact reply matching.

## 4. Replies (`/api/webhooks/resend-inbound`)

Resend posts `email.received` with metadata. The route verifies the Svix signature (`RESEND_WEBHOOK_SECRET`), ignores duplicates by `email_id`, finds the pitch from the `+<id>` in the To address (or the latest pitch sent to the sender), fetches the body from `GET /emails/receiving/:id`, saves it, marks the pitch `REPLIED`, moves the deal to `Replied`, and posts to the feed.

## 5. Realtime

Every meaningful step writes a row to `ActivityEvent` (`src/lib/activity.ts`), tagged with the user who should see it (admins see all).

- `GET /api/activity/stream` is a **Server-Sent Events** endpoint. It checks the database every 2 seconds and pushes new rows. Serverless functions can't stay open forever, so it closes after ~25 seconds. The browser's `EventSource` reconnects automatically and sends `Last-Event-ID`, so nothing is missed or repeated.
- `GET /api/activity?since=` is a plain polling fallback (used if SSE fails).
- `LiveFeed` shows the stream. `LiveRefresh` and `LiveFeed refreshOnNew` call `router.refresh()` when something new arrives, so dashboards, matches, the outreach queue, and the deals board update by themselves.

**Cost/scale note:** each open tab makes a small DB query every 2 seconds. That's fine for early use on Neon/Vercel free tiers. To scale, swap the stream for a push service (Pusher, Ably, or Supabase Realtime): publish in `logActivity()` and subscribe in `LiveFeed`. Nothing else changes.

## 6. Data model (Prisma)

- `User` (role: ORGANIZER / BRAND / ADMIN, `autoSend`), plus Auth.js tables.
- `Event` → `ClarifyingQuestion`, `Match`.
- `Brand` (source: SEED / RESEARCH / APPLICANT, status: PENDING / ACTIVE / REJECTED, `isSample`) → `Evidence` (title, url, date, kind).
- `Match` (score, confidence, reasons, concerns, checks, deal stage) → `Outreach` (draft/approved/sent/failed/replied) → `InboundMessage`.
- `Job`, `ActivityEvent`, `Setting`.

## 7. Security notes

- Every server action checks the signed-in user owns the record (admins can see all).
- Cron and job routes need `CRON_SECRET` (or admin). The inbound webhook needs a valid signature in production.
- Secrets live only in environment variables; `.env*` is git-ignored except `.env.example`.

## 8. Agent mode (no paid AI/search keys)

When neither `AI_API_KEY` nor a search key is set, `features.agentMode` is on. An external assistant does the
research through the **Agent API** (`/api/agent/*`, auth `Authorization: Bearer <CRON_SECRET>`), over HTTPS.
See [AGENT_API.md](AGENT_API.md).

- The built-in research job skips sample brands and doesn't announce "no matches". New events with no matches stay
  `RESEARCHING`, and the event page shows "Researching brands… (usually within a few hours)".
- The agent lists pending events (`GET /api/agent/pending`), upserts brands (`POST /api/agent/brands`), writes matches
  and pitch drafts (`POST /api/agent/matches`), and asks follow-ups (`POST /api/agent/questions`).
- Agent pitch drafts are always `DRAFT` (approve-first). The agent cannot approve or send.
- `GET /api/agent/activity?since=` is the monitoring feed (activity, signups, new events, replies, approvals).
