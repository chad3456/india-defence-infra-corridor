/**
 * The state console joins about fifteen files on a state's name, and its
 * failure mode is quiet: a spelling that does not resolve drops a state, two
 * rows on one name replace each other, and a gap read as zero makes a finding.
 * Each check below re-reads the raw file rather than trusting the loader.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STATE_TOPICS } from "../lib/state-topics";
import {
  BETTER_BY, DEATHS_MORE, DOMAINS, TURNOUT_FALL, WORSE_BY, bandOf, bands, changeOf, districtPayload, flagsOf, improved, loadConsole, query, rankOf, slugOf, standouts, urlDate, zeroBand,
  type Indicator,
} from "../lib/state-console";

let failed = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (!cond) failed++; console.log(`  ${cond ? "ok  " : "FAIL"} ${name}${cond ? "" : `  ${detail}`}`); };
const raw = <T,>(...p: string[]): T => JSON.parse(readFileSync(join(process.cwd(), "data", ...p), "utf8")) as T;
const near = (a: number | undefined, b: number, tol = 0.05) => a !== undefined && Math.abs(a - b) <= tol;

const d = loadConsole();
const by = new Map(d.indicators.map((i) => [i.id, i]));
const at = (id: string, slug: string) => by.get(id)?.values[slug]?.[0];

console.log("\nstates and names");
ok("36 states and Union Territories, each once", d.states.length === 36 && new Set(d.states.map((s) => s.slug)).size === 36);
ok("28 states and 8 Union Territories", d.states.filter((s) => !s.ut).length === 28);
ok("every one is drawn", d.states.every((s) => s.d.length > 20 && s.box[2] > 0 && s.box[3] > 0), d.states.filter((s) => s.d.length <= 20).map((s) => s.slug).join());
ok("borders run both ways", d.states.every((s) => s.neighbours.every((n) => d.states.find((x) => x.slug === n)?.neighbours.includes(s.slug))));
const HALVES = new Set(["Dadra and Nagar Haveli", "Daman and Diu", "Dadara & Nagar Havelli", "Daman & Diu", "India"]);
const names: Record<string, string[]> = {
  population: raw<{ states: Array<{ state: string }> }>("geo", "state-stats.json").states.map((x) => x.state),
  governs: raw<{ states: Array<{ state: string }>; noLegislature: string[] }>("elections", "governs.json").states.map((x) => x.state),
  jandhan: raw<{ rows: Array<{ state: string }> }>("schemes", "jan-dhan.json").rows.map((x) => x.state),
  nfhs6: Object.keys(raw<{ geos: object }>("nfhs6", "states.json").geos),
  youth: Object.keys(raw<{ geos: object }>("youth", "states.json").geos),
  satp: raw<{ rows: Array<{ state: string }> }>("security", "lwe-states.json").rows.map((x) => x.state),
  districts: raw<{ rows: Array<{ state: string }> }>("spatial-india", "districts.json").rows.map((x) => x.state),
  ncrb: raw<{ breakdowns: Array<{ id: string; rows: Array<{ label: string }> }> }>("protests", "public-order.json").breakdowns.find((b) => b.id === "riots-rate-states-2024")!.rows.map((r) => r.label),
};
for (const [file, xs] of Object.entries(names)) { const lost = [...new Set(xs)].filter((x) => !HALVES.has(x) && !slugOf(x)); ok(`${file}: every state name resolves`, lost.length === 0, lost.join(", ")); }
ok("half of a merged territory resolves to nothing", slugOf("Daman & Diu") === null && slugOf("Dadra and Nagar Haveli") === null);

console.log("\nindicators");
ok("ids are unique and every domain has some", by.size === d.indicators.length && DOMAINS.every((x) => d.indicators.some((i) => i.domain === x)));
ok("each has a source with a link, a date and a publisher", d.indicators.every((i) => { const s = d.sources[i.source]; return !!s && /^https:\/\//.test(s.url) && /^\d{4}-\d\d-\d\d$/.test(s.accessed) && s.publisher.length > 2; }), d.indicators.filter((i) => !/^\d{4}-\d\d-\d\d$/.test(d.sources[i.source]?.accessed ?? "")).map((i) => i.id).join());
ok("each says what period it describes and why a state can be missing", d.indicators.every((i) => i.asOf.length >= 4 && i.missing.length > 10));
ok("every value is a finite number, and shares lie between 0 and 100", d.indicators.every((i) => Object.values(i.values).every(([v]) => Number.isFinite(v) && v >= 0 && (i.unit !== "%" || v <= 100))));
ok("at least 18 states behind each measure", d.indicators.every((i) => Object.keys(i.values).length >= 18), d.indicators.map((i) => `${i.id} ${Object.keys(i.values).length}`).join());
ok("figures worked out here say how", ["ptr", "nh", "nh4", "rail", "electrified", "msme", "jdbalance", "jdaccounts", "airports"].every((id) => (by.get(id)?.derived ?? "").length > 8));
ok("a change is only given with the round it is measured from", d.indicators.every((i) => !!i.prevAsOf || Object.values(i.values).every((v) => v[1] === null)));

console.log("\nagainst the raw files");
const n6 = raw<{ geos: Record<string, number[][]> }>("nfhs6", "states.json").geos;
ok("Bihar's stunting is the fact sheet's total column", at("stunting", "bihar") === n6.Bihar!.find((r) => r[0] === 69)![3] && by.get("stunting")!.values.bihar![1] === n6.Bihar!.find((r) => r[0] === 69)![4]);
ok("Manipur has no NFHS-6 figure and is not given one", d.indicators.filter((i) => i.source === "nfhs6").every((i) => !i.values.manipur));
const jd = raw<{ rows: Array<{ state: string; totalAccounts: number; croreDeposits: number }> }>("schemes", "jan-dhan.json").rows.filter((r) => /Jammu/.test(r.state));
ok("Jammu and Kashmir's Jan Dhan rows are added, not overwritten", near(at("jdbalance", "jammu-and-kashmir"), (jd.reduce((a, r) => a + r.croreDeposits, 0) * 1e7) / jd.reduce((a, r) => a + r.totalAccounts, 0)));
const dist = raw<{ rows: Array<{ objectid: number | string; state: string }> }>("spatial-india", "districts.json").rows;
const val = raw<{ values: Record<string, Record<string, [number | null, boolean]>> }>("spatial-india", "values.json").values;
const add = (state: string, id: string) => dist.filter((r) => r.state === state).map((r) => val[String(r.objectid)]?.[id]);
const sum = (xs: Array<[number | null, boolean] | undefined>) => xs.reduce((a, x) => a + (x?.[0] ?? 0), 0);
ok("Bihar's pupils per teacher is its districts' enrolment over teachers", near(at("ptr", "bihar"), sum(add("Bihar", "udise_enrolment")) / sum(add("Bihar", "udise_teachers"))));
const holed = [...new Set(dist.map((r) => r.state))].filter((s) => add(s, "udise_teachers").some((x) => !x || x[0] === null || x[1]));
ok("a state with an unmeasured district gets no total", holed.length > 0 && holed.every((s) => at("ptr", slugOf(s)!) === undefined), holed.join());
const lwe = by.get("lwe")!;
ok("conflict deaths compare two full years, not the running one", Number(lwe.asOf) === Math.max(...raw<{ rows: Array<{ year: number }> }>("security", "lwe-states.json").rows.map((r) => r.year)) - 1 && Number(lwe.prevAsOf) === Number(lwe.asOf) - 1);
ok("a state SATP does not track is absent, not zero", !lwe.values.assam && !lwe.values["jammu-and-kashmir"] && lwe.values.goa?.[0] === 0);
ok("Jammu and Kashmir's turnout has no change: the 2019 electorate included Ladakh", changeOf(by.get("turnout")!, "jammu-and-kashmir") === null && at("turnout", "jammu-and-kashmir") !== undefined);

console.log("\narithmetic");
const toy = (dir: 1 | -1 | 0, vals: Record<string, [number, number | null]>): Indicator => ({ id: "x", name: "x", domain: "People", unit: "%", dir, asOf: "2024", source: "nfhs6", values: vals, missing: "" });
const t = { a: [10, 5], b: [10, 12], c: [30, null], d: [0, 0] } as Record<string, [number, number | null]>;
ok("best first follows the direction, and ties share a place", rankOf(toy(1, t), "c")!.rank === 1 && rankOf(toy(1, t), "a")!.rank === 2 && rankOf(toy(1, t), "b")!.rank === 2 && rankOf(toy(-1, t), "d")!.rank === 1 && rankOf(toy(1, t), "zz") === null);
ok("a rise is better only where higher is better", improved(toy(1, t), 5) === true && improved(toy(-1, t), 5) === false && improved(toy(0, t), 5) === null && improved(toy(1, t), 0) === null);
ok("no change is made from a missing round", changeOf(toy(1, t), "c") === null && changeOf(toy(1, t), "a") === 5);
const e = bands([0, 0, 0, 1, 3, 10, 40, 363]);
ok("zero has a band of its own when several places are at zero", e[0] === 0 && e[1] === 1 && bandOf(0, e) === 0 && bandOf(1, e) === 1 && bandOf(363, e) === e.length - 1 && zeroBand(e, [0, 1, 3]));
ok("a link's own date is read, and only a real one", urlDate("http://x.in/news/2026/03/29/story.html") === "2026-03-29" && urlDate("http://x.in/a-2026-13-45") === null && urlDate("http://x.in/story") === null);

console.log("\nflags");
const flags = flagsOf(d);
ok("every flag meets its printed rule", flags.every((f) => { const i = by.get(f.indicator)!, c = changeOf(i, f.slug)!; return c === f.change && (f.kind === "worse" ? c * i.dir <= -WORSE_BY : f.kind === "better" ? c * i.dir >= BETTER_BY : f.kind === "deaths" ? c >= DEATHS_MORE : c <= -TURNOUT_FALL); }));
const missed = d.indicators.filter((i) => i.source === "nfhs6" && i.unit === "%" && i.dir !== 0).flatMap((i) => d.states.filter((s) => { const c = changeOf(i, s.slug); return c !== null && c * i.dir <= -WORSE_BY && !flags.some((f) => f.kind === "worse" && f.slug === s.slug && f.indicator === i.id); }));
ok("no fall that meets the rule is left out", missed.length === 0);
ok("good and bad movements are both flagged", flags.some((f) => f.kind === "better") && flags.some((f) => f.kind === "worse"));
ok("nothing without a direction is called better or worse", flags.every((f) => (f.kind !== "better" && f.kind !== "worse") || by.get(f.indicator)!.dir !== 0));
ok("a state is never among the best and the last on one measure", d.states.every((s) => { const x = standouts(d, s.slug); return x.first.every((i) => !x.last.includes(i)); }));

console.log("\nfilter");
const q = query(d, [{ indicator: "stunting", op: "gte", value: 30 }]);
ok("a state with no figure is unknown, neither a match nor a miss", !q.match.has("manipur") && q.unknown.has("manipur") && q.match.has("bihar") && !q.match.has("kerala"));
const both = query(d, [{ indicator: "stunting", op: "gte", value: 30 }, { indicator: "seats", op: "gte", value: 30 }]);
ok("two conditions keep only states that meet both", both.match.size > 0 && [...both.match].every((s) => q.match.has(s) && at("seats", s)! >= 30));
ok("a state ruled out by a known figure is not called unknown", !both.unknown.has("manipur"));

console.log("\nlinks, events and districts");
ok("every link names real states and a known source", d.entities.every((x) => x.states.length > 0 && x.states.every((s) => d.states.some((y) => y.slug === s)) && !!d.sources[x.source]));
ok("corridors are placed by node: the Eastern freight line in Punjab and Bihar, the trilateral highway in Manipur", ["punjab", "bihar"].every((s) => d.entities.find((x) => x.id === "corridor:edfc")?.states.includes(s)) && d.entities.find((x) => x.id === "corridor:trilateral")?.states.join() === "manipur");
ok("no corridor or expressway is listed twice for a state", d.states.every((s) => { const n = d.entities.filter((x) => (x.kind === "corridor" || x.kind === "expressway") && x.states.includes(s.slug)).map((x) => x.name); return new Set(n).size === n.length; }));
ok("every event has a web link, a state and a place on the map", d.events.length > 50 && d.events.every((x) => /^https?:\/\//.test(x.url) && x.x >= 0 && x.x <= d.width && x.y >= 0 && x.y <= d.height && !/<|>/.test(x.title)));
ok("no event sits more than a week from the date in its link", d.events.every((x) => { const u = urlDate(x.url); return !u || Math.abs(Date.parse(x.date) - Date.parse(u)) <= 7 * 864e5; }));
let shapes = 0, estimates = 0;
for (const s of d.states) {
  const p = districtPayload(s.slug)!;
  shapes += p.districts.length;
  for (const x of p.districts) for (const [k, v] of Object.entries(x.v)) if (v !== null && val[x.id]?.[k]?.[1]) estimates++;
}
ok("all 780 districts open under some state", shapes === 780, String(shapes));
ok("no estimated district value is shown", estimates === 0, String(estimates));
ok("an unknown state opens nothing", districtPayload("atlantis") === null);
ok("each headline theme has a search", STATE_TOPICS.length >= 3 && STATE_TOPICS.every(([n, s]) => n.length > 2 && s.length > 5));
ok("the page's data stays under 300 KB", JSON.stringify(d).length < 300_000, String(JSON.stringify(d).length));

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
