/**
 * What is being reported about one state now, for /state-console. Only the 36
 * names this site knows are ever searched for, so the route cannot be used as
 * an open relay. Headlines are pointers to reports: none becomes a figure.
 */
import { NextResponse, type NextRequest } from "next/server";
import { parseFeed, newestFirst } from "@/lib/feed-parse";
import { splitOutlet, type LiveHeadline } from "@/lib/live-shared";
import { atlasStateBySlug } from "@/lib/elections-atlas-shared";
import { STATE_TOPICS } from "@/lib/state-topics";

async function topic(state: string, name: string, q: string): Promise<LiveHeadline[]> {
  try {
    const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(`"${state}" ${q} when:7d`)}&hl=en-IN&gl=IN&ceid=IN:en`, {
      headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36" },
      signal: AbortSignal.timeout(6_000), next: { revalidate: 120 },
    });
    if (!r.ok) return [];
    return newestFirst(parseFeed(await r.text(), "Google News", "gnews")).slice(0, 12).map((it) => {
      const s = splitOutlet(it.title);
      return { title: s.title, outlet: s.outlet, url: it.url, published: it.published, topic: name };
    });
  } catch { return []; }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const st = atlasStateBySlug(req.nextUrl.searchParams.get("state") ?? "");
  if (!st) return NextResponse.json({ error: "unknown state" }, { status: 404 });
  const lists = await Promise.all(STATE_TOPICS.map(([n, q]) => topic(st.name, n, q)));
  return NextResponse.json({
    fetchedAt: new Date().toISOString(), state: st.name, verified: false,
    topics: Object.fromEntries(STATE_TOPICS.map(([n], i) => [n, lists[i]])),
    note: "Headlines as aggregated by Google News in the last seven days. Reports, not facts; nothing here enters the site's record.",
  }, { headers: { "cache-control": "public, s-maxage=120, stale-while-revalidate=600" } });
}
