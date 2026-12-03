# Breakeven Events

**Get sponsors for your event. Break even.**

Organizers tell Breakeven about their event. The AI finds brands that fit, shows *why* (a score, plain reasons, and proof with links and dates), writes a personal pitch email for each one, and sends it after the organizer approves. Replies land on a deals board.

Website: https://breakevenevents.com (set with `NEXT_PUBLIC_SITE_URL`)

---

## What's inside

| Area | What it does |
|---|---|
| Marketing site | Home, How it works, For organizers, For brands, Pricing (placeholder), FAQ. SEO: metadata, OpenGraph image, `sitemap.xml`, `robots.txt`, JSON-LD (Organization + FAQ). |
| Sign in | Email magic link (Auth.js + Resend). No passwords. |
| Organizer dashboard | 3-step "add event" wizard, matches with scores/reasons/proof, clarifying questions when the AI isn't sure, outreach queue (edit / approve / send), deals board (Suggested → Contacted → Replied → Negotiating → Won / Lost), live activity, settings (approve-first or auto-send). |
| Brand portal | Apply, edit profile, see matching events, click "I'm interested". |
| Admin | Approve/reject brands, manage users and roles, see all activity live, platform settings (auto-send kill switch, limits), integration status, run jobs. |
| AI research | Finds brands, stores proof, scores matches transparently, asks questions when unsure, drafts pitches. Works with no keys (rules + templates + sample brands). |
| Background jobs | Database job queue. Runs right after each request and from a Vercel Cron route. **Your laptop does not need to be on.** |
| Realtime | Live feed and auto-refreshing dashboards via Server-Sent Events from the database (polling fallback). |
| Reply tracking | Webhook for Resend inbound email. Replies are linked to the pitch and move the deal to "Replied". |

How the AI and realtime parts work: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Agent API (external assistant does the research for free): [docs/AGENT_API.md](docs/AGENT_API.md).

Stack: Next.js 15 (App Router, TypeScript), Tailwind CSS 4, Prisma 6 + Postgres (Neon), Auth.js v5 + Resend.

---

## Environment variables

Copy `.env.example` to `.env.local` (used by the app) and `.env` (used by the Prisma CLI). Never commit them; `.gitignore` already blocks them.

| Variable | Required? | What it's for |
|---|---|---|
| `DATABASE_URL` | **Required** | Postgres connection string. Local: `postgresql://breakeven:breakeven@localhost:5432/breakeven`. Production: your Neon connection string. |
| `AUTH_SECRET` | **Required** | Random secret for sign-in sessions. Make one: `npx auth secret` or `openssl rand -base64 32`. |
| `AUTH_RESEND_KEY` | Required in production | Resend API key. Sends sign-in links and pitch emails. Without it: sign-in links print in the server console and pitches run in **dry run** (nothing really sent). |
| `EMAIL_FROM` | Required in production | Sender, e.g. `Breakeven Events <hello@breakevenevents.com>`. Must be on a domain verified in Resend. `onboarding@resend.dev` works for testing but only delivers to your own Resend account email. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public URL. Default `https://breakevenevents.com`. Used for SEO and sitemap. |
| `ADMIN_EMAILS` | Recommended | Comma-separated emails that become admins when they sign in. Put your email here. |
| `CRON_SECRET` | Required in production | Protects `/api/cron` and `/api/jobs/run`. Vercel sends it automatically to cron routes. Any long random string. |
| `AI_API_KEY` | Optional | Any OpenAI-compatible key. Turns on AI brand discovery, AI match review, smarter clarifying questions, and AI-written pitches. |
| `AI_BASE_URL` | Optional | Default `https://api.openai.com/v1`. Change for other OpenAI-compatible providers. |
| `AI_MODEL` | Optional | Default `gpt-4o-mini`. |
| `TAVILY_API_KEY` or `BRAVE_SEARCH_API_KEY` | Optional | Live web research: finds new brands and fresh proof (with links and dates). Without one, matching uses brands already in the database. Brand *discovery* needs both search and AI. |
| `INBOUND_REPLY_ADDRESS` | Optional | Address brands reply to, on your Resend receiving domain, e.g. `replies@yourname.resend.app`. Each pitch uses `replies+<id>@...` so replies are matched exactly. |
| `RESEND_WEBHOOK_SECRET` | Required if you use reply tracking | Signing secret (`whsec_...`) for the inbound webhook. In production the webhook refuses requests without it. |
| `OUTREACH_DRY_RUN` | Optional | `true` = never really send pitches, even with a Resend key. Good for testing. |

**Safety rules built in:** sample brands (seed data) are never emailed. The AI never guesses email addresses. Every pitch waits for approval unless the organizer turns on auto-send, and auto-send skips low-confidence matches. Admin can switch auto-send off for everyone and set a daily send limit.

---

## Run it on your computer

You need Node.js 20+ and Docker (for the local database).

```bash
cd breakeven-app
cp .env.example .env.local
cp .env.example .env           # Prisma CLI reads .env
# edit both: set AUTH_SECRET (npx auth secret) and ADMIN_EMAILS (your email)

docker compose up -d           # starts Postgres on localhost:5432
npm install
npx prisma migrate dev         # creates the tables
npm run db:seed                # adds SAMPLE brands (clearly marked, never emailed)
npm run dev                    # open http://localhost:3000
```

Sign in: enter your email on `/signin`. With no `AUTH_RESEND_KEY`, the sign-in link is printed in the terminal running `npm run dev`. Open it in your browser.

Try it: Dashboard → **Add an event** → fill in the 3 steps → watch matches and pitches appear live. Try an unusual event (e.g. "Paper folding championship" with no details) to see low confidence and clarifying questions.

---

## Put it online (Vercel + Neon), free tiers

1. **Database:** create a free project at [neon.tech](https://neon.tech). Click **Connect** and copy the connection string.
2. **Email:** create a free account at [resend.com](https://resend.com). Create an API key. To email anyone (not just yourself), add and verify your domain under **Domains**, then use an address on it for `EMAIL_FROM`.
3. **Deploy:** at [vercel.com/new](https://vercel.com/new), import the GitHub repo `breakeven-app`. Add the env vars from the table above (at least `DATABASE_URL`, `AUTH_SECRET`, `AUTH_RESEND_KEY`, `EMAIL_FROM`, `ADMIN_EMAILS`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`). Click **Deploy**.
   - The `vercel-build` script runs `prisma migrate deploy` automatically, so tables are created on every deploy.
4. **Sample brands (optional):** on your computer, run `DATABASE_URL="<your Neon string>" npm run db:seed`.
5. **Domain:** in Vercel → Project → Settings → Domains, add `breakevenevents.com` once you own it, and set `NEXT_PUBLIC_SITE_URL` to match. Then add the site to Google Search Console and submit `https://breakevenevents.com/sitemap.xml`.

**Cron note:** `vercel.json` runs `/api/cron` once a day (the Vercel Hobby limit). Jobs also run immediately after each action, so the daily cron only catches retries and refreshes. For more frequent runs, use a free external cron (e.g. cron-job.org) to call `GET https://<your-site>/api/cron` with header `Authorization: Bearer <CRON_SECRET>`, or upgrade Vercel.

---

## Reply tracking (Resend inbound)

1. In Resend → Emails → **Receiving**, get your receiving address (e.g. `anything@yourname.resend.app`) or add MX records for a custom receiving domain.
2. Set `INBOUND_REPLY_ADDRESS` to e.g. `replies@yourname.resend.app`.
3. In Resend → **Webhooks**, add an endpoint `https://<your-site>/api/webhooks/resend-inbound` with the event `email.received`. Copy its signing secret into `RESEND_WEBHOOK_SECRET`.
4. Redeploy. Pitches now go out with `Reply-To: replies+<pitchId>@...`. When a brand replies, the reply text shows under the pitch, the deal moves to **Replied**, and the organizer sees it in the live feed.

The webhook verifies Resend's (Svix) signature, ignores duplicates, and falls back to matching by the sender's address.

---

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Run locally with hot reload |
| `npm run build` / `npm start` | Production build / run |
| `npm run lint` / `npm run typecheck` | Checks |
| `npm run db:migrate` | Create/apply migrations in development |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | (Re)load sample brands |
| `npm run db:studio` | Browse the database |

## API routes

| Route | Purpose |
|---|---|
| `POST /api/events/:id/research` | Start research for an event (signed-in owner). Returns 202; runs in background. |
| `GET /api/cron` | Scheduled worker (needs `CRON_SECRET`). |
| `POST /api/jobs/run` | Run queued jobs now (admin or `CRON_SECRET`). |
| `GET /api/activity?since=` | Activity feed (polling fallback). |
| `GET /api/activity/stream` | Live activity (Server-Sent Events). |
| `POST /api/webhooks/resend-inbound` | Resend `email.received` webhook. |
| `GET /api/health` | Health check (database + which integrations are on). |
| `/api/agent/*` | Agent API for the external assistant that does brand research when no AI/search keys are set (needs `CRON_SECRET`). See [docs/AGENT_API.md](docs/AGENT_API.md). |
