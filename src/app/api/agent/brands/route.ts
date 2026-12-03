import { NextResponse } from "next/server";
import { AgentError, BrandsBody, isAgentRequest, publicBrand, unauthorized, upsertAgentBrand, readJson } from "@/lib/agent";

export const dynamic = "force-dynamic";

/**
 * POST /api/agent/brands  { brands: [BrandInput] }
 * Upsert brands found by the external agent. Matches existing brands by id, or by name
 * (case-insensitive) + website. contactEmail is only stored with contactEmailSourceUrl.
 */
export async function POST(req: Request) {
  if (!isAgentRequest(req)) return unauthorized();
  const parsed = await readJson(req, BrandsBody);
  if (!parsed.ok) return parsed.res;

  const results = [];
  for (const input of parsed.data.brands) {
    try {
      const r = await upsertAgentBrand(input);
      results.push({
        ok: true,
        created: r.created,
        emailStored: r.emailStored,
        ...(r.emailSkippedReason ? { emailSkippedReason: r.emailSkippedReason } : {}),
        brand: publicBrand(r.brand),
      });
    } catch (err) {
      const status = err instanceof AgentError ? err.status : 500;
      results.push({ ok: false, name: input.name, status, error: err instanceof Error ? err.message : String(err) });
    }
  }
  const failed = results.filter((r) => !r.ok).length;
  return NextResponse.json({ ok: failed === 0, saved: results.length - failed, failed, results }, { status: failed && failed === results.length ? 400 : 200 });
}
