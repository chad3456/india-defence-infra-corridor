/**
 * Marvel in India, and the pop culture around it: the record behind
 * /entertainment. Node only.
 *
 * Everything here is read from data/entertainment/marvel-india.json, where
 * each figure carries its sources. The few numbers computed below — shares,
 * ratios, a distributor's cut — are derived, and the page says so beside each
 * one. Where trackers disagree a figure is a [low, high] range and is drawn as
 * one; nothing is averaged into false precision.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface Film {
  id: string; title: string; year: number; distributor: "Disney" | "Sony"; status: "lifetime" | "running";
  net: [number, number]; asOf: string; days?: number; opening?: number; note?: string; sources: string[];
}
export interface Partner { name: string; category: string; date?: string; what: string; caveat?: string; sources: string[] }
export interface Licensee { name: string; points: Array<{ fy: string; revenue: number; profit?: number }>; sources: string[]; licenceSources?: string[] }
export interface Estimate { market: string; firm: string; year: number; usdM: number; url: string }

export interface MarvelIndia {
  accessed: string; note: string;
  films: Film[];
  weak: { title: string; year: number; firstDays: number; net: number; note: string; sources: string[] };
  footfall: { film: string; claim: string; single: boolean; sources: string[] };
  hollywood: { title: string; basis: string; points: Array<{ year: number; total: number; hollywood: number; share: number; approx?: boolean }>; note: string; sources: string[] };
  languages: Array<{ film: string; basis: string; parts: Record<string, number>; sources: string[] }>;
  distributorShare: { low: number; high: number; week1: number; note: string; sources: string[] };
  partners: { film: string; count: number; countNote: string; categories: string[]; sources: string[]; named: Partner[] };
  licensees: { title: string; note: string; companies: Licensee[] };
  streaming: { claim: string; sources: string[] };
  moments: Array<{ date: string; text: string; sources: string[] }>;
  comics: {
    conventions: Array<{ season: string; footfall: number; cities: number; approx?: boolean; sources: string[] }>;
    cityEditions: Array<{ city: string; year: number; footfall: number; days: number; sources: string[] }>;
    conventionNote: string;
    publishers: Array<{ name: string; claim: string; kind: string; sources: string[] }>;
  };
  estimates: { note: string; rows: Estimate[] };
  tabletop: Array<{ name: string; year: number; kind: string; claim: string; sources: string[] }>;
}

export const mid = (r: [number, number]) => (r[0] + r[1]) / 2;

export function loadMarvelIndia() {
  const d = JSON.parse(readFileSync(join(process.cwd(), "data", "entertainment", "marvel-india.json"), "utf8")) as MarvelIndia;
  const films = [...d.films].sort((a, b) => b.net[1] - a.net[1]);
  const byId = (id: string) => d.films.find((f) => f.id === id)!;
  const doomsday = byId("doomsday"), endgame = byId("endgame"), marvels = byId("the-marvels");

  // ── Derived, and labelled so on the page. ──
  const derived = {
    /** Doomsday's opening day against Endgame's. */
    openingRatio: doomsday.opening! / endgame.opening!,
    /** Biggest MCU film in India against the smallest here. */
    topToFloor: films[0]!.net[0] / marvels.net[1],
    /** What a distributor's 30–55% share of Doomsday's net so far would come to, before the studio's own costs. */
    doomsdayShare: [doomsday.net[0] * d.distributorShare.low / 100, doomsday.net[1] * d.distributorShare.high / 100] as [number, number],
    /** Share of each language in a film's takings. */
    languageShares: d.languages.map((l) => {
      const total = Object.values(l.parts).reduce((a, v) => a + v, 0);
      return { film: l.film, total, shares: Object.fromEntries(Object.entries(l.parts).map(([k, v]) => [k, (100 * v) / total])) as Record<string, number> };
    }),
    /** Comic Con India's season footfall, first season here to latest. */
    conventionGrowth: d.comics.conventions.at(-1)!.footfall / d.comics.conventions[0]!.footfall,
    /** The spread between the highest and lowest estimate for each market. */
    estimateSpread: [...new Set(d.estimates.rows.map((r) => r.market))].map((market) => {
      const rows = d.estimates.rows.filter((r) => r.market === market);
      const vals = rows.map((r) => r.usdM);
      return { market, rows, low: Math.min(...vals), high: Math.max(...vals), ratio: Math.max(...vals) / Math.min(...vals) };
    }),
    /** Disney's films and Sony's, counted apart: Sony's India takings are not Disney's. */
    disneyNet: d.films.filter((f) => f.distributor === "Disney").reduce((a, f) => a + mid(f.net), 0),
    sonyNet: d.films.filter((f) => f.distributor === "Sony").reduce((a, f) => a + mid(f.net), 0),
  };
  return { ...d, films, derived, doomsday, endgame };
}

export { ENT_LIVE_TOPICS } from "./entertainment-topics";
