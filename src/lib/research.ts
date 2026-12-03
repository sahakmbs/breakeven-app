import type { Brand, Evidence } from "@prisma/client";
import { db } from "./db";
import { chatJSON } from "./ai";
import { features } from "./config";
import { parseDate, webSearch, type SearchResult } from "./search";
import { clarifyingQuestionsFor, scoreMatch, type EventInput, type ScoreResult } from "./scoring";
import { logActivity } from "./activity";
import { createDraftForMatch } from "./outreach";
import { getNumberSetting } from "./settings";

type BrandWithEvidence = Brand & { evidence: Evidence[] };

/**
 * The research job. Steps:
 * 1. (optional, needs search + AI) Discover new brands on the web, with source links.
 * 2. Score every active brand with transparent rules. Applicant brands get priority.
 * 3. (optional, needs search) Collect fresh proof of activity for the top brands.
 * 4. (optional, needs AI) Ask the AI to review the top matches and explain them.
 * 5. Save matches, ask clarifying questions if we're unsure, and draft pitches.
 */
export async function runResearch(eventId: string): Promise<void> {
  const event = await db.event.findUnique({ where: { id: eventId }, include: { questions: true, owner: true } });
  if (!event) throw new Error("Event not found");
  const ownerId = event.ownerId;

  await db.event.update({ where: { id: eventId }, data: { status: "RESEARCHING" } });
  if (!features.agentMode)
    await logActivity({ userId: ownerId, eventId, type: "research.started", message: `Looking for sponsors for ${event.name}...` });

  const answers = event.questions.filter((q) => q.answer).map((q) => `${q.question} ${q.answer}`).join(" ");
  const input: EventInput = {
    type: event.type,
    name: event.name,
    city: event.city,
    audienceSize: event.audienceSize,
    demographics: [event.demographics, answers].filter(Boolean).join(" ") || null,
    description: [event.description, answers].filter(Boolean).join(" ") || null,
    needs: event.needs,
  };

  // 1. Discover new brands on the web
  if (features.search && features.ai) {
    const found = await discoverBrands(input);
    if (found)
      await logActivity({ userId: ownerId, eventId, type: "research.discovered", message: `Found ${found} brand${found === 1 ? "" : "s"} on the web with recent sponsorship activity.` });
  }

  // 2. Score all active brands
  const maxMatches = await getNumberSetting("maxMatchesPerEvent");
  let brands: BrandWithEvidence[] = await db.brand.findMany({
    where: { status: "ACTIVE", ...(features.agentMode ? { isSample: false } : {}) }, // no sample data when the agent does the research
    include: { evidence: { orderBy: { date: "desc" }, take: 10 } },
    take: 500,
  });
  let scored = rank(brands.map((b) => ({ brand: b, result: scoreMatch(input, b) })));

  // 3. Fresh proof for top brands
  if (features.search) {
    const top = scored.slice(0, 5).map((s) => s.brand);
    let added = 0;
    for (const b of top) added += await collectEvidence(b);
    if (added) {
      brands = await db.brand.findMany({
        where: { id: { in: scored.slice(0, maxMatches * 2).map((s) => s.brand.id) } },
        include: { evidence: { orderBy: { date: "desc" }, take: 10 } },
      });
      scored = rank(brands.map((b) => ({ brand: b, result: scoreMatch(input, b) })));
    }
  }

  let top = scored.filter((s) => s.result.score >= 25).slice(0, maxMatches);

  // 4. AI review
  let aiUsed = false;
  if (features.ai && top.length) {
    const review = await aiReview(input, top);
    if (review) {
      aiUsed = true;
      top = rank(
        top.map((s) => {
          const r = review.get(s.brand.id);
          if (!r) return s;
          const score = Math.round((s.result.score + clamp(r.score)) / 2);
          return {
            brand: s.brand,
            result: {
              ...s.result,
              score,
              confidence: lowerOf(s.result.confidence, r.confidence),
              reasons: dedupe([...(r.reasons || []), ...s.result.reasons]).slice(0, 5),
              concerns: dedupe([...(r.concerns || []), ...s.result.concerns]).slice(0, 5),
            },
          };
        }),
      );
    }
  }

  // 5. Save matches (keep the organizer's deal stage and dismissals)
  for (const { brand, result } of top) {
    await db.match.upsert({
      where: { eventId_brandId: { eventId, brandId: brand.id } },
      create: {
        eventId,
        brandId: brand.id,
        score: result.score,
        confidence: result.confidence,
        reasons: result.reasons,
        concerns: result.concerns,
        checks: result.checks,
        aiUsed,
      },
      update: {
        score: result.score,
        confidence: result.confidence,
        reasons: result.reasons,
        concerns: result.concerns,
        checks: result.checks,
        aiUsed,
      },
    });
  }

  // Clarifying questions when we're not sure
  const asked = new Set(event.questions.map((q) => q.question));
  const newQs = clarifyingQuestionsFor(input).filter((q) => !asked.has(q));
  const topConfidence = top[0]?.result.confidence ?? "LOW";
  if (features.ai && topConfidence === "LOW") {
    const extra = await chatJSON<{ questions?: string[] }>([
      {
        role: "system",
        content:
          "You help match events with brand sponsors. The match quality is low because details are missing or the niche is unusual. " +
          "Ask up to 2 short, plain-English questions that would most improve sponsor matching. Return JSON {\"questions\": string[]}.",
      },
      { role: "user", content: JSON.stringify({ event: input, alreadyAsked: [...asked, ...newQs] }) },
    ]);
    for (const q of extra?.questions?.slice(0, 2) ?? []) if (q && !asked.has(q)) newQs.push(q.slice(0, 300));
  }
  if (newQs.length && (topConfidence !== "HIGH" || !top.length)) {
    await db.clarifyingQuestion.createMany({ data: newQs.map((question) => ({ eventId, question })) });
  }
  const unanswered = await db.clarifyingQuestion.count({ where: { eventId, answer: null } });
  const needsInfo = unanswered > 0 && (topConfidence === "LOW" || top.length === 0);
  // Agent mode with nothing found: keep the event "Researching" so the dashboard shows
  // "Researching brands… (usually within a few hours)" until the external agent adds matches.
  const realMatches = features.agentMode
    ? await db.match.count({ where: { eventId, brand: { isSample: false } } })
    : top.length;
  const waitingForAgent = features.agentMode && realMatches === 0 && !needsInfo;

  await db.event.update({
    where: { id: eventId },
    data: { status: needsInfo ? "NEEDS_INFO" : waitingForAgent ? "RESEARCHING" : "READY", lastResearchAt: new Date() },
  });

  if (!top.length) {
    if (waitingForAgent) return;
    if (features.agentMode) return; // don't announce "no matches" while the agent may still add some
    await logActivity({ userId: ownerId, eventId, type: "research.none", message: `No good sponsor matches yet for ${event.name}. Answer a few questions so we can do better.` });
    return;
  }
  const best = top[0];
  await logActivity({
    userId: ownerId,
    eventId,
    type: "research.done",
    message: `Found ${top.length} possible sponsors for ${event.name}. Best fit: ${best.brand.name} (${best.result.score}/100, ${best.result.confidence.toLowerCase()} confidence).` +
      (needsInfo ? " We have a few questions for you." : ""),
  });

  // Draft pitches for strong matches
  const minScore = await getNumberSetting("minScoreToDraft");
  const matches = await db.match.findMany({
    where: { eventId, dismissed: false, score: { gte: minScore }, confidence: { not: "LOW" }, outreach: { none: {} } },
    orderBy: { score: "desc" },
    take: 5,
  });
  for (const m of matches) await createDraftForMatch(m.id);
}

function rank<T extends { brand: Brand; result: ScoreResult }>(items: T[]): T[] {
  // Active brand applicants come first when they're a reasonable fit.
  return [...items].sort((a, b) => {
    const pa = a.brand.source === "APPLICANT" && a.result.score >= 40 ? 1 : 0;
    const pb = b.brand.source === "APPLICANT" && b.result.score >= 40 ? 1 : 0;
    return pb - pa || b.result.score - a.result.score;
  });
}

const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
const order = { LOW: 0, MEDIUM: 1, HIGH: 2 } as const;
function lowerOf(a: ScoreResult["confidence"], b?: string): ScoreResult["confidence"] {
  const bb = (b?.toUpperCase() as ScoreResult["confidence"]) || a;
  if (!(bb in order)) return a;
  return order[a] <= order[bb] ? a : bb;
}
const dedupe = (xs: string[]) => [...new Set(xs.filter(Boolean).map((x) => String(x).slice(0, 300)))];

async function discoverBrands(event: EventInput): Promise<number> {
  const year = new Date().getFullYear();
  const queries = [
    `${event.type} sponsors ${event.city} ${year}`,
    `brands sponsoring ${event.type} events ${year}`,
    `${event.city} ${event.type} event sponsor announcement`,
  ];
  const results: SearchResult[] = [];
  for (const q of queries) results.push(...(await webSearch(q, 6)));
  if (!results.length) return 0;
  const urls = new Set(results.map((r) => r.url));

  const ai = await chatJSON<{
    brands?: { name: string; website?: string; industry?: string; description?: string; targetAudience?: string; interests?: string[]; regions?: string[]; evidence?: { title: string; url: string; date?: string; kind?: string; summary?: string }[] }[];
  }>(
    [
      {
        role: "system",
        content:
          "Extract companies/brands that SPONSORED or ran campaigns at events, from the search results given. " +
          "Only use facts in the results. Every evidence url MUST be one of the given result urls. Skip event organizers, venues, and media. " +
          "interests: pick from music, sports, fitness, tech, food, arts, community, business, education, gaming, fashion, family, outdoor, culture. " +
          "Do NOT include email addresses. Return JSON {\"brands\": [{name, website, industry, description, targetAudience, interests, regions, evidence:[{title,url,date,kind,summary}]}]}. Max 8 brands.",
      },
      { role: "user", content: JSON.stringify({ event, results }) },
    ],
    { maxTokens: 2000 },
  );
  let count = 0;
  for (const b of ai?.brands?.slice(0, 8) ?? []) {
    if (!b?.name) continue;
    const ev = (b.evidence || []).filter((e) => e?.url && urls.has(e.url));
    if (!ev.length) continue; // no proof, no brand
    const existing = await db.brand.findFirst({ where: { name: { equals: b.name, mode: "insensitive" } } });
    const brand =
      existing ??
      (await db.brand.create({
        data: {
          name: b.name.slice(0, 120),
          website: b.website?.slice(0, 300) || null,
          industry: b.industry?.slice(0, 120) || null,
          description: b.description?.slice(0, 600) || null,
          targetAudience: b.targetAudience?.slice(0, 300) || null,
          interests: (b.interests || []).slice(0, 6).map((s) => s.toLowerCase()),
          regions: (b.regions?.length ? b.regions : [event.city]).slice(0, 6),
          source: "RESEARCH",
          status: "ACTIVE",
        },
      }));
    for (const e of ev) {
      await db.evidence.upsert({
        where: { brandId_url: { brandId: brand.id, url: e.url } },
        create: {
          brandId: brand.id,
          url: e.url,
          title: e.title?.slice(0, 300) || e.url,
          kind: e.kind || "sponsorship",
          summary: e.summary?.slice(0, 600) || null,
          date: parseDate(e.date) ?? parseDate(results.find((r) => r.url === e.url)?.publishedDate),
        },
        update: {},
      });
    }
    count++;
  }
  return count;
}

/** Search for a brand's recent sponsorships and store results that mention it by name. */
async function collectEvidence(brand: BrandWithEvidence): Promise<number> {
  const yearAgo = Date.now() - 365 * 24 * 3600 * 1000;
  if (brand.evidence.filter((e) => e.date && e.date.getTime() > yearAgo).length >= 2) return 0;
  const results = await webSearch(`"${brand.name}" sponsorship OR sponsor OR campaign ${new Date().getFullYear()}`, 5);
  let added = 0;
  for (const r of results) {
    const text = `${r.title} ${r.snippet}`.toLowerCase();
    if (!text.includes(brand.name.toLowerCase())) continue;
    const kind = /sponsor/.test(text) ? "sponsorship" : /campaign|launch/.test(text) ? "campaign" : "news";
    try {
      await db.evidence.create({
        data: { brandId: brand.id, url: r.url, title: r.title.slice(0, 300), summary: r.snippet.slice(0, 600), kind, date: parseDate(r.publishedDate) },
      });
      added++;
    } catch {
      // duplicate url for this brand - fine
    }
  }
  return added;
}

async function aiReview(
  event: EventInput,
  top: { brand: BrandWithEvidence; result: ScoreResult }[],
): Promise<Map<string, { score: number; confidence?: string; reasons?: string[]; concerns?: string[] }> | null> {
  const res = await chatJSON<{ matches?: { brandId: string; score: number; confidence?: string; reasons?: string[]; concerns?: string[] }[] }>(
    [
      {
        role: "system",
        content:
          "You are a careful sponsorship matchmaker. For each brand, judge how well it fits the event as a sponsor (0-100). " +
          "Give 1-3 short, plain-English reasons (max 20 words each) and 0-2 concerns. Use only the facts given. " +
          "If facts are thin or the niche is unusual, set confidence LOW and say what is missing. Never guess. " +
          "Return JSON {\"matches\": [{brandId, score, confidence: \"LOW\"|\"MEDIUM\"|\"HIGH\", reasons: string[], concerns: string[]}]}.",
      },
      {
        role: "user",
        content: JSON.stringify({
          event,
          brands: top.map(({ brand, result }) => ({
            brandId: brand.id,
            name: brand.name,
            industry: brand.industry,
            about: brand.description,
            targetAudience: brand.targetAudience,
            regions: brand.regions,
            likes: brand.interests,
            signedUp: brand.source === "APPLICANT",
            recentActivity: brand.evidence.slice(0, 3).map((e) => ({ title: e.title, date: e.date?.toISOString().slice(0, 10) })),
            rulesScore: result.score,
          })),
        }),
      },
    ],
    { maxTokens: 2500 },
  );
  if (!res?.matches?.length) return null;
  return new Map(res.matches.filter((m) => m?.brandId).map((m) => [m.brandId, m]));
}
