/**
 * /entertainment: every figure is sourced, ranges are ranges, the derived
 * numbers are what the page says they are, and the claims the page makes in
 * prose still hold against the data.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadMarvelIndia } from "../lib/entertainment";
import { ENT_LIVE_TOPICS } from "../lib/entertainment-topics";
import { KINDS, KIND_NAME, NEEDS, SKIP, deal, invalid, newGame, play, playAll, playbook, shareByWeek } from "../lib/release-game";
import { KIND_FILMS, gameParams } from "../lib/release-game-params";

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

console.log("\nRelease Window, the game");
{
  const gp = gameParams();
  for (const k of KINDS) {
    const fs = KIND_FILMS[k].map((id) => m.films.find((f) => f.id === id)!);
    ok(`${KIND_NAME[k]}: its range is the record's, for ${fs.map((f) => f.title).join(", ")}`, gp.kinds[k].range[0] === Math.min(...fs.map((f) => f.net[0])) && gp.kinds[k].range[1] === Math.max(...fs.map((f) => f.net[1])) && gp.kinds[k].sources.length >= 2);
  }
  ok("the kinds rank as the record does: the new hero earns least", gp.kinds.newhero.range[1] < gp.kinds.crossover.range[0] && gp.kinds.crossover.range[1] < gp.kinds.teamup.range[0]);
  ok("language shares add up to 100%", Math.abs(Object.values(gp.langShare).reduce((a, v) => a + v, 0) - 100) < 1e-9);
  const sw = shareByWeek(gp);
  ok("the distributor's share runs from the record's week one to its floor", sw[0] === m.distributorShare.week1 && sw[3] === m.distributorShare.low && sw.every((v, i) => i === 0 || v < sw[i - 1]!));
  ok("apparel margins are the retailer's filed ones (2–5%)", gp.apparelMargin.range[0] > 2 && gp.apparelMargin.range[1] < 5);
  ok("crowdfunding tops out at SHASN's claimed total", gp.crowdfund.top === 4.5);
  ok("conventions grow from the record's 4 cities to 11", gp.cities.start === 4 && gp.cities.max === 11);

  const a = JSON.stringify(deal(4242)), b = JSON.stringify(deal(4242));
  ok("a seed deals the same deck every time", a === b && a !== JSON.stringify(deal(4243)));
  const s0 = newGame(99);
  const sA = play(s0, gp, SKIP), sB = play(s0, gp, { ...SKIP, card: s0.deck[0]!.cards.findIndex((c) => NEEDS[c.kind] === 0) === -1 ? null : s0.deck[0]!.cards.findIndex((c) => NEEDS[c.kind] === 0) });
  ok("a decision never changes what is dealt later", JSON.stringify(sA.deck) === JSON.stringify(sB.deck));
  const tu = (() => { for (let seed = 1; seed < 500; seed++) { const g = newGame(seed); const i = g.deck[0]!.cards.findIndex((c) => c.kind === "teamup"); if (i >= 0) return { g, i }; } return null; })()!;
  ok("a team-up finale is refused on starting goodwill", /needs 6 goodwill/.test(invalid(tu.g, gp, { ...SKIP, card: tu.i, langs: ["English"] }) ?? ""));
  ok("more than three deals are refused", /Only 3 deals/.test(invalid(s0, gp, { ...SKIP, cities: 2, crowdfund: true }) ?? ""));
  ok("a release without English is refused", invalid(s0, gp, { ...SKIP, langs: ["Hindi"] }) !== null);
  ok("the same seed and moves replay to the same score", playAll(7, gp, playbook).cash === playAll(7, gp, playbook).cash);

  let sane = true, titlesClean = true;
  const pbScores: number[] = [], skipScores: number[] = [];
  for (let seed = 1; seed <= 60; seed++) {
    const g = playAll(seed, gp, playbook);
    pbScores.push(g.cash); skipScores.push(playAll(seed, gp, () => SKIP).cash);
    for (const o of g.log) if (![o.net, o.rental, o.cashAfter].every(Number.isFinite) || o.gwAfter < 0 || o.gwAfter > 10 || o.rental > o.net) sane = false;
    if (g.cities > gp.cities.max - gp.cities.start) sane = false;
    for (const sl of g.deck) for (const c of sl.cards) if (/avenger|spider|marvel|deadpool|wolverine|thor|hulk|iron man|captain|doom|thanos|loki|x-men/i.test(c.title)) titlesClean = false;
  }
  ok("60 whole games: every number finite, goodwill 0–10, the distributor never keeps more than the net", sane);
  ok("no card borrows a studio's character or film names", titlesClean);
  ok("no title is dealt twice in one game", Array.from({ length: 60 }, (_, i) => deal(i + 1).flatMap((sl) => sl.cards.map((c) => c.title))).every((ts) => new Set(ts).size === ts.length));
  const med = (xs: number[]) => [...xs].sort((x, y) => x - y)[xs.length >> 1]!;
  ok("strategy matters: the playbook's median beats doing nothing by over ₹300 crore", med(pbScores) - med(skipScores) > 300, `${med(pbScores)} vs ${med(skipScores)}`);
  const gpage = readFileSync(join(process.cwd(), "app", "entertainment", "game", "page.tsx"), "utf8");
  ok("the game page says its results are play, not figures", /A game, not a forecast/.test(gpage) && /game rule/.test(gpage));
  ok("the game page lists where every rule comes from", (gpage.match(/basis: "(record|derived|game rule)"/g) ?? []).length >= 10);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
if (failed) process.exitCode = 1;
