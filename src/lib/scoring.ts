// Rules-based, transparent match scoring. Always runs, even with AI switched on,
// so every score has a plain-English breakdown the organizer can check.

export const CATEGORIES: Record<string, string[]> = {
  music: ["music", "concert", "festival", "dj", "band", "gig", "rave", "open mic"],
  sports: ["sport", "tournament", "league", "race", "marathon", "5k", "run", "soccer", "basketball", "cricket", "golf"],
  fitness: ["fitness", "yoga", "gym", "workout", "wellness", "pilates", "crossfit"],
  tech: ["tech", "hackathon", "startup", "developer", "ai", "coding", "meetup", "demo day", "conference"],
  food: ["food", "drink", "beer", "wine", "coffee", "cooking", "tasting", "brew", "culinary", "restaurant"],
  arts: ["art", "gallery", "theater", "theatre", "film", "dance", "exhibition", "craft", "poetry", "comedy"],
  community: ["community", "charity", "fundraiser", "nonprofit", "cleanup", "volunteer", "gala", "neighborhood"],
  business: ["business", "networking", "summit", "expo", "trade show", "career", "professional", "b2b"],
  education: ["student", "campus", "university", "college", "school", "graduation", "education", "workshop"],
  gaming: ["gaming", "esports", "game", "lan", "cosplay", "anime", "comic"],
  fashion: ["fashion", "beauty", "runway", "style", "makeup", "streetwear"],
  family: ["family", "kids", "children", "parents", "baby", "carnival"],
  outdoor: ["outdoor", "hike", "camping", "climbing", "bike", "cycling", "adventure", "ski"],
  culture: ["cultural", "heritage", "diwali", "eid", "lunar new year", "pride", "juneteenth", "nowruz", "parade"],
};

// Categories that often share sponsors.
const RELATED: Record<string, string[]> = {
  music: ["arts", "food", "culture"],
  sports: ["fitness", "outdoor"],
  fitness: ["sports", "outdoor"],
  tech: ["business", "education", "gaming"],
  food: ["music", "community", "culture"],
  arts: ["music", "culture", "fashion"],
  community: ["family", "culture", "food"],
  business: ["tech", "education"],
  education: ["tech", "business"],
  gaming: ["tech", "arts"],
  fashion: ["arts", "music"],
  family: ["community", "outdoor"],
  outdoor: ["fitness", "sports", "family"],
  culture: ["community", "food", "arts", "music"],
};

const AUDIENCE_WORDS = [
  "student", "college", "teen", "gen z", "millennial", "young professional", "professional", "parent", "family",
  "kids", "senior", "women", "men", "lgbtq", "gamer", "developer", "founder", "athlete", "runner", "foodie",
  "artist", "music fan", "creator", "entrepreneur", "18-24", "25-34", "35-44", "45+", "outdoor", "fitness",
  "tech", "local", "high income", "budget", "muslim", "latino", "black", "asian", "south asian", "immigrant",
];

export type EventInput = {
  type: string;
  name?: string | null;
  city: string;
  audienceSize?: number | null;
  demographics?: string | null;
  description?: string | null;
  needs?: string | null;
};

export type BrandInput = {
  name: string;
  industry?: string | null;
  regions: string[];
  interests: string[];
  targetAudience?: string | null;
  source: "SEED" | "RESEARCH" | "APPLICANT";
  evidence: { date: Date | null }[];
};

export type Check = { label: string; points: number; max: number; note: string };
export type ScoreResult = {
  score: number;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  reasons: string[];
  concerns: string[];
  checks: Check[];
};

function hasWord(text: string, word: string) {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}(s|es)?([^a-z0-9]|$)`, "i").test(text);
}

export function categorize(text: string): string[] {
  const t = text.toLowerCase();
  return Object.entries(CATEGORIES)
    .filter(([cat, words]) => hasWord(t, cat) || words.some((w) => hasWord(t, w)))
    .map(([cat]) => cat);
}

function audienceTokens(text: string): string[] {
  const t = text.toLowerCase();
  return AUDIENCE_WORDS.filter((w) => hasWord(t, w));
}

export function scoreMatch(event: EventInput, brand: BrandInput, now = new Date()): ScoreResult {
  const checks: Check[] = [];
  const reasons: string[] = [];
  const concerns: string[] = [];

  // 1. Event type fit (30)
  const eventCats = categorize(`${event.type} ${event.name ?? ""} ${event.description ?? ""}`);
  const brandCats = brand.interests.map((i) => i.toLowerCase());
  let typePts = 0;
  let typeNote = "We couldn't tell what kind of event this is.";
  if (eventCats.length) {
    const direct = eventCats.filter((c) => brandCats.includes(c));
    const related = eventCats.filter((c) => (RELATED[c] || []).some((r) => brandCats.includes(r)));
    if (direct.length) {
      typePts = 30;
      typeNote = `${brand.name} backs ${direct.join(", ")} events, like yours.`;
      reasons.push(typeNote);
    } else if (related.length) {
      typePts = 15;
      typeNote = `${brand.name} backs related events (${brandCats.slice(0, 3).join(", ")}).`;
      reasons.push(typeNote);
    } else {
      typeNote = `${brand.name} usually backs other kinds of events.`;
      concerns.push(typeNote);
    }
  } else {
    concerns.push("Your event type is unusual, so the fit is harder to judge.");
  }
  checks.push({ label: "Event type", points: typePts, max: 30, note: typeNote });

  // 2. Location (20)
  const city = event.city.toLowerCase().split(",")[0].trim();
  const regions = brand.regions.map((r) => r.toLowerCase());
  let locPts = 0;
  let locNote = `No sign ${brand.name} is active in ${event.city}.`;
  if (city && regions.some((r) => r.includes(city) || city.includes(r))) {
    locPts = 20;
    locNote = `${brand.name} is active in ${event.city}.`;
    reasons.push(locNote);
  } else if (regions.some((r) => ["national", "global", "usa", "us", "united states", "nationwide"].includes(r))) {
    locPts = 12;
    locNote = `${brand.name} sponsors nationwide.`;
    reasons.push(locNote);
  } else {
    concerns.push(locNote);
  }
  checks.push({ label: "Location", points: locPts, max: 20, note: locNote });

  // 3. Audience fit (20)
  let audPts = 0;
  let audNote = "Add who comes to your event so we can check this.";
  if (event.demographics && event.demographics.trim().length > 3) {
    const ev = audienceTokens(`${event.demographics} ${event.description ?? ""}`);
    const br = audienceTokens(brand.targetAudience ?? "");
    const overlap = ev.filter((w) => br.includes(w));
    audPts = Math.min(20, overlap.length * 7);
    if (overlap.length) {
      audNote = `Same audience: ${overlap.slice(0, 3).join(", ")}.`;
      reasons.push(`Your crowd (${overlap.slice(0, 3).join(", ")}) is who ${brand.name} wants to reach.`);
    } else {
      audNote = `${brand.name}'s target customers don't clearly match your crowd.`;
      concerns.push(audNote);
    }
  } else {
    concerns.push("We don't know much about who attends yet.");
  }
  checks.push({ label: "Audience", points: audPts, max: 20, note: audNote });

  // 4. Size (10)
  let sizePts = 0;
  let sizeNote = "Add your expected headcount.";
  if (event.audienceSize) {
    sizePts = event.audienceSize >= 100 ? 10 : event.audienceSize >= 30 ? 6 : 3;
    sizeNote = `${event.audienceSize.toLocaleString("en-US")} expected guests.`;
  }
  checks.push({ label: "Event size", points: sizePts, max: 10, note: sizeNote });

  // 5. Recent activity (15)
  const yearAgo = new Date(now.getTime() - 365 * 24 * 3600 * 1000);
  const recent = brand.evidence.filter((e) => e.date && e.date >= yearAgo).length;
  let actPts = 0;
  let actNote = "No proof of recent sponsorships yet.";
  if (recent >= 2) {
    actPts = 15;
    actNote = `${recent} sponsorships or campaigns in the last 12 months.`;
  } else if (recent === 1) {
    actPts = 9;
    actNote = "1 sponsorship or campaign in the last 12 months.";
  } else if (brand.evidence.length) {
    actPts = 4;
    actNote = "Has sponsored before, but not recently that we found.";
  }
  if (actPts >= 9) reasons.push(`Active sponsor: ${actNote.toLowerCase()}`);
  else concerns.push(actNote);
  checks.push({ label: "Recent activity", points: actPts, max: 15, note: actNote });

  // 6. Applicant bonus (5)
  const appPts = brand.source === "APPLICANT" ? 5 : 0;
  if (appPts) reasons.unshift(`${brand.name} signed up on Breakeven and wants to sponsor events.`);
  checks.push({
    label: "Signed up",
    points: appPts,
    max: 5,
    note: appPts ? "This brand applied to sponsor events." : "Found by our research, not signed up.",
  });

  const score = Math.max(0, Math.min(100, checks.reduce((s, c) => s + c.points, 0)));

  let confidence: ScoreResult["confidence"] = "MEDIUM";
  const hasDemo = Boolean(event.demographics && event.demographics.trim().length > 3);
  if (!eventCats.length || (!hasDemo && recent === 0) || score < 40) confidence = "LOW";
  else if (score >= 65 && recent >= 1 && hasDemo) confidence = "HIGH";

  return { score, confidence, reasons, concerns, checks };
}

/** Questions to ask the organizer when the details are too thin to match well. */
export function clarifyingQuestionsFor(event: EventInput): string[] {
  const qs: string[] = [];
  if (!categorize(`${event.type} ${event.name ?? ""} ${event.description ?? ""}`).length)
    qs.push(`"${event.type}" is new to us. In a few words, what happens at your event, and what kind of brands have you seen at similar events?`);
  if (!event.demographics || event.demographics.trim().length < 4)
    qs.push("Who comes to your event? For example: ages, interests, students, families, professionals.");
  if (!event.audienceSize) qs.push("About how many people do you expect?");
  if (!event.needs || event.needs.trim().length < 4)
    qs.push("What do you need from a sponsor? For example: cash, free product, drinks, prizes, a venue.");
  return qs;
}
