// Pluggable web search. Uses Tavily or Brave if a key is set; otherwise returns [].

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string;
};

export async function webSearch(query: string, max = 6): Promise<SearchResult[]> {
  try {
    if (process.env.TAVILY_API_KEY) return await tavily(query, max);
    if (process.env.BRAVE_SEARCH_API_KEY) return await brave(query, max);
  } catch (err) {
    console.error("[search] error", err);
  }
  return [];
}

async function tavily(query: string, max: number): Promise<SearchResult[]> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
    body: JSON.stringify({ query, max_results: max, search_depth: "basic", topic: "news", days: 365 }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Tavily ${res.status}`);
  const data = await res.json();
  return (data.results || []).map((r: { title?: string; url: string; content?: string; published_date?: string }) => ({
    title: r.title || r.url,
    url: r.url,
    snippet: (r.content || "").slice(0, 500),
    publishedDate: r.published_date,
  }));
}

async function brave(query: string, max: number): Promise<SearchResult[]> {
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(max));
  url.searchParams.set("freshness", "py"); // past year
  const res = await fetch(url, {
    headers: { Accept: "application/json", "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY! },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Brave ${res.status}`);
  const data = await res.json();
  return (data.web?.results || []).map((r: { title: string; url: string; description?: string; page_age?: string; age?: string }) => ({
    title: r.title,
    url: r.url,
    snippet: (r.description || "").replace(/<[^>]+>/g, "").slice(0, 500),
    publishedDate: r.page_age,
  }));
}

export function parseDate(s?: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
