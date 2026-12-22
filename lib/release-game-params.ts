/**
 * The record, turned into Release Window's market. Node only: it reads the
 * same file /entertainment draws from, so when a figure there is revised the
 * game moves with it.
 */
import { loadMarvelIndia, type Film } from "./entertainment";
import type { GameParams, Kind, Lang } from "./release-game";

/** Which real films set each kind of card's range. */
export const KIND_FILMS: Record<Kind, string[]> = {
  teamup: ["infinity-war", "endgame", "doomsday"],
  favourite: ["nwh", "bnd"],
  crossover: ["deadpool-wolverine"],
  newhero: ["the-marvels"],
};

export function gameParams(): GameParams {
  const m = loadMarvelIndia();
  const film = (id: string) => m.films.find((f) => f.id === id)!;
  const kind = (ids: string[]) => {
    const fs: Film[] = ids.map(film);
    return {
      range: [Math.min(...fs.map((f) => f.net[0])), Math.max(...fs.map((f) => f.net[1]))] as [number, number],
      films: fs.map((f) => `${f.title} (${f.year})`),
      running: fs.filter((f) => f.status === "running").map((f) => `${f.title}: first ${f.days} days`),
      sources: [...new Set(fs.flatMap((f) => f.sources))],
    };
  };
  const opening = m.languages[0]!;
  const total = Object.values(opening.parts).reduce((a, v) => a + v, 0);
  const langShare = Object.fromEntries(Object.entries(opening.parts).map(([k, v]) => [k, (100 * v) / total])) as Record<Lang, number>;
  const tss = m.licensees.companies.find((c) => c.name === "The Souled Store")!;
  const margins = tss.points.filter((x) => x.profit !== undefined).map((x) => (100 * x.profit!) / x.revenue);
  const shasn = m.tabletop.find((t) => t.name === "SHASN")!;
  const top = Number(/over ₹([\d.]+) crore/.exec(shasn.claim)?.[1]);
  const conv = m.comics.conventions;
  return {
    kinds: { teamup: kind(KIND_FILMS.teamup), favourite: kind(KIND_FILMS.favourite), crossover: kind(KIND_FILMS.crossover), newhero: kind(KIND_FILMS.newhero) },
    langShare,
    langBasis: { film: opening.film, sources: opening.sources },
    share: { week1: m.distributorShare.week1, floor: m.distributorShare.low, sources: m.distributorShare.sources },
    apparelMargin: { range: [Math.min(...margins), Math.max(...margins)], company: tss.name, sources: tss.sources },
    crowdfund: { top, game: shasn.name, sources: shasn.sources },
    cities: { start: conv[0]!.cities, max: conv.at(-1)!.cities, sources: [...new Set(conv.flatMap((c) => c.sources))] },
    partners: { categories: m.partners.categories, count: m.partners.count, sources: m.partners.sources },
  };
}
