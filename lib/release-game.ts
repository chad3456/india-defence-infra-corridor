/**
 * Release Window: a solo strategy game about bringing superhero films to
 * Indian screens. The engine only: pure, deterministic, runs in the browser
 * and in tests alike.
 *
 * The films are invented: no studio's characters, titles or art. What is not
 * invented is the shape of the market, which comes from the record behind
 * /entertainment (data/entertainment/marvel-india.json) through GameParams:
 *
 *   - what each kind of film earns:   the India net of the real films of that kind
 *   - what a dub is worth:            Avengers: Doomsday's opening day, by language
 *   - what the distributor keeps:     52.5% of week one, falling to 30% by week four
 *   - what an apparel drop clears:    a licensed retailer's filed profit margins
 *   - what a crowdfunded game raises: India's most-crowdfunded board game
 *   - how far conventions can grow:   Comic Con India's 4 cities to 11
 *
 * Everything else — costs, the goodwill track, the calendar cards — is a game
 * rule, and RULES below says so for each one. A game's results are play, not
 * record: the page never presents a number from a game as a finding.
 *
 * All randomness is drawn up front from the seed (deal()), so a decision never
 * changes what comes later: a replay of the same seed with the same decisions
 * is the same game, and the playbook faces exactly the deck you did.
 */

export type Kind = "teamup" | "favourite" | "crossover" | "newhero";
export type Lang = "English" | "Hindi" | "Tamil" | "Telugu";
export type Plan = "wide" | "long";
export const KINDS: Kind[] = ["teamup", "favourite", "crossover", "newhero"];
export const LANGS: Lang[] = ["English", "Hindi", "Tamil", "Telugu"];

/** The market, as the record has it. Built on the server by gameParams(); plain JSON. */
export interface GameParams {
  kinds: Record<Kind, { range: [number, number]; films: string[]; running: string[]; sources: string[] }>;
  /** Each language's share of takings, %: derived from one film's opening day. */
  langShare: Record<Lang, number>;
  langBasis: { film: string; sources: string[] };
  /** The distributor's share of net in week one and the floor it falls to, %. */
  share: { week1: number; floor: number; sources: string[] };
  /** A licensed retailer's profit as a share of its revenue, %, lowest and highest year filed. */
  apparelMargin: { range: [number, number]; company: string; sources: string[] };
  /** India's most-crowdfunded board game, as its makers put the total, ₹ crore. */
  crowdfund: { top: number; game: string; sources: string[] };
  /** Comic Con India's cities, first season on record and latest. */
  cities: { start: number; max: number; sources: string[] };
  /** Brand categories announced for the biggest release. */
  partners: { categories: string[]; count: number; sources: string[] };
}

// ── Game rules: invented, and labelled so wherever they are shown. ──
export const SLOTS = 8;
export const START_CASH = 100;
export const START_GOODWILL = 2;
export const MAX_GOODWILL = 10;
export const DEALS = 3;
export const MARKETING: Record<Kind, number> = { teamup: 70, favourite: 55, crossover: 25, newhero: 6 };
export const NEEDS: Record<Kind, number> = { teamup: 6, favourite: 4, crossover: 0, newhero: 0 };
export const GOODWILL_DELTA: Record<Kind, number> = { teamup: -4, favourite: -2, crossover: 1, newhero: 2 };
export const TIE_CAP: Record<Kind, number> = { teamup: 3, favourite: 3, crossover: 2, newhero: 1 };
export const DUB_COST: Record<Lang, number> = { English: 0, Hindi: 4, Tamil: 1.5, Telugu: 1.5 };
export const TIE_FEE = 1.5, TIE_HYPE = 0.03, CITY_COST = 2, FUND_COST = 1, FUND_NEEDS = 4, FUND_DEALS = 2;
export const APPAREL_REVENUE = 0.2, FATIGUE = 0.85, FLOP = 0.6, LEGS: [number, number] = [1, 1.3];
/** How a release's takings spread over four weeks. */
export const CURVE: Record<Plan, [number, number, number, number]> = { wide: [0.62, 0.22, 0.11, 0.05], long: [0.38, 0.26, 0.2, 0.16] };
/** Goodwill's effect on takings: 0.7 at none, 1.0 at six, 1.2 at ten. */
export const gwFactor = (gw: number) => Math.min(1.2, Math.max(0.7, 0.7 + 0.05 * gw));
/** The distributor's share in each of four weeks: the record's week one and floor, a straight line between. */
export const shareByWeek = (p: GameParams): [number, number, number, number] => {
  const step = (p.share.week1 - p.share.floor) / 3;
  return [p.share.week1, p.share.week1 - step, p.share.week1 - 2 * step, p.share.floor];
};

export const KIND_NAME: Record<Kind, string> = { teamup: "Team-up finale", favourite: "Fan-favourite hero", crossover: "R-rated crossover", newhero: "New hero" };
const TITLES: Record<Kind, string[]> = {
  teamup: ["The Ninefold: Reckoning", "Alliance Zero", "Last Light of the Nine", "The Convergence", "Concord of Heroes", "The Long Night War"],
  favourite: ["Ember Knight 3", "Glasswing Returns", "Tidewarden II", "Night Archer: Second Flight", "The Kite of Bombay", "Copperjack Forever"],
  crossover: ["Rogue & Rascal", "Two Very Bad Mercenaries", "The Wrong Multiverse", "Heist of the Unhinged"],
  newhero: ["Quantum Courier", "Lumen", "The Saffron Sentinel", "Monsoon Witch", "Starling", "Echo Theory", "Velvet Comet", "Hollow Moon"],
};
const WEIGHTS: Array<[Kind, number]> = [["newhero", 0.35], ["crossover", 0.2], ["favourite", 0.25], ["teamup", 0.2]];

export interface CalendarCard { id: string; name: string; text: string; mult: [number, number, number, number]; goodwill?: number }
export const CALENDAR: CalendarCard[] = [
  { id: "quiet", name: "A quiet Friday", text: "Nothing else opens.", mult: [1, 1, 1, 1] },
  { id: "clash", name: "A big Hindi release the same Friday", text: "Opening week −30%, week two −10%.", mult: [0.7, 0.9, 1, 1] },
  { id: "festival", name: "Festival weekend", text: "Opening week +25%.", mult: [1.25, 1, 1, 1] },
  { id: "cricket", name: "A cricket final in week two", text: "Week two −35%, week three −20%.", mult: [1, 0.65, 0.8, 1] },
  { id: "exams", name: "Board-exam season", text: "Every week −15%.", mult: [0.85, 0.85, 0.85, 0.85] },
  { id: "comiccon", name: "Comic Con weekend", text: "+1 goodwill before release.", mult: [1, 1, 1, 1], goodwill: 1 },
  { id: "monsoon", name: "The monsoon sets in", text: "Week three −20%, week four −25%.", mult: [1, 1, 0.8, 0.75] },
  { id: "holidays", name: "School holidays", text: "Weeks two to four +10–15%.", mult: [1, 1.15, 1.15, 1.1] },
];

// ── The deck: every random draw of the game, made from the seed before play. ──
export interface Card { kind: Kind; title: string; u: number }
export interface Slot { cards: [Card, Card, Card]; event: number; uLegs: number; uMargin: number; uFund: number }

/** mulberry32: small, fast, and the same in every browser. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deal(seed: number): Slot[] {
  const r = rng(seed);
  const used = new Set<string>();
  const pick = (): Kind => { let x = r(); for (const [k, w] of WEIGHTS) { if ((x -= w) < 0) return k; } return "newhero"; };
  // A title already dealt this game comes back as its sequel: "Lumen", then "Lumen 2".
  const count = new Map<string, number>();
  const title = (k: Kind) => {
    const list = TITLES[k]!, free = list.filter((t) => !used.has(t));
    const t = (free.length ? free : list)[Math.floor(r() * (free.length || list.length))]!;
    used.add(t);
    const seen = (count.get(t) ?? 0) + 1;
    count.set(t, seen);
    return seen === 1 ? t : `${t} ${seen}`;
  };
  const card = (): Card => { const kind = pick(); return { kind, title: title(kind), u: r() }; };
  return Array.from({ length: SLOTS }, () => ({ cards: [card(), card(), card()] as [Card, Card, Card], event: Math.floor(r() * CALENDAR.length), uLegs: r(), uMargin: r(), uFund: r() }));
}

// ── State and decisions ──
export interface Decision { card: number | null; langs: Lang[]; plan: Plan; tieins: number; cities: number; apparel: boolean; crowdfund: boolean }
export interface State { seed: number; deck: Slot[]; slot: number; cash: number; goodwill: number; cities: number; prevKind: Kind | null; log: Outcome[] }
export interface Outcome {
  slot: number; decision: Decision; card: Card | null; event: CalendarCard;
  base: number; weekly: [number, number, number, number]; net: number; rental: number; fees: number;
  apparel: { revenue: number; profit: number } | null; fund: number | null;
  costs: { marketing: number; dubs: number; cities: number; fund: number };
  cashBefore: number; cashAfter: number; gwBefore: number; gwAfter: number; flop: boolean; notes: string[];
}

export const newGame = (seed: number): State => ({ seed, deck: deal(seed), slot: 0, cash: START_CASH, goodwill: START_GOODWILL, cities: 0, prevKind: null, log: [] });
export const SKIP: Decision = { card: null, langs: ["English"], plan: "wide", tieins: 0, cities: 0, apparel: false, crowdfund: false };

/** Goodwill on release day: what you carry, plus the calendar's and this slot's convention cities. */
export const goodwillNow = (s: State, d: Pick<Decision, "cities">) => Math.min(MAX_GOODWILL, s.goodwill + (CALENDAR[s.deck[s.slot]!.event]!.goodwill ?? 0) + d.cities);
export const upfront = (d: Decision, kind: Kind | null) =>
  (kind ? MARKETING[kind] : 0) + (kind ? d.langs.reduce((a, l) => a + DUB_COST[l], 0) : 0) + d.cities * CITY_COST + (d.crowdfund ? FUND_COST : 0);
export const dealsUsed = (d: Decision) => d.tieins + d.cities + (d.apparel ? 1 : 0) + (d.crowdfund ? FUND_DEALS : 0);

/** Why a decision cannot be played, or null. */
export function invalid(s: State, p: GameParams, d: Decision): string | null {
  if (s.slot >= SLOTS) return "The game is over.";
  const card = d.card === null ? null : s.deck[s.slot]!.cards[d.card];
  if (d.card !== null && !card) return "No such card.";
  if (!d.langs.includes("English")) return "Every release is in English.";
  if (card && goodwillNow(s, d) < NEEDS[card.kind]) return `${KIND_NAME[card.kind]} needs ${NEEDS[card.kind]} goodwill.`;
  if (dealsUsed(d) > DEALS) return `Only ${DEALS} deals a slot.`;
  if (d.tieins > (card ? TIE_CAP[card.kind] : 0)) return card ? `Brands will sign ${TIE_CAP[card.kind]} tie-ins at most for this film.` : "Tie-ins need a film.";
  if (d.apparel && !card) return "An apparel drop needs a film.";
  if (s.cities + d.cities > p.cities.max - p.cities.start) return `Conventions reach ${p.cities.max} cities at most.`;
  if (d.crowdfund && goodwillNow(s, d) < FUND_NEEDS) return `Crowdfunding needs ${FUND_NEEDS} goodwill.`;
  if (upfront(d, card?.kind ?? null) > s.cash + 1e-9) return "Not enough cash to pay up front.";
  return null;
}

/** One slot's result. expected = true uses the middle of every range: what a player can know before the release. */
export function outcome(s: State, p: GameParams, d: Decision, expected = false): Outcome {
  const slot = s.deck[s.slot]!, event = CALENDAR[slot.event]!;
  const card = d.card === null ? null : slot.cards[d.card]!;
  const u = (x: number) => (expected ? 0.5 : x);
  const gw = goodwillNow(s, d);
  const notes: string[] = [];
  const costs = { marketing: card ? MARKETING[card.kind] : 0, dubs: card ? d.langs.reduce((a, l) => a + DUB_COST[l], 0) : 0, cities: d.cities * CITY_COST, fund: d.crowdfund ? FUND_COST : 0 };
  let base = 0, net = 0, rental = 0, fees = 0, flop = false;
  let weekly: [number, number, number, number] = [0, 0, 0, 0];
  let apparel: Outcome["apparel"] = null;
  let gwAfter = gw;
  if (card) {
    const [lo, hi] = p.kinds[card.kind].range;
    base = lo + u(card.u) * (hi - lo);
    const coverage = d.langs.reduce((a, l) => a + p.langShare[l], 0) / 100;
    const fatigue = s.prevKind === card.kind ? FATIGUE : 1;
    if (fatigue < 1) notes.push("Same kind as your last release: −15%.");
    const legs = d.plan === "long" ? LEGS[0] + u(slot.uLegs) * (LEGS[1] - LEGS[0]) : 1;
    const potential = base * coverage * (1 + TIE_HYPE * d.tieins) * fatigue * gwFactor(gw) * legs;
    const share = shareByWeek(p);
    weekly = CURVE[d.plan].map((c, w) => potential * c * event.mult[w]!) as typeof weekly;
    net = weekly.reduce((a, v) => a + v, 0);
    rental = weekly.reduce((a, v, w) => a + (v * share[w]!) / 100, 0);
    fees = d.tieins * TIE_FEE;
    if (d.apparel) {
      const [mlo, mhi] = p.apparelMargin.range;
      const revenue = net * APPAREL_REVENUE;
      apparel = { revenue, profit: (revenue * (mlo + u(slot.uMargin) * (mhi - mlo))) / 100 };
    }
    flop = net < base * FLOP;
    if (flop) notes.push("Took under 60% of what this kind of film earns: a flop, −1 goodwill.");
    gwAfter += GOODWILL_DELTA[card.kind] + (d.langs.length === 4 ? 1 : 0) + (d.apparel ? 1 : 0) - (flop ? 1 : 0);
  }
  let fund: number | null = null;
  if (d.crowdfund) { fund = 0.5 + u(slot.uFund) * (p.crowdfund.top - 0.5); gwAfter += 1; }
  gwAfter = Math.max(0, Math.min(MAX_GOODWILL, gwAfter));
  const spent = costs.marketing + costs.dubs + costs.cities + costs.fund;
  const cashAfter = s.cash - spent + rental + fees + (apparel?.profit ?? 0) + (fund ?? 0);
  return { slot: s.slot, decision: d, card, event, base, weekly, net, rental, fees, apparel, fund, costs, cashBefore: s.cash, cashAfter, gwBefore: s.goodwill, gwAfter, flop, notes };
}

export function play(s: State, p: GameParams, d: Decision): State {
  const why = invalid(s, p, d);
  if (why) throw new Error(why);
  const o = outcome(s, p, d);
  return { ...s, slot: s.slot + 1, cash: o.cashAfter, goodwill: o.gwAfter, cities: s.cities + d.cities, prevKind: o.card?.kind ?? null, log: [...s.log, o] };
}

/** Every decision open in this slot. */
export function decisions(s: State, p: GameParams): Decision[] {
  const out: Decision[] = [];
  const langSets: Lang[][] = [];
  for (let m = 0; m < 8; m++) langSets.push(["English", ...(["Hindi", "Tamil", "Telugu"] as Lang[]).filter((_, i) => m & (1 << i))]);
  for (const card of [null, 0, 1, 2] as const) {
    for (const langs of card === null ? [["English"] as Lang[]] : langSets)
      for (const plan of card === null ? (["wide"] as Plan[]) : (["wide", "long"] as Plan[]))
        for (let tieins = 0; tieins <= 3; tieins++)
          for (let cities = 0; cities <= 3; cities++)
            for (const apparel of [false, true])
              for (const crowdfund of [false, true]) {
                const d: Decision = { card, langs, plan, tieins, cities, apparel, crowdfund };
                if (!invalid(s, p, d)) out.push(d);
              }
  }
  return out;
}

/**
 * The studio playbook: what a sensible distributor does, one slot at a time, knowing only what you
 * know — the middle of every range, never the deck. It values goodwill at a flat ₹10 crore a point
 * until the last two slots, and plans no further ahead than that; a player who plans can beat it.
 */
export function playbook(s: State, p: GameParams): Decision {
  const left = SLOTS - s.slot;
  const worth = left > 2 ? 10 : left === 2 ? 5 : 0;
  let best = SKIP, score = -Infinity;
  for (const d of decisions(s, p)) {
    const o = outcome(s, p, d, true);
    const v = o.cashAfter - s.cash + worth * (o.gwAfter - s.goodwill) + 0.5 * worth * d.cities;
    if (v > score + 1e-9) { score = v; best = d; }
  }
  return best;
}

export const playAll = (seed: number, p: GameParams, policy: (s: State, p: GameParams) => Decision) => {
  let s = newGame(seed);
  while (s.slot < SLOTS) s = play(s, p, policy(s, p));
  return s;
};
