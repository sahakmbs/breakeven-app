/**
 * Seed data. EVERY brand here is SAMPLE DATA: fictional names, example.com emails,
 * and example.com "proof" links. They exist so you can test matching without API keys.
 * Sample brands are flagged isSample=true and are NEVER really emailed.
 *
 * Run: npm run db:seed   (safe to run again; it replaces old sample brands)
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600 * 1000);

type SampleBrand = {
  name: string;
  industry: string;
  description: string;
  targetAudience: string;
  regions: string[];
  interests: string[];
  evidence: { title: string; kind: string; days: number }[];
};

const brands: SampleBrand[] = [
  { name: "Sample Cold Brew Co.", industry: "Coffee & drinks", description: "Ready-to-drink cold brew coffee.", targetAudience: "college students, young professionals, 18-34, music fan, creator", regions: ["Seattle", "Portland"], interests: ["music", "arts", "education", "food"], evidence: [{ title: "Sample: sponsored a campus concert series", kind: "sponsorship", days: 60 }, { title: "Sample: launched a summer festival sampling tour", kind: "campaign", days: 140 }] },
  { name: "Sample Energy Drinks", industry: "Energy drinks", description: "Sugar-free energy drink.", targetAudience: "gen z, college students, gamer, athlete, 18-24", regions: ["national"], interests: ["gaming", "sports", "music", "outdoor"], evidence: [{ title: "Sample: title sponsor of a regional esports league", kind: "sponsorship", days: 30 }, { title: "Sample: skate park tour sponsorship", kind: "sponsorship", days: 200 }] },
  { name: "Sample Cloud Hosting", industry: "Developer tools", description: "Cloud hosting for startups.", targetAudience: "developer, founder, entrepreneur, tech, 25-34", regions: ["national"], interests: ["tech", "education", "business"], evidence: [{ title: "Sample: sponsored 12 student hackathons", kind: "sponsorship", days: 45 }, { title: "Sample: startup credits program announced", kind: "news", days: 90 }] },
  { name: "Sample Running Shoes", industry: "Athletic footwear", description: "Running shoes and apparel.", targetAudience: "runner, fitness, athlete, 25-44, outdoor", regions: ["Seattle", "national"], interests: ["sports", "fitness", "outdoor"], evidence: [{ title: "Sample: official shoe partner of a city 10K", kind: "sponsorship", days: 75 }] },
  { name: "Sample Craft Brewery", industry: "Beer", description: "Local craft brewery.", targetAudience: "25-34, 35-44, music fan, foodie, local", regions: ["Seattle", "Tacoma"], interests: ["music", "food", "community", "arts"], evidence: [{ title: "Sample: beer garden partner at a summer street fair", kind: "sponsorship", days: 120 }] },
  { name: "Sample Community Bank", industry: "Banking", description: "Neighborhood credit union.", targetAudience: "family, parent, local, young professional, immigrant", regions: ["Seattle", "Bellevue", "Renton"], interests: ["community", "family", "culture", "education"], evidence: [{ title: "Sample: sponsored a cultural heritage festival", kind: "sponsorship", days: 100 }, { title: "Sample: back-to-school drive campaign", kind: "campaign", days: 300 }] },
  { name: "Sample Yoga Wear", industry: "Apparel", description: "Yoga and athleisure clothing.", targetAudience: "women, fitness, 25-34, wellness", regions: ["national"], interests: ["fitness", "outdoor", "fashion"], evidence: [{ title: "Sample: park yoga series sponsor", kind: "sponsorship", days: 50 }] },
  { name: "Sample Food Delivery", industry: "Food delivery app", description: "Restaurant delivery app.", targetAudience: "college students, young professional, 18-34, foodie", regions: ["national"], interests: ["food", "music", "education", "community"], evidence: [{ title: "Sample: free-delivery codes at campus welcome week", kind: "campaign", days: 80 }] },
  { name: "Sample Gaming Headsets", industry: "Gaming hardware", description: "Headsets and gaming gear.", targetAudience: "gamer, teen, gen z, 18-24", regions: ["global"], interests: ["gaming", "tech"], evidence: [{ title: "Sample: prize sponsor for a LAN tournament", kind: "sponsorship", days: 25 }] },
  { name: "Sample Halal Grill", industry: "Restaurant chain", description: "Fast-casual halal grill.", targetAudience: "muslim, south asian, family, college students, local", regions: ["Seattle", "Kent", "Renton"], interests: ["culture", "community", "food", "family"], evidence: [{ title: "Sample: food sponsor for an Eid night market", kind: "sponsorship", days: 150 }] },
  { name: "Sample Art Supplies", industry: "Retail", description: "Art and craft supplies store.", targetAudience: "artist, creator, students, family, kids", regions: ["Seattle", "Portland"], interests: ["arts", "education", "family"], evidence: [] },
  { name: "Sample Rideshare", industry: "Transportation", description: "Rideshare app.", targetAudience: "young professional, college students, 18-34, music fan", regions: ["national"], interests: ["music", "community", "business"], evidence: [{ title: "Sample: safe-rides partner for a music festival", kind: "sponsorship", days: 400 }] },
  { name: "Sample Coworking", industry: "Real estate", description: "Coworking spaces.", targetAudience: "founder, entrepreneur, professional, developer, 25-44", regions: ["Seattle", "San Francisco"], interests: ["business", "tech"], evidence: [{ title: "Sample: hosts a monthly founder meetup", kind: "campaign", days: 20 }] },
  { name: "Sample Outdoor Gear", industry: "Outdoor retail", description: "Camping and hiking gear.", targetAudience: "outdoor, family, 25-44, athlete", regions: ["Seattle", "Denver", "national"], interests: ["outdoor", "fitness", "family", "community"], evidence: [{ title: "Sample: trail cleanup day sponsor", kind: "sponsorship", days: 65 }] },
];

async function main() {
  // Remove old sample brands (and their matches) so the seed can be re-run.
  await db.brand.deleteMany({ where: { isSample: true } });

  for (const [i, b] of brands.entries()) {
    const slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    await db.brand.create({
      data: {
        name: b.name,
        industry: b.industry,
        description: `${b.description} (Sample data for testing.)`,
        targetAudience: b.targetAudience,
        regions: b.regions,
        interests: b.interests,
        website: `https://example.com/sample/${slug}`,
        contactEmail: `sponsorships+${slug}@example.com`,
        source: "SEED",
        status: "ACTIVE",
        isSample: true,
        evidence: {
          create: b.evidence.map((e, j) => ({
            title: e.title,
            kind: e.kind,
            url: `https://example.com/sample/${slug}/proof-${i}-${j}`,
            date: daysAgo(e.days),
            summary: "Sample data. Not a real event.",
          })),
        },
      },
    });
  }

  for (const [key, value] of Object.entries({ autoSendAllowed: "true", maxMatchesPerEvent: "12", minScoreToDraft: "55", dailySendLimit: "50" })) {
    await db.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }

  console.log(`Seeded ${brands.length} SAMPLE brands (isSample=true, never emailed).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
