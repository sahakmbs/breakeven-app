# Agent API (`/api/agent/*`)

Breakeven can run **without paid AI or search keys**. In that case an external assistant (the "agent") does the
brand research for free: it watches for new events, finds real brands on the web, writes matches with reasons,
drafts pitch emails, and asks follow-up questions when the event details are too thin.

All traffic goes over HTTPS to the website, so the agent never needs direct database access.

## Auth

Every route needs the header

```
Authorization: Bearer <CRON_SECRET>
```

(`CRON_SECRET` is the same secret used by `/api/cron`.) Missing or wrong token → `401 {"error":"Unauthorized"}`.
Invalid JSON or invalid fields → `400` with an `issues` list (validated with zod).

## Agent mode

`agentMode` is on when **neither** `AI_API_KEY` **nor** a search key (`TAVILY_API_KEY` / `BRAVE_SEARCH_API_KEY`) is set.
In agent mode:

- The built-in research job does not match sample brands, and does not post "No good sponsor matches yet".
- A new event with no matches stays **Researching**, and the event page shows
  **"Researching brands… (usually within a few hours)"** until the agent adds matches.
- Sample brands are hidden from the event page.

## Safety rules (unchanged)

- Pitch emails written by the agent are saved as **DRAFT**. The agent cannot approve or send. The organizer
  approves in the outreach queue ("Approve and send").
- Existing pitches are only edited while still `DRAFT`. Approved/sent pitches are never changed.
- Auto-send, the admin kill switch, the daily send limit, and `OUTREACH_DRY_RUN` all still apply to sending.
- Contact emails are **never guessed**: `contactEmail` is only stored together with `contactEmailSourceUrl`
  (the public page where it was found). Otherwise the request is rejected.
- Sample brands (`isSample`) are never reused or matched by the agent.

---

## 1. `GET /api/agent/pending?limit=50`

Events that need brand research, plus brand applicants waiting for review.

An event is listed when:

- its status is `RESEARCHING` (new event, "Search again", answered follow-ups, weekly refresh), **or**
- it has no real (non-sample) matches and is not a draft,

**unless** the agent already finished it and nothing changed since (see `agent.done` below).

```json
{
  "agentMode": true,
  "events": [
    {
      "id": "cm...",
      "reason": "new",                  // "new" | "re_research"
      "status": "RESEARCHING",          // DRAFT | RESEARCHING | NEEDS_INFO | READY
      "waitingOnAnswers": false,        // true if follow-up questions are still unanswered
      "agentFinishedAt": null,
      "name": "Capitol Hill Night Market",
      "type": "night market",
      "city": "Seattle",
      "date": "2027-06-12",
      "audienceSize": 3000,
      "demographics": "18-35, foodies",
      "description": "...",
      "needs": "cash, product samples",
      "packages": "...",
      "budgetGoal": 5000,
      "createdAt": "...",
      "lastResearchAt": "...",
      "owner": { "id": "...", "name": "...", "email": "...", "organization": "..." },
      "questions": [ { "id": "...", "question": "...", "answer": "..." } ],
      "existingMatches": [ { "matchId": "...", "brandId": "...", "brandName": "...", "isSample": false, "score": 70, "confidence": "MEDIUM", "stage": "SUGGESTED", "dismissed": false, "outreach": [ { "id": "...", "status": "DRAFT" } ] } ]
    }
  ],
  "brandApplicants": [ { "id": "...", "name": "...", "status": "PENDING", "owner": { "email": "..." } } ]
}
```

The follow-up answers are in `questions[].answer`.

## 2. `POST /api/agent/brands`

Upsert brands. Existing brand = by `id`, else same name (case-insensitive) with the same website host, else same name
(sample brands are skipped).

```json
{
  "brands": [
    {
      "name": "Example Coffee",
      "website": "https://examplecoffee.com",
      "category": "Coffee",
      "description": "Local roaster with 4 Seattle cafes.",
      "targetAudience": "young professionals",
      "regions": ["Seattle"],
      "interests": ["food", "community"],
      "contactEmail": "partnerships@examplecoffee.com",
      "contactEmailSourceUrl": "https://examplecoffee.com/contact",
      "contactEmailConfidence": "HIGH",
      "evidence": [
        { "title": "Example Coffee sponsors Capitol Hill Block Party", "url": "https://...", "date": "2026-07-20", "kind": "sponsorship" }
      ]
    }
  ]
}
```

- `category` is stored as the brand's industry.
- `contactEmailConfidence`: `LOW` | `MEDIUM` | `HIGH` (default `MEDIUM`).
- New brands: source `RESEARCH`, status `ACTIVE`, not sample.
- Applicant brands (signed up themselves) keep their own details; the agent only fills blanks and adds proof.

Response: `{ ok, saved, failed, results: [{ ok, created, emailStored, brand }] }`.

## 3. `POST /api/agent/matches`

Write matches for one event, with optional drafted pitch emails.

```json
{
  "eventId": "cm...",
  "matches": [
    {
      "brandId": "cm...",                       // or "brand": { ...BrandInput } to create/update inline
      "score": 82,                               // 0-100
      "confidence": "HIGH",                      // optional; default from score: >=70 HIGH, >=45 MEDIUM, else LOW
      "reasons": ["Sponsored 3 Seattle night markets in 2026", "Targets 18-35 foodies"],
      "concerns": [],
      "pitch": { "subject": "Sponsorship idea: ...", "body": "Hi ... team,\n..." }
    }
  ],
  "done": true,                                  // optional, default true when matches are given
  "note": "..."                                  // optional message for the organizer's live feed
}
```

Behavior:

- Match is upserted on (event, brand). The organizer's deal stage and "not a fit" choice are kept.
- Pitch: if given, saved as **DRAFT** (approve-first). If not given and there is no pitch yet and confidence is not
  `LOW`, a template pitch is drafted (same template the app uses). An existing `DRAFT` is updated; approved/sent
  pitches are left alone. The recipient is the brand's stored contact email (may be empty; the organizer can add one).
- Event status → `READY`, or `NEEDS_INFO` if follow-up questions are still unanswered.
- Live updates: writes a `research.done` activity row for the organizer, so the dashboard/event page refresh by
  themselves (Server-Sent Events).
- Records an internal `agent.done` marker (admin-only) so the event drops off `/pending` until something changes.
- `done: false`: save matches but don't mark the event finished.
- Finish with no matches: `{ "eventId": "...", "matches": [], "done": true }`.

Response: `{ ok, eventId, saved, failed, newDrafts, done, results: [{ ok, matchId, score, confidence, brand, outreach: { id, status, action } }] }`.

## 4. `POST /api/agent/questions`

```json
{ "eventId": "cm...", "questions": ["Who comes to your event?", "What do you need from a sponsor?"] }
```

- 1-5 questions, 5-300 characters each. Duplicates are skipped.
- If the event has no real matches yet, status → `NEEDS_INFO` ("Needs your answers").
- Logs `questions.asked` for the organizer (live feed).
- When the organizer answers, the app sets the event to `RESEARCHING` and it appears in `/pending` again.

## 5. `GET /api/agent/activity?since=ISO&limit=100`

Monitoring. `since` defaults to 24 hours ago.

```json
{
  "since": "...", "now": "...",
  "activity": [ { "id": "...", "type": "event.created", "message": "...", "createdAt": "...", "user": {...}, "event": {...} } ],
  "newSignups": [ { "id": "...", "email": "...", "role": "ORGANIZER", "createdAt": "..." } ],
  "newEvents": [ { "id": "...", "name": "...", "status": "RESEARCHING", "owner": { "email": "..." } } ],
  "replies": [ { "fromEmail": "...", "subject": "...", "text": "...", "brandName": "...", "eventId": "..." } ],
  "approvedPitches": [ { "id": "...", "status": "APPROVED", "dryRun": true, "brandName": "...", "eventName": "..." } ]
}
```

Use `now` as the next `since`.

---

## Typical loop (every couple of hours)

1. `GET /api/agent/activity?since=<last check>` → see new signups, events, approvals, replies.
2. `GET /api/agent/pending` → events to research.
3. Research the web for real brands that sponsor similar events. Only use public contact emails, with the source page.
4. If details are too thin: `POST /api/agent/questions`.
5. `POST /api/agent/matches` with scores, reasons, and pitch drafts.
6. The organizer reviews and approves pitches in the dashboard. Nothing is sent by the agent.

## curl examples

```bash
BASE=https://breakeven-app-lime.vercel.app
curl -s -H "Authorization: Bearer $CRON_SECRET" $BASE/api/agent/pending
curl -s -X POST -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
  -d '{"brands":[{"name":"Example Coffee","website":"https://examplecoffee.com"}]}' $BASE/api/agent/brands
```
