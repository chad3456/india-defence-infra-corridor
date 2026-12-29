/**
 * The state console's loader: every state-level record this site holds, joined
 * on one list of 36 states and Union Territories. Server only.
 *
 * It adds no figure of its own. Each indicator names its source and date, and
 * a figure this site worked out carries the arithmetic with it. Where a source
 * has no figure for a state, that state is left out of the indicator and the
 * page says why.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { geoContains, geoMercator, geoPath, type GeoProjection } from "d3-geo";
import { feature, neighbors } from "topojson-client";
import type { Feature, Geometry as GeoGeometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import { ATLAS_STATES, atlasState, atlasStateBySlug, type AtlasState, type GovernsFile } from "./elections-atlas-shared";
import { UNION_TERRITORIES, cellOf, markOf, type Nfhs6States } from "./nfhs6";
import { idOf, simplifyRing, type Geometry, type SpatialDistricts, type SpatialValues } from "./spatial-india";
import type { ConsoleData, ConsoleEvent, ConsoleState, DistrictMeasure, DistrictPayload, Domain, Entity, Indicator, Source } from "./state-console-shared";

export * from "./state-console-shared";

/**
 * Every file is named in full. A path built from variables makes the bundler
 * ship the whole data folder with the district route, which is larger than a
 * serverless function may be.
 */
const FILES = {
  "corridors/corridors.json": () => join(process.cwd(), "data", "corridors", "corridors.json"),
  "elections/governs.json": () => join(process.cwd(), "data", "elections", "governs.json"),
  "elections/statewise.json": () => join(process.cwd(), "data", "elections", "statewise.json"),
  "events.json": () => join(process.cwd(), "data", "events.json"),
  "geo/corridors.json": () => join(process.cwd(), "data", "geo", "corridors.json"),
  "geo/india-states.topo.json": () => join(process.cwd(), "data", "geo", "india-states.topo.json"),
  "geo/state-layers.json": () => join(process.cwd(), "data", "geo", "state-layers.json"),
  "geo/state-stats.json": () => join(process.cwd(), "data", "geo", "state-stats.json"),
  "nfhs6/states.json": () => join(process.cwd(), "data", "nfhs6", "states.json"),
  "pillars/pillars.json": () => join(process.cwd(), "data", "pillars", "pillars.json"),
  "protests/public-order.json": () => join(process.cwd(), "data", "protests", "public-order.json"),
  "schemes/jan-dhan.json": () => join(process.cwd(), "data", "schemes", "jan-dhan.json"),
  "security/lwe-states.json": () => join(process.cwd(), "data", "security", "lwe-states.json"),
  "spatial-india/districts.json": () => join(process.cwd(), "data", "spatial-india", "districts.json"),
  "spatial-india/outlines.json": () => join(process.cwd(), "data", "spatial-india", "outlines.json"),
  "spatial-india/values.json": () => join(process.cwd(), "data", "spatial-india", "values.json"),
  "youth/states.json": () => join(process.cwd(), "data", "youth", "states.json"),
} as const;
const cache = new Map<string, unknown>();
function read<T>(name: keyof typeof FILES): T | null {
  if (!cache.has(name)) { const f = FILES[name](); cache.set(name, existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null); }
  return cache.get(name) as T | null;
}
const day = (iso: string | undefined) => (iso ?? "").slice(0, 10);

/* ── One name for each state ── */

/** Spellings that dropping "&", "NCT of" and punctuation does not reconcile. */
const ALIAS: Record<string, string> = {
  "Arunanchal Pradesh": "arunachal-pradesh",
  "Andaman & Nicobar Island": "andaman-and-nicobar-islands", "Andaman & Nicobar": "andaman-and-nicobar-islands", "A&N Islands": "andaman-and-nicobar-islands",
  "D&N Haveli and Daman & Diu": "dadra-nagar-haveli-daman-diu", "NCT OF Delhi": "delhi", "NCT of Delhi": "delhi",
};
/** Dadra & Nagar Haveli or Daman & Diu alone is half of today's territory, so neither resolves to it. */
export function slugOf(name: string): string | null {
  return ALIAS[name] ?? atlasState(name)?.slug ?? null;
}

/* ── Geometry: one projection, shared by the states and their districts ── */

const W = 760, H = 860;
const ringArea = (r: number[][]) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]!; return a + (p[0]! * q[1]! - q[0]! * p[1]!); }, 0);
/** d3-geo wants outer rings clockwise; GeoJSON winds them the other way. */
const wind = (poly: number[][][]) => poly.map((r, i) => ((i === 0 ? ringArea(r) > 0 : ringArea(r) < 0) ? [...r].reverse() : r));
function drawable(g: Geometry, tol: number): GeoGeometry | null {
  const polys = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((p) => p.map((r) => simplifyRing(r, tol)).filter((r) => r.length >= 4)).filter((p) => p.length > 0).map(wind);
  return polys.length ? { type: "MultiPolygon", coordinates: polys } : null;
}

type StateFeature = Feature<GeoGeometry, { name: string | null }>;
let geo: { proj: GeoProjection; features: StateFeature[]; borders: number[][] } | null = null;
function geography() {
  if (geo) return geo;
  const topo = read<Topology>("geo/india-states.topo.json");
  if (!topo) throw new Error("data/geo/india-states.topo.json is missing");
  const obj = topo.objects.india as GeometryCollection<{ name: string | null }>;
  const features = feature(topo, obj).features as StateFeature[];
  geo = { proj: geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], { type: "FeatureCollection", features }), features, borders: neighbors(obj.geometries) };
  return geo;
}
const polygonsOf = (s: AtlasState) => geography().features.filter((f) => f.properties.name !== null && s.topo.includes(f.properties.name));
/** Which state a point falls in, on the site's own state map. Null at sea or abroad. */
function stateAt(lon: number, lat: number): string | null {
  const f = geography().features.find((x) => x.properties.name && geoContains(x, [lon, lat]));
  return f ? slugOf(f.properties.name!) : null;
}
/** A corridor's Indian end is often a port or a border post, just outside a simplified outline: look about 25 km around it. */
function stateNear(lon: number, lat: number): string | null {
  const own = stateAt(lon, lat);
  if (own) return own;
  const near = new Set([0, 1, 2, 3, 4, 5, 6, 7].map((k) => stateAt(lon + 0.22 * Math.cos((k * Math.PI) / 4), lat + 0.22 * Math.sin((k * Math.PI) / 4))).filter((x): x is string => !!x));
  return near.size === 1 ? [...near][0]! : null;
}
const districtRows = () => read<SpatialDistricts>("spatial-india/districts.json")?.rows ?? [];
function districtsIn(slug: string, tol: number): Array<{ id: string; name: string; g: GeoGeometry }> {
  const outlines = read<Record<string, Geometry>>("spatial-india/outlines.json") ?? {};
  return districtRows().flatMap((r) => {
    const id = idOf(r);
    if (!id || !outlines[id] || slugOf(String(r.state ?? "")) !== slug) return [];
    const g = drawable(outlines[id]!, tol);
    return g ? [{ id, name: String(r.district ?? ""), g }] : [];
  });
}

/* ── Sources ── */

const SPATIAL = "read through Spatial India's district dataset (spatialindia.com)";
function sources(): Record<string, Source> {
  const n6 = read<Nfhs6States>("nfhs6/states.json"), y = read<Nfhs6States>("youth/states.json"), g = read<GovernsFile>("elections/governs.json");
  const sv = day(read<SpatialValues>("spatial-india/values.json")?.fetchedAt), jd = read<{ builtAt: string; asOf: string; source: string }>("schemes/jan-dhan.json");
  const stats = read<{ builtAt: string }>("geo/state-stats.json"), layers = read<{ builtAt?: string }>("geo/state-layers.json");
  const po = read<{ accessed: string; sources: Record<string, { title: string; url: string; publisher: string }> }>("protests/public-order.json");
  const list: Source[] = [
    { id: "nfhs6", publisher: n6?.source.publisher ?? "", title: n6?.source.title ?? "", url: n6?.source.url ?? "", accessed: day(n6?.fetchedAt), asOf: "2023–24" },
    { id: "youth", publisher: y?.source.publisher ?? "", title: y?.source.title ?? "", url: y?.source.url ?? "", accessed: day(y?.fetchedAt), asOf: "2019–21" },
    { id: "population", publisher: "Wikipedia, citing the Census of India", title: "States and union territories of India by population: 2024 projections, not a count", url: "https://en.wikipedia.org/wiki/List_of_states_and_union_territories_of_India_by_population", accessed: day(stats?.builtAt), asOf: "2024" },
    { id: "literacy", publisher: "Wikipedia, citing the Census of India", title: "List of Indian states and union territories by literacy rate", url: "https://en.wikipedia.org/wiki/List_of_Indian_states_and_union_territories_by_literacy_rate", accessed: day(read<{ builtAt?: string; fetchedAt?: string }>("pillars/pillars.json")?.builtAt ?? read<{ fetchedAt?: string }>("pillars/pillars.json")?.fetchedAt), asOf: "2011" },
    { id: "udise", publisher: "Ministry of Education", title: `UDISE+ 2024–25, ${SPATIAL}`, url: "https://dashboard.udiseplus.gov.in", accessed: sv, asOf: "2024–25" },
    { id: "nh", publisher: "Ministry of Road Transport & Highways", title: `National Highway layer, PM GatiShakti, ${SPATIAL}`, url: "https://bharatmaps.gov.in", accessed: sv, asOf: "2024" },
    { id: "rail", publisher: "Ministry of Railways", title: `Railway track layer, Indian Railways GeoPortal, ${SPATIAL}`, url: "https://gis.indianrailways.gov.in", accessed: sv, asOf: "2024" },
    { id: "msme", publisher: "Ministry of Micro, Small and Medium Enterprises", title: `Udyam registrations, ${SPATIAL}`, url: "https://data.gov.in", accessed: sv, asOf: "2026" },
    { id: "jandhan", publisher: "Pradhan Mantri Jan-Dhan Yojana, Ministry of Finance", title: "State-wise account statistics", url: jd?.source ?? "https://pmjdy.gov.in/statewise-statistics", accessed: day(jd?.builtAt), asOf: jd?.asOf ?? "" },
    { id: "airports", publisher: "OurAirports", title: "Scheduled-service airports, placed by coordinate", url: "https://ourairports.com/data/", accessed: day(layers?.builtAt), asOf: day(layers?.builtAt) },
    { id: "ncrb", publisher: po?.sources["ncrb:2024:v1"]?.publisher ?? "National Crime Records Bureau", title: po?.sources["ncrb:2024:v1"]?.title ?? "", url: po?.sources["ncrb:2024:v1"]?.url ?? "", accessed: po?.accessed ?? "", asOf: "2024" },
    { id: "satp", publisher: "South Asia Terrorism Portal", title: "Left-wing extremism fatalities by state, compiled from press reports", url: "https://www.satp.org/datasheet-terrorist-attack/fatalities/india-maoistinsurgency", accessed: day(read<{ fetchedAt: string }>("security/lwe-states.json")?.fetchedAt), asOf: "" },
    { id: "ge", publisher: "Wikipedia, citing the Election Commission of India", title: "2024 Indian general election: electors, voters and turnout by state", url: "https://en.wikipedia.org/wiki/2024_Indian_general_election", accessed: day(read<{ builtAt: string }>("elections/statewise.json")?.builtAt), asOf: "2024" },
    { id: "governs", publisher: g?.source.publisher ?? "", title: g?.source.title ?? "", url: g?.source.url ?? "", accessed: day(g?.fetchedAt), asOf: day(g?.fetchedAt) },
    { id: "corridors", publisher: "Bharat Tracker", title: "India's economic corridors, each with its own sources", url: "/corridors", accessed: read<{ accessed: string }>("corridors/corridors.json")?.accessed ?? "", asOf: "" },
    { id: "expressways", publisher: "Bharat Tracker", title: "Expressway register: schematic lines between named cities", url: "/map", accessed: read<{ lastVerified: string }>("geo/corridors.json")?.lastVerified ?? "", asOf: "" },
    { id: "episodes", publisher: "Bharat Tracker", title: "Protest and public-order episodes, each with its own source", url: "/protests", accessed: po?.accessed ?? "", asOf: "" },
    { id: "map", publisher: "Bharat Tracker", title: "State boundary file, drawn before the 2019 and 2020 changes", url: "/sources", accessed: "", asOf: "" },
  ];
  return Object.fromEntries(list.map((s) => [s.id, s]));
}

/* ── Indicators ── */

type Values = Indicator["values"];
type Row = [slug: string | null, now: number | null | undefined, prev?: number | null];
/** Two rows landing on one state would silently replace each other, so that stops the build instead. */
const collect = (rows: Row[]): Values => {
  const seen = new Set<string>();
  for (const [s, v] of rows) if (s && typeof v === "number") { if (seen.has(s)) throw new Error(`state console: two rows for ${s}`); seen.add(s); }
  return Object.fromEntries(rows.flatMap(([s, v, p]) => (s && typeof v === "number" && Number.isFinite(v) ? [[s, [v, p ?? null]]] : [])));
};

const NFHS: Array<[n: number, id: string, name: string, domain: Domain, dir: 1 | -1 | 0, district?: string]> = [
  [2, "under15", "Population under 15", "People", 0],
  [18, "tfr", "Children per woman", "People", 0],
  [4, "electricity", "People in homes with electricity", "People", 1, "nfhs5_electricity"],
  [5, "water", "People with an improved water source", "People", 1, "nfhs5_drinking_water"],
  [69, "stunting", "Children who are stunted", "Health", -1, "nfhs5_stunting"],
  [72, "underweight", "Children who are underweight", "Health", -1, "nfhs5_underweight"],
  [44, "vaccinated", "Children fully vaccinated", "Health", 1, "nfhs5_vaccination"],
  [35, "births", "Births in a health facility", "Health", 1, "nfhs5_inst_delivery"],
  [30, "anc", "Mothers with four check-ups", "Health", 1, "nfhs5_antenatal_4visits"],
  [7, "insurance", "Households with health cover", "Health", 1, "nfhs5_health_insurance"],
  [16, "childmarriage", "Women married before 18", "Women", -1, "nfhs5_child_marriage"],
  [19, "teen", "Teenage mothers or pregnant", "Women", -1, "nfhs5_teen_pregnancy"],
  [12, "school10", "Women with ten years of school", "Women", 1, "nfhs5_women_10yr_school"],
  [14, "internet", "Women who have used the internet", "Women", 1],
  [92, "account", "Women with their own bank account", "Women", 1],
  [95, "violence", "Married women who faced spousal violence", "Women", -1],
];

function indicators(): Indicator[] {
  const out: Indicator[] = [];
  const n6 = read<Nfhs6States>("nfhs6/states.json");
  for (const [n, id, name, domain, dir, district] of n6 ? NFHS : []) {
    const spec = n6!.indicators.find((i) => i.n === n)!;
    out.push({ id, name, domain, dir, district, unit: spec.unit === "%" ? "%" : "children", asOf: "2023–24", prevAsOf: "2019–21", source: "nfhs6",
      note: `${spec.label}. Survey estimate from a provisional fact sheet, with sampling error; small territories move most.`,
      // No change is worked out where either round's figure rests on a small sample.
      values: collect(Object.entries(n6!.geos).map(([g, rows]) => [slugOf(g), cellOf(rows, n, "total"), markOf(rows, n, "total") || markOf(rows, n, "prev") ? null : cellOf(rows, n, "prev")])),
      india: cellOf(n6!.geos.India, n, "total"), missing: "Not in the NFHS-6 fact sheets. Manipur was not surveyed." });
  }
  const y = read<Nfhs6States>("youth/states.json");
  const youth = (n: number, id: string, name: string, dir: 1 | -1 | 0) => {
    const spec = y?.indicators.find((i) => i.n === n);
    if (y && spec) out.push({ id, name, domain: "Learning and work", dir, unit: "%", asOf: spec.now ?? "", prevAsOf: spec.prev, source: "youth", note: [spec.cite, spec.note].filter(Boolean).join(". "),
      values: collect(Object.entries(y.geos).map(([g, rows]) => [slugOf(g), cellOf(rows, n, "total"), cellOf(rows, n, "prev")])), india: cellOf(y.geos.India, n, "total"), missing: "Not printed for this state in the report." });
  };
  youth(9, "ger", "Higher-education enrolment, age 18–23", 1);
  youth(20, "youthjobs", "Youth unemployment, age 15–29", -1);
  youth(17, "youthlfpr", "Youth in the labour force, age 15–29", 0);

  const stats = read<{ states: Array<{ state: string; population: number | null }> }>("geo/state-stats.json")?.states ?? [];
  const population = collect(stats.map((s) => [slugOf(s.state), s.population]));
  out.push({ id: "population", name: "Population", domain: "People", dir: 0, unit: "people", asOf: "2024, projected", source: "population", values: population, note: "A projection. India has not completed a census since 2011.", missing: "No figure parsed for this territory." });
  const lit = read<{ literacyByState: Array<{ state: string; byCensus: Record<string, number> }> }>("pillars/pillars.json")?.literacyByState ?? [];
  out.push({ id: "literacy", name: "Literacy rate", domain: "Learning and work", dir: 1, unit: "%", asOf: "2011 census", prevAsOf: "2001 census", source: "literacy", district: "census2011_literacy_rate",
    values: collect(lit.map((r) => [slugOf(r.state), r.byCensus["2011"], r.byCensus["2001"]])), note: "Fifteen years old: the last census. No later count exists.", missing: "The row for this state was rejected or predates it." });

  /* District counts added up. A state is given only when every one of its districts has a measured value. */
  const sv = read<SpatialValues>("spatial-india/values.json");
  const totals = (id: string): Record<string, number> => {
    const sum: Record<string, number> = {}, bad = new Set<string>();
    for (const r of districtRows()) {
      const s = slugOf(String(r.state ?? "")), k = idOf(r);
      if (!s || !k) continue;
      const x = sv?.values[k]?.[id];
      if (!x || x[0] === null || x[1]) bad.add(s); else sum[s] = (sum[s] ?? 0) + x[0];
    }
    for (const s of bad) delete sum[s];
    return sum;
  };
  const over = (a: Record<string, number>, b: Record<string, number>, k: number): Values => collect(Object.entries(a).map(([s, v]) => [s, b[s] ? (v / b[s]!) * k : null]));
  const plain = (a: Record<string, number>): Values => collect(Object.entries(a).map(([s, v]) => [s, Math.round(v)]));
  const popOnly = Object.fromEntries(Object.entries(population).map(([s, v]) => [s, v[0]]));
  const gap = "At least one district here has no measured value, so no state total is given.";
  const pupils = totals("udise_enrolment"), teachers = totals("udise_teachers");
  out.push({ id: "ptr", name: "Pupils per teacher", domain: "Learning and work", dir: -1, unit: "pupils", asOf: "2024–25", source: "udise", district: "udise_pupil_teacher_ratio", derived: "School enrolment ÷ teachers, each added up from districts.", values: over(pupils, teachers, 1), missing: gap });
  out.push({ id: "nh", name: "National highway length", domain: "Infrastructure", dir: 0, unit: "km", asOf: "2024", source: "nh", district: "morth_nh_km", derived: "District lengths added up.", note: "Measured from the mapped highway layer, so it differs from the ministry's certified length.", values: plain(totals("morth_nh_km")), missing: gap });
  out.push({ id: "nh4", name: "Highways with four lanes or more", domain: "Infrastructure", dir: 1, unit: "%", asOf: "2024", source: "nh", district: "morth_nh_4lane_share", derived: "Four-lane-or-wider km ÷ km with a recorded lane count.", values: over(totals("morth_nh_4lane_km"), totals("morth_nh_known_lane_km"), 100), missing: "No highway with a recorded lane count, or a district without a value." });
  out.push({ id: "rail", name: "Railway line length", domain: "Infrastructure", dir: 0, unit: "km", asOf: "2024", source: "rail", district: "ir_rail_km", derived: "District lengths added up.", note: "Measured from the mapped track layer, so it is not the official route length.", values: plain(totals("ir_rail_km")), missing: gap });
  out.push({ id: "electrified", name: "Railway electrified", domain: "Infrastructure", dir: 1, unit: "%", asOf: "2024", source: "rail", district: "ir_rail_electrified_share", derived: "Electrified km ÷ km with a recorded status.", values: over(totals("ir_rail_electrified_km"), totals("ir_rail_known_electric_km"), 100), missing: "No railway with a recorded status here." });
  out.push({ id: "msme", name: "Registered small firms per 1,000 people", domain: "Money", dir: 0, unit: "firms", asOf: "2026", source: "msme", district: "msme_density", derived: "Udyam registrations added up from districts ÷ projected 2024 population × 1,000.", note: "Registration is voluntary, so this measures sign-up as much as enterprise.", values: over(totals("msme_total"), popOnly, 1000), missing: "A district or the population figure is missing." });

  const jd = read<{ asOf: string; rows: Array<{ state: string; totalAccounts: number; croreDeposits: number }> }>("schemes/jan-dhan.json");
  if (jd) {
    // The connector files Ladakh's row under Jammu and Kashmir, whose outline it shares, so rows for one name are added.
    const sum = new Map<string, { n: number; cr: number }>();
    for (const r of jd.rows) { const k = slugOf(r.state); if (!k) continue; const x = sum.get(k) ?? { n: 0, cr: 0 }; sum.set(k, { n: x.n + r.totalAccounts, cr: x.cr + r.croreDeposits }); }
    const joined = "Jammu and Kashmir includes Ladakh.";
    const why = "The ministry's row for this territory could not be placed on the map.";
    out.push({ id: "jdbalance", name: "Average Jan Dhan balance", domain: "Money", dir: 0, unit: "₹", asOf: jd.asOf, source: "jandhan", derived: "Deposits ÷ accounts.", note: joined, values: collect([...sum].map(([k, r]) => [k, (r.cr * 1e7) / r.n])), missing: why });
    out.push({ id: "jdaccounts", name: "Jan Dhan accounts per 100 people", domain: "Money", dir: 0, unit: "accounts", asOf: jd.asOf, source: "jandhan", derived: "Accounts ÷ projected 2024 population × 100.", note: `Dormant accounts are counted, and a person can hold one in another state. ${joined}`, values: collect([...sum].map(([k, r]) => [k, popOnly[k] ? (r.n / popOnly[k]!) * 100 : null])), missing: why });
  }

  const air = read<{ layers: Array<{ id: string; byState: Record<string, unknown[]> }> }>("geo/state-layers.json")?.layers.find((l) => l.id === "airports");
  if (air) {
    const n: Record<string, number> = {};
    for (const [st, xs] of Object.entries(air.byState)) { const s = stateOfPolygon(st); if (s) n[s] = (n[s] ?? 0) + xs.length; }
    out.push({ id: "airports", name: "Airports listed with scheduled service", domain: "Infrastructure", dir: 0, unit: "airports", asOf: day(read<{ builtAt?: string }>("geo/state-layers.json")?.builtAt), source: "airports", derived: "Airports counted inside each state's outline.",
      note: "Jammu and Kashmir's count includes Ladakh's, because the boundary file predates the split.", values: plain(n), missing: "None placed inside this outline; Ladakh's are counted with Jammu and Kashmir." });
  }

  const po = read<{ breakdowns: Array<{ id: string; definition: string; rows: Array<{ label: string; v: number }> }> }>("protests/public-order.json")?.breakdowns.find((b) => b.id === "riots-rate-states-2024");
  if (po) out.push({ id: "riots", name: "Rioting cases per lakh people", domain: "Public order", dir: -1, unit: "per lakh", asOf: "2024", source: "ncrb", note: "Cases the police registered. A state that registers more is not always a state with more riots.", values: collect(po.rows.map((r) => [slugOf(r.label), r.v])), missing: "No rate read for this state from the report's table." });
  const lwe = read<{ rows: Array<{ state: string; year: number; civilians: number; securityForces: number; insurgents: number; notSpecified: number }> }>("security/lwe-states.json");
  if (lwe) {
    // The newest year is still running, so the comparison is between the two before it.
    const last = Math.max(...lwe.rows.map((r) => r.year)) - 1;
    const dead = (y: number, s: string) => { const r = lwe.rows.find((x) => x.year === y && x.state === s); return r ? r.civilians + r.securityForces + r.insurgents + r.notSpecified : null; };
    out.push({ id: "lwe", name: "Left-wing-extremism deaths", domain: "Public order", dir: -1, unit: "deaths", asOf: String(last), prevAsOf: String(last - 1), source: "satp", note: "Civilians, security forces and insurgents together, from press reports. One of several armed conflicts; the others are not in this measure.",
      values: collect([...new Set(lwe.rows.map((r) => r.state))].map((s) => [slugOf(s), dead(last, s), dead(last - 1, s)])), missing: "SATP keeps no left-wing-extremism sheet for this state. That is not a zero." });
  }

  const ge = read<{ years: Array<{ year: number; rows: Array<{ state: string; turnoutPct: number; seats: number }> }> }>("elections/statewise.json");
  const at = (y: number) => ge?.years.find((x) => x.year === y)?.rows ?? [];
  if (ge) {
    const before = Object.fromEntries(at(2019).map((r) => [slugOf(r.state) ?? "", r.turnoutPct]));
    out.push({ id: "turnout", name: "Lok Sabha turnout", domain: "Elections", dir: 0, unit: "%", asOf: "2024", prevAsOf: "2019", source: "ge", note: "Jammu and Kashmir has no change shown: its 2019 figure included Ladakh.",
      // Jammu and Kashmir's 2019 electorate included Ladakh, so the two years are not one place.
      values: collect(at(2024).map((r) => { const s = slugOf(r.state); return [s, r.turnoutPct, s && s !== "jammu-and-kashmir" ? before[s] ?? null : null]; })), missing: "No separate row for this territory." });
    out.push({ id: "seats", name: "Lok Sabha seats", domain: "Elections", dir: 0, unit: "seats", asOf: "2024", source: "ge", values: collect(at(2024).map((r) => [slugOf(r.state), r.seats])), missing: "No separate row for this territory." });
  }
  return out;
}
const stateOfPolygon = (polygon: string) => ATLAS_STATES.find((s) => s.topo.includes(polygon) && s.slug !== "ladakh")?.slug ?? null;

/* ── Linked entities ── */

function entities(): Entity[] {
  const out: Entity[] = [];
  const g = read<GovernsFile>("elections/governs.json");
  const add = (e: Omit<Entity, "states">, slug: string) => { const x = out.find((o) => o.id === e.id); if (x) x.states.push(slug); else out.push({ ...e, states: [slug] }); };
  for (const r of g?.states ?? []) {
    const s = slugOf(r.state);
    if (!s) continue;
    add({ id: `person:${s}`, kind: "person", name: r.chiefMinister, detail: `Chief minister${r.election ? `, after the ${r.election} election` : ""}`, source: "governs" }, s);
    add({ id: `party:${r.party}`, kind: "party", name: r.party, detail: "The chief minister's party", source: "governs" }, s);
    if (r.alliance === "NDA" || r.alliance === "INDIA") add({ id: `alliance:${r.alliance}`, kind: "alliance", name: r.alliance, detail: "National alliance of the chief minister's party", source: "governs" }, s);
  }
  const cor = read<{ corridors: Array<{ id: string; name: string; status: string; path?: Array<[number, number, string]> }> }>("corridors/corridors.json");
  for (const c of cor?.corridors ?? []) for (const s of new Set((c.path ?? []).map(([lon, lat], i) => (i === 0 ? stateNear(lon, lat) : stateAt(lon, lat)))))
    if (s) add({ id: `corridor:${c.id}`, kind: "corridor", name: c.name, detail: `Has a mapped node here · ${c.status.replace(/-/g, " ")}`, source: "corridors", url: "/corridors" }, s);
  const geoCor = read<{ cities: Record<string, [number, number]>; expressways: Array<{ id: string; name: string; path: string[]; status: string; openedYear: number }>; defenceCorridorNodes: Array<{ corridor: string; name: string }> }>("geo/corridors.json");
  for (const n of geoCor?.defenceCorridorNodes ?? []) {
    const s = slugOf(n.corridor), id = `corridor:defence-${s}`;
    if (!s || out.some((o) => o.id === id)) continue;
    const nodes = geoCor!.defenceCorridorNodes.filter((x) => x.corridor === n.corridor).map((x) => x.name);
    add({ id, kind: "corridor", name: `${n.corridor} defence corridor`, detail: `Nodes: ${nodes.join(", ")}`, source: "expressways", url: "/defence-tracker" }, s);
  }
  for (const e of (geoCor?.expressways ?? []).filter((x) => !out.some((o) => o.name === x.name))) for (const s of new Set(e.path.map((c) => geoCor!.cities[c]).map((p) => (p ? stateAt(p[0], p[1]) : null))))
    if (s) add({ id: `expressway:${e.id}`, kind: "expressway", name: e.name, detail: e.status === "operational" ? `Opened ${e.openedYear}` : `In progress; first stretch ${e.openedYear}`, source: "expressways", url: "/map" }, s);
  const po = read<{ sources: Record<string, { url: string }>; episodes: Array<{ id: string; name: string; state: string; start: string; deaths?: { v: number; src: string } }> }>("protests/public-order.json");
  for (const e of po?.episodes ?? []) {
    const s = slugOf(e.state);
    if (s) add({ id: `episode:${e.id}`, kind: "episode", name: e.name, detail: `${e.start.slice(0, 4)}${e.deaths ? ` · ${e.deaths.v} deaths reported` : ""}`, source: "episodes", url: (e.deaths && po!.sources[e.deaths.src]?.url) || "/protests" }, s);
  }
  return out;
}

/* ── Reported events ── */

/** The date a link carries in its own path, where it has one. */
export function urlDate(url: string): string | null {
  const m = /[\/-](20\d\d)[\/-](\d\d)[\/-](\d\d)(?!\d)/.exec(url);
  const d = m ? `${m[1]}-${m[2]}-${m[3]}` : "";
  return d && !Number.isNaN(Date.parse(d)) ? d : null;
}
const clean = (t: string) => { const s = t.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(); return s.length > 150 ? `${s.slice(0, 147).trimEnd()}…` : s; };

function events(): { shown: ConsoleEvent[]; withheld: number } {
  const all = read<Array<{ id: string; title: string; category: string; date: string; placeName: string; state: string; coords: [number, number] | null; outlet: string; url: string; status: string }>>("events.json") ?? [];
  let withheld = 0;
  const shown = all.flatMap((e): ConsoleEvent[] => {
    const slug = slugOf(e.state), printed = urlDate(e.url);
    // A link dated months from the stored date was picked up late: its place on a timeline would be wrong.
    if (printed && Math.abs(Date.parse(e.date) - Date.parse(printed)) > 7 * 864e5) { withheld++; return []; }
    const p = e.coords ? geography().proj(e.coords) : null;
    if (!slug || !p || !/^https?:\/\//.test(e.url)) return [];
    return [{ id: e.id, title: clean(e.title), category: e.category, date: e.date, place: e.placeName, outlet: e.outlet, url: e.url, status: e.status, slug, x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10 }];
  });
  return { shown: shown.sort((a, b) => b.date.localeCompare(a.date)), withheld };
}

/* ── The whole console ── */

let built: ConsoleData | null = null;
export function loadConsole(): ConsoleData {
  if (built) return built;
  const { proj, features, borders } = geography();
  const path = geoPath(proj).digits(1);
  const ents = entities(), inds = indicators(), ev = events();
  const gov = read<GovernsFile>("elections/governs.json");
  const none = new Set((gov?.noLegislature ?? []).map(slugOf));
  const pop = inds.find((i) => i.id === "population")!.values;
  const states = ATLAS_STATES.map((s): ConsoleState => {
    const own = polygonsOf(s);
    // Ladakh has no outline of its own in the state file; its two districts, drawn together, are its shape.
    const parts: GeoGeometry[] = s.slug === "ladakh" ? districtsIn("ladakh", 0.02).map((d) => d.g) : own.map((f) => f.geometry);
    const shape: GeoGeometry = { type: "GeometryCollection", geometries: parts };
    // Jammu and Kashmir is framed by its own districts, not by the older outline that still holds Ladakh.
    const frame: GeoGeometry = s.slug === "jammu-and-kashmir" ? { type: "GeometryCollection", geometries: districtsIn(s.slug, 0.02).map((d) => d.g) } : shape;
    const [[x0, y0], [x1, y1]] = path.bounds(frame), c = path.centroid(frame);
    const near = new Set<string>();
    if (s.slug !== "ladakh") for (const f of own) for (const j of borders[features.indexOf(f)] ?? []) { const n = features[j]!.properties.name; const k = n ? stateOfPolygon(n) : null; if (k && k !== s.slug) near.add(k); }
    return {
      slug: s.slug, name: s.name, ut: UNION_TERRITORIES.has(s.name), d: path(shape) ?? "", cx: Math.round(c[0]), cy: Math.round(c[1]),
      box: [Math.round(x0), Math.round(y0), Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.round(y1 - y0))],
      neighbours: [...near].sort(), entities: ents.filter((e) => e.states.includes(s.slug)).map((e) => e.id), population: pop[s.slug]?.[0] ?? null, noLegislature: none.has(s.slug),
      ...(s.slug === "ladakh" ? { note: "The state boundary file predates the 2019 split, so Ladakh is drawn from its district outlines and its borders are not listed." } : s.slug === "jammu-and-kashmir" ? { note: "The state boundary file predates the 2019 split, so its borders here are the former state's.", own: path(frame) ?? "" } : {}),
    };
  });
  const src = sources();
  built = { width: W, height: H, states, indicators: inds, entities: ents, events: ev.shown, eventsWithheld: ev.withheld, sources: src, builtFrom: Object.values(src).map((s) => s.accessed).filter(Boolean).sort().at(-1) ?? "" };
  return built;
}

/** One state's districts, in the console's own projection, with the measured values only. */
export function districtPayload(slug: string): DistrictPayload | null {
  if (!atlasStateBySlug(slug)) return null;
  const sv = read<SpatialValues>("spatial-india/values.json");
  const wanted = [...new Set(loadConsole().indicators.map((i) => i.district).filter((x): x is string => !!x))];
  const measures: DistrictMeasure[] = wanted.flatMap((id) => { const i = sv?.indicators.find((x) => x.id === id); return i ? [{ id, name: i.name, unit: i.unit ?? "", vintage: i.vintage ?? "" }] : []; });
  const box = loadConsole().states.find((s) => s.slug === slug)!.box;
  // Small places are drawn many times larger once opened, so they keep more of their outline.
  const path = geoPath(geography().proj).digits(2);
  const districts = districtsIn(slug, Math.max(box[2], box[3]) < 40 ? 0.001 : 0.008).map((d) => ({
    id: d.id, name: d.name, d: path(d.g) ?? "",
    v: Object.fromEntries(measures.map((m) => { const x = sv?.values[d.id]?.[m.id]; return [m.id, x && !x[1] ? x[0] : null]; })),
  }));
  return { slug, districts, measures };
}
