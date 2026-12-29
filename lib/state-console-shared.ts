/**
 * Types, arithmetic and rules for the state console (/state-console). No node
 * imports: the loader, the client component and the test all read this file.
 *
 * Two decisions shape it:
 *
 * There is no composite score. Weights would be this site's opinion, so a
 * state is described by its place on each published measure and never by one
 * number.
 *
 * A flag is a rule over published figures, not a judgement. Each rule is
 * written out in FLAG_RULES, the page prints them, and good movements are
 * flagged by the same mechanism as bad ones.
 */

export type Domain = "People" | "Health" | "Women" | "Learning and work" | "Money" | "Infrastructure" | "Public order" | "Elections";
export const DOMAINS: Domain[] = ["People", "Health", "Women", "Learning and work", "Money", "Infrastructure", "Public order", "Elections"];

export interface Source { id: string; publisher: string; title: string; url: string; accessed: string; asOf: string }

export interface Indicator {
  id: string; name: string; domain: Domain; unit: string;
  /** 1: higher is better. -1: lower is better. 0: neither, so it is ranked by size and never flagged. */
  dir: 1 | -1 | 0;
  asOf: string; prevAsOf?: string; source: string;
  /** Set when this site did the arithmetic: how. */
  derived?: string;
  note?: string;
  /** By state slug: [now, before]. A state that is missing is absent, never zero. */
  values: Record<string, [number, number | null]>;
  india?: number | null;
  missing: string;
  /** The district measure drawn when the map is opened to one state. */
  district?: string;
}

export interface Entity { id: string; kind: "person" | "party" | "alliance" | "corridor" | "expressway" | "episode"; name: string; detail: string; source: string; url?: string; states: string[] }
export interface ConsoleEvent { id: string; title: string; category: string; date: string; place: string; outlet: string; url: string; status: string; slug: string; x: number; y: number }

export interface ConsoleState {
  slug: string; name: string; ut: boolean; d: string; cx: number; cy: number;
  /** x, y, width, height of the drawn shape. */
  box: [number, number, number, number];
  neighbours: string[]; entities: string[]; population: number | null;
  noLegislature: boolean; note?: string;
  /** Jammu and Kashmir only: its districts, because its state polygon still contains Ladakh. */
  own?: string;
}

export interface ConsoleData {
  width: number; height: number; builtFrom: string;
  states: ConsoleState[]; indicators: Indicator[]; entities: Entity[]; events: ConsoleEvent[];
  sources: Record<string, Source>;
  /** Stored events left out because the link's own date disagrees with the stored one. */
  eventsWithheld: number;
}

export interface DistrictMeasure { id: string; name: string; unit: string; vintage: string }
export interface DistrictPayload { slug: string; districts: Array<{ id: string; name: string; d: string; v: Record<string, number | null> }>; measures: DistrictMeasure[] }

/* ── Arithmetic ── */

/** Place among the states measured: best first where a direction exists, largest first where it does not. Ties share a place. */
export function rankOf(ind: Indicator, slug: string): { rank: number; of: number } | null {
  const own = ind.values[slug]?.[0];
  if (own === undefined) return null;
  const all = Object.values(ind.values).map((v) => v[0]);
  const ahead = all.filter((v) => (ind.dir === -1 ? v < own : v > own)).length;
  return { rank: ahead + 1, of: all.length };
}

export function changeOf(ind: Indicator, slug: string): number | null {
  const v = ind.values[slug];
  return !v || v[1] === null ? null : Math.round((v[0] - v[1]) * 100) / 100;
}

/** Is this change in the direction the measure calls better? Null where there is no change or no direction. */
export function improved(ind: Indicator, change: number | null): boolean | null {
  return change === null || change === 0 || ind.dir === 0 ? null : change > 0 === (ind.dir === 1);
}

/**
 * Lower edges of up to five equal-count bands. Colour shows size, not a
 * verdict. Where several places are at zero, zero gets a band to itself, so
 * "none" is never painted the same as "a few".
 */
export function bands(values: number[]): number[] {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return [];
  const above = s.filter((v) => v > 0);
  if (s[0] === 0 && above.length && s.length - above.length >= 2) return [...new Set([0, ...[0, 0.25, 0.5, 0.75].map((p) => above[Math.min(above.length - 1, Math.floor(p * above.length))]!)])];
  return [...new Set([0, 0.2, 0.4, 0.6, 0.8].map((p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]!))];
}
export function bandOf(v: number, edges: number[]): number {
  let k = 0;
  edges.forEach((e, i) => { if (v >= e) k = i; });
  return k;
}

/** Does the first band hold zero alone? */
export const zeroBand = (edges: number[], values: number[]): boolean => edges[0] === 0 && edges.length > 1 && !values.some((v) => v > 0 && v < edges[1]!);

export function fmt(v: number, unit: string): string {
  if (unit === "₹") return `₹${Math.round(v).toLocaleString("en-IN")}`;
  if (unit === "people") return v >= 1e7 ? `${(v / 1e7).toFixed(1)} crore` : v >= 1e5 ? `${(v / 1e5).toFixed(1)} lakh` : v.toLocaleString("en-IN");
  if (unit === "%") return `${v.toFixed(1)}%`;
  const whole = Number.isInteger(v) || Math.abs(v) >= 100;
  return whole ? Math.round(v).toLocaleString("en-IN") : v.toFixed(1);
}
/** The unit as words after a number, where the number does not already carry it. */
export const unitAfter = (unit: string): string => (unit === "%" || unit === "₹" || unit === "people" ? "" : unit);
export const signed = (v: number, unit: string): string => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(Number.isInteger(v) && unit !== "%" ? 0 : 1)}${unit === "%" ? " pts" : ""}`;

/* ── Flags ── */

export const WORSE_BY = 5, BETTER_BY = 10, TURNOUT_FALL = 3, DEATHS_MORE = 5;
export type FlagKind = "worse" | "better" | "deaths" | "turnout";
export const FLAG_RULES: Record<FlagKind, { label: string; rule: string }> = {
  worse: { label: "Moved the wrong way", rule: `A percentage from the health survey moved ${WORSE_BY} points or more in the direction the measure calls worse, NFHS-5 to NFHS-6.` },
  better: { label: "Moved the right way", rule: `The same measures moved ${BETTER_BY} points or more in the better direction. The bar is higher because most measures improved.` },
  deaths: { label: "More conflict deaths", rule: `Left-wing-extremism deaths in the last full year were at least ${DEATHS_MORE} more than the year before.` },
  turnout: { label: "Turnout fell", rule: `Lok Sabha turnout fell ${TURNOUT_FALL} points or more between 2019 and 2024.` },
};
export interface Flag { kind: FlagKind; slug: string; indicator: string; change: number }

export function flagsOf(data: Pick<ConsoleData, "states" | "indicators">): Flag[] {
  const out: Flag[] = [];
  for (const ind of data.indicators) for (const st of data.states) {
    const c = changeOf(ind, st.slug);
    if (c === null) continue;
    if (ind.source === "nfhs6" && ind.unit === "%" && ind.dir !== 0) {
      const toward = c * ind.dir;
      if (toward <= -WORSE_BY) out.push({ kind: "worse", slug: st.slug, indicator: ind.id, change: c });
      else if (toward >= BETTER_BY) out.push({ kind: "better", slug: st.slug, indicator: ind.id, change: c });
    } else if (ind.id === "lwe" && c >= DEATHS_MORE) out.push({ kind: "deaths", slug: st.slug, indicator: ind.id, change: c });
    else if (ind.id === "turnout" && c <= -TURNOUT_FALL) out.push({ kind: "turnout", slug: st.slug, indicator: ind.id, change: c });
  }
  const order: FlagKind[] = ["deaths", "worse", "turnout", "better"];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || Math.abs(b.change) - Math.abs(a.change));
}

/** Measures on which a state is among the first or last three, where at least 25 are measured and a direction exists. */
export function standouts(data: Pick<ConsoleData, "indicators">, slug: string): { first: Indicator[]; last: Indicator[] } {
  const first: Indicator[] = [], last: Indicator[] = [];
  for (const ind of data.indicators) {
    if (ind.dir === 0) continue;
    const r = rankOf(ind, slug);
    if (!r || r.of < 25) continue;
    const own = ind.values[slug]![0];
    const behind = Object.values(ind.values).filter((v) => (ind.dir === -1 ? v[0] > own : v[0] < own)).length;
    if (r.rank <= 3) first.push(ind); else if (behind < 3) last.push(ind);
  }
  return { first, last };
}

/* ── Query ── */

export interface Condition { indicator: string; op: "gte" | "lte"; value: number }
/** States that meet every condition. A state with no figure for a condition is unknown, so it is not a match and is counted apart. */
export function query(data: Pick<ConsoleData, "states" | "indicators">, conds: Condition[]): { match: Set<string>; unknown: Set<string> } {
  const match = new Set<string>(), unknown = new Set<string>();
  const by = new Map(data.indicators.map((i) => [i.id, i]));
  for (const s of data.states) {
    let ok = true, unk = false;
    for (const c of conds) {
      const v = by.get(c.indicator)?.values[s.slug]?.[0];
      if (v === undefined) { unk = true; continue; }
      if (c.op === "gte" ? v < c.value : v > c.value) ok = false;
    }
    if (ok && !unk) match.add(s.slug); else if (ok) unknown.add(s.slug);
  }
  return { match, unknown };
}
