/**
 * /entertainment: every figure is sourced, ranges are ranges, the derived
 * numbers are what the page says they are, and the claims the page makes in
 * prose still hold against the data.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadMarvelIndia } from "../lib/entertainment";
import { ENT_LIVE_TOPICS } from "../lib/entertainment-topics";

let failed = 0;
const ok = (name: string, cond: boolean, detail = "") => { console.log(`  ${cond ? "ok  " : "FAIL"} ${name}${!cond && detail ? `  ${detail}` : ""}`); if (!cond) failed++; };
const raw = readFileSync(join(process.cwd(), "data", "entertainment", "marvel-india.json"), "utf8");
const m = loadMarvelIndia();

console.log("Sources");
const urls = [...raw.matchAll(/"(https?:\/\/[^"]+)"/g)].map((x) => x[1]!);
ok(`every link is https (${urls.length} links)`, urls.every((u) => u.startsWith("https://")), urls.filter((u) => !u.startsWith("https://")).join());
ok("no posts from X or Twitter", !urls.some((u) => /(^|\/\/)(www\.)?(x|twitter)\.com\//.test(u)));
ok("an access date is recorded", /^\d{4}-\d{2}-\d{2}$/.test(m.accessed));
// Anything shown must carry its sources: walk every object with a figure.
const walk = (v: unknown, path: string, out: string[]) => {
  if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, out));
  else if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const hasFigure = ["net", "footfall", "revenue", "usdM", "claim", "text", "what", "points", "parts"].some((k) => k in o);
    const sourced = ["sources", "url"].some((k) => k in o) || path.includes(".points[");
    if (hasFigure && !sourced && path !== "$") out.push(path);
    for (const [k, x] of Object.entries(o)) walk(x, `${path}.${k}`, out);
  }
};
const unsourced: string[] = [];
walk(JSON.parse(raw), "$", unsourced);
ok("every figure, claim and partner carries its sources", unsourced.length === 0, unsourced.join(" "));
ok("no merchandise sales figure is stored (none is published)", !/"[a-z]*sales[a-z]*"\s*:\s*\d/i.test(raw));

console.log("\nThe box office");
for (const f of m.films) {
  ok(`${f.title}: at least two sources`, f.sources.length >= 2);
  ok(`${f.title}: a range is ordered and positive`, f.net[0] > 0 && f.net[0] <= f.net[1]);
  if (f.status === "running") ok(`${f.title}: a running total says how many days it covers`, (f.days ?? 0) > 0);
}
ok("films are drawn biggest first", m.films.every((f, i) => i === 0 || m.films[i - 1]!.net[1] >= f.net[1]));
ok("Spider-Man films are Sony's, the rest Disney's", m.films.every((f) => (f.title.startsWith("Spider-Man") ? f.distributor === "Sony" : f.distributor === "Disney")));
const hw = m.hollywood.points;
ok("each year's Hollywood share matches its rupees (within a point)", hw.every((p) => Math.abs((100 * p.hollywood) / p.total - p.share) <= 1));
const ddLang = m.languages[0]!;
ok("Doomsday's language split adds up to its opening day", Math.abs(Object.values(ddLang.parts).reduce((a, v) => a + v, 0) - m.doomsday.opening!) < 0.6);

console.log("\nDerived figures");
ok("opening ratio is Doomsday over Endgame", Math.abs(m.derived.openingRatio - m.doomsday.opening! / m.endgame.opening!) < 1e-9);
ok("the distributor's cut is a range inside the net", m.derived.doomsdayShare[0] < m.derived.doomsdayShare[1] && m.derived.doomsdayShare[1] < m.doomsday.net[0]);
ok("Disney and Sony are counted apart", m.derived.disneyNet > 0 && m.derived.sonyNet > 0);

console.log("\nWhat the page says in prose");
const page = readFileSync(join(process.cwd(), "app", "entertainment", "page.tsx"), "utf8");
const top2 = m.films.slice(0, 3).map((f) => f.title);
ok("'loves the Avengers and Spider-Man': the top three are Avengers or Spider-Man films", top2.every((t) => /^(Avengers|Spider-Man)/.test(t)), top2.join(" | "));
ok("…and the bottom one is neither", !/^(Avengers|Spider-Man)/.test(m.films.at(-1)!.title));
ok("'passed Endgame's whole Indian run': Doomsday so far exceeds Endgame's lifetime", m.doomsday.net[0] > m.endgame.net[1]);
ok("'the biggest Hollywood film ever shown here' is the biggest film in the record", m.films[0]!.id === "bnd");
ok("Hollywood's share rose in the latest year", hw.at(-1)!.share > hw.at(-2)!.share);
ok("dubbed shows are a large share of Doomsday's opening (over 40%)", 100 - (m.derived.languageShares[0]!.shares.English ?? 100) > 40);
const games = m.derived.estimateSpread.find((g) => g.market === "Board games")!;
ok("'differ by more than three times': the board-game estimates do", games.ratio > 3);
ok("'roughly doubled': Comic Con's season footfall grew 1.5–2.5×", m.derived.conventionGrowth >= 1.5 && m.derived.conventionGrowth <= 2.5);
ok("the brand count covers every named partner", m.partners.count >= m.partners.named.length);
ok("moments run in date order", m.moments.every((t, i) => i === 0 || m.moments[i - 1]!.date <= t.date));
ok("the page never states a merchandise sales figure", !/merchandise sales (of|were|was|reached) ₹/i.test(page));

console.log("\nLive reporting");
const route = join(process.cwd(), "app", "api", "entertainment-live", "route.ts");
ok("the live route exists and reads the shared topics", existsSync(route) && readFileSync(route, "utf8").includes("ENT_LIVE_TOPICS"));
ok("searches cover box office, merchandise, comics and board games", ["Box office", "Merchandise", "Comics", "Board games"].every((t) => ENT_LIVE_TOPICS.some(([n]) => n === t)));
ok("every search is bounded in time", ENT_LIVE_TOPICS.every(([, q]) => /when:\d+d/.test(q)));

console.log(failed ? `\n${failed} failed` : "\nall passed");
if (failed) process.exitCode = 1;
