import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { Brand, Prisma } from "@prisma/client";
import { db } from "./db";

/**
 * Agent API helpers (docs/AGENT_API.md).
 * The external assistant authenticates with `Authorization: Bearer <CRON_SECRET>`,
 * the same secret the cron routes use.
 */
export function isAgentRequest(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function readJson<T extends z.ZodTypeAny>(
  req: Request,
  schema: T,
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; res: NextResponse }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { ok: false, res: NextResponse.json({ error: "Body must be JSON" }, { status: 400 }) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      res: NextResponse.json(
        { error: "Invalid input", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
        { status: 400 },
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

// ---------- Validation schemas ----------

const url = z.string().trim().url().max(500);
const shortText = (max: number) => z.string().trim().max(max);
const confidence = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const EvidenceInput = z.object({
  title: shortText(300).min(1),
  url,
  date: z.string().trim().max(40).optional().nullable(),
  kind: z.enum(["sponsorship", "campaign", "news", "contact", "other"]).optional(),
  summary: shortText(600).optional().nullable(),
});

/**
 * A brand from the agent. contactEmail must be a PUBLIC email with the page it was found on
 * (contactEmailSourceUrl). Emails are never guessed; without a source the email is rejected.
 */
export const BrandInput = z
  .object({
    id: z.string().trim().min(1).max(60).optional(),
    name: shortText(120).min(1),
    website: url.optional().nullable(),
    category: shortText(120).optional().nullable(), // stored as Brand.industry
    industry: shortText(120).optional().nullable(),
    description: shortText(600).optional().nullable(),
    targetAudience: shortText(300).optional().nullable(),
    regions: z.array(shortText(80).min(1)).max(10).optional(),
    interests: z.array(shortText(40).min(1)).max(10).optional(),
    budgetRange: shortText(120).optional().nullable(),
    contactEmail: z.string().trim().email().max(200).optional().nullable(),
    contactEmailSourceUrl: url.optional().nullable(),
    contactEmailConfidence: confidence.optional().nullable(),
    evidence: z.array(EvidenceInput).max(10).optional(),
  })
  .superRefine((b, ctx) => {
    if (b.contactEmail && !b.contactEmailSourceUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contactEmailSourceUrl"],
        message: "contactEmail needs contactEmailSourceUrl (the public page where it was found). Never guess emails.",
      });
    }
  });
export type BrandInputT = z.infer<typeof BrandInput>;

export const BrandsBody = z.object({ brands: z.array(BrandInput).min(1).max(50) });

const PitchInput = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(8000),
});

export const MatchInput = z
  .object({
    brandId: z.string().trim().min(1).max(60).optional(),
    brand: BrandInput.optional(),
    score: z.number().min(0).max(100),
    confidence: confidence.optional(),
    reasons: z.array(shortText(300).min(1)).min(1).max(6),
    concerns: z.array(shortText(300).min(1)).max(6).optional(),
    pitch: PitchInput.optional(),
  })
  .refine((m) => Boolean(m.brandId || m.brand), { message: "Each match needs brandId or an inline brand" });

export const MatchesBody = z.object({
  eventId: z.string().trim().min(1).max(60),
  matches: z.array(MatchInput).max(30).default([]),
  /** Mark research finished even with no matches (e.g. nothing fits). Default: true when matches are given. */
  done: z.boolean().optional(),
  /** Optional note shown to the organizer in the live feed. */
  note: shortText(300).optional(),
});

export const QuestionsBody = z.object({
  eventId: z.string().trim().min(1).max(60),
  questions: z.array(shortText(300).min(5)).min(1).max(5),
});

// ---------- Brand upsert ----------

function hostOf(u?: string | null): string | null {
  if (!u) return null;
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

function parseLooseDate(s?: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Find an existing brand by id, else same name (case-insensitive) + same website host, else same name. */
async function findBrand(input: BrandInputT): Promise<Brand | null> {
  if (input.id) {
    const byId = await db.brand.findUnique({ where: { id: input.id } });
    if (!byId) throw new AgentError(`Brand ${input.id} not found`, 404);
    return byId;
  }
  const sameName = await db.brand.findMany({ where: { name: { equals: input.name.trim(), mode: "insensitive" } }, take: 20 });
  if (!sameName.length) return null;
  const host = hostOf(input.website);
  if (host) {
    const byHost = sameName.find((b) => hostOf(b.website) === host);
    if (byHost) return byHost;
  }
  // Never reuse sample brands: a real brand with the same name is created separately.
  return sameName.find((b) => !b.isSample) ?? null;
}

export class AgentError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type UpsertResult = { brand: Brand; created: boolean; emailStored: boolean; emailSkippedReason?: string };

/**
 * Create or update a brand. Rules:
 * - New brands are source RESEARCH, status ACTIVE, never sample.
 * - Applicant brands (source APPLICANT) keep their own details; the agent only fills blanks and adds proof.
 * - contactEmail is stored only with a source URL. An existing email is not overwritten unless the new one has a source.
 */
export async function upsertAgentBrand(input: BrandInputT): Promise<UpsertResult> {
  const existing = await findBrand(input);
  const industry = input.category ?? input.industry;
  const isApplicant = existing?.source === "APPLICANT";

  const data: Prisma.BrandUpdateInput = {};
  const set = <K extends keyof Prisma.BrandUpdateInput>(key: K, value: Prisma.BrandUpdateInput[K] | null | undefined) => {
    if (value === undefined || value === null || (Array.isArray(value) && !value.length)) return;
    if (isApplicant && existing && (existing as Record<string, unknown>)[key as string]) return; // don't overwrite applicant data
    (data as Record<string, unknown>)[key as string] = value;
  };
  set("website", input.website);
  set("industry", industry);
  set("description", input.description);
  set("targetAudience", input.targetAudience);
  set("budgetRange", input.budgetRange);
  if (input.regions?.length && !(isApplicant && existing?.regions.length)) data.regions = input.regions;
  if (input.interests?.length && !(isApplicant && existing?.interests.length)) data.interests = input.interests.map((s) => s.toLowerCase());

  let emailStored = false;
  let emailSkippedReason: string | undefined;
  if (input.contactEmail) {
    if (!input.contactEmailSourceUrl) {
      emailSkippedReason = "no source URL";
    } else if (existing?.contactEmail && existing.contactEmail.toLowerCase() !== input.contactEmail.toLowerCase() && isApplicant) {
      emailSkippedReason = "applicant brand already has its own contact email";
    } else {
      data.contactEmail = input.contactEmail.toLowerCase();
      data.contactEmailSourceUrl = input.contactEmailSourceUrl;
      data.contactEmailConfidence = input.contactEmailConfidence ?? "MEDIUM";
      emailStored = true;
    }
  }

  let brand: Brand;
  let created = false;
  if (existing) {
    brand = Object.keys(data).length ? await db.brand.update({ where: { id: existing.id }, data }) : existing;
  } else {
    brand = await db.brand.create({
      data: {
        ...(data as Prisma.BrandCreateInput),
        name: input.name.trim(),
        source: "RESEARCH",
        status: "ACTIVE",
        isSample: false,
      },
    });
    created = true;
  }

  for (const e of input.evidence ?? []) {
    await db.evidence.upsert({
      where: { brandId_url: { brandId: brand.id, url: e.url } },
      create: {
        brandId: brand.id,
        url: e.url,
        title: e.title,
        kind: e.kind ?? "sponsorship",
        summary: e.summary ?? null,
        date: parseLooseDate(e.date),
      },
      update: {
        title: e.title,
        ...(e.kind ? { kind: e.kind } : {}),
        ...(e.summary ? { summary: e.summary } : {}),
        ...(parseLooseDate(e.date) ? { date: parseLooseDate(e.date) } : {}),
      },
    });
  }
  return { brand, created, emailStored, emailSkippedReason };
}

export function publicBrand(b: Brand) {
  return {
    id: b.id,
    name: b.name,
    website: b.website,
    category: b.industry,
    description: b.description,
    targetAudience: b.targetAudience,
    regions: b.regions,
    interests: b.interests,
    contactEmail: b.contactEmail,
    contactEmailSourceUrl: b.contactEmailSourceUrl,
    contactEmailConfidence: b.contactEmailConfidence,
    source: b.source,
    status: b.status,
    isSample: b.isSample,
  };
}
