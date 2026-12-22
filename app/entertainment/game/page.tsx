import Link from "next/link";
import { ReleaseGame } from "@/components/entertainment/ReleaseGame";
import { loadMarvelIndia } from "@/lib/entertainment";
import {
  APPAREL_REVENUE, CALENDAR, CITY_COST, CURVE, DEALS, DUB_COST, FATIGUE, FLOP, FUND_COST, FUND_NEEDS, GOODWILL_DELTA, KINDS, KIND_NAME, LEGS,
  MARKETING, MAX_GOODWILL, NEEDS, SLOTS, START_CASH, START_GOODWILL, TIE_CAP, TIE_FEE, TIE_HYPE, shareByWeek,
} from "@/lib/release-game";
import { gameParams } from "@/lib/release-game-params";

/**
 * Release Window: a strategy game whose market is the record on
 * /entertainment. The board is a client component; this page carries the
 * ledger of where every rule comes from.
 */

export const metadata = {
  title: "Release Window: a strategy game built on India's box office · Bharat Tracker",
  description:
    "Bring eight superhero films to Indian screens. What each kind of film earns, what a dub is worth, what cinemas pay the distributor week by week, what a merchandise drop clears and what a board game can crowdfund all come from the record; every invented rule is labelled.",
};

const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
function Src({ urls }: { urls: string[] }) {
  return <span className="ent-src">{urls.map((u, i) => <span key={u}>{i ? ", " : ""}<a href={u} target="_blank" rel="noopener noreferrer">{host(u)}</a></span>)}</span>;
}
const pct = (v: number) => `${v.toFixed(1).replace(/\.0$/, "")}%`;

type Basis = "record" | "derived" | "game rule";
interface Row { rule: string; value: string; basis: Basis; how: string; sources?: string[] }

export default function GamePage() {
  const p = gameParams();
  const m = loadMarvelIndia();
  const share = shareByWeek(p);
  const rows: Row[] = [
    ...KINDS.map((k): Row => ({
      rule: `What ${/^[aeiour]/i.test(KIND_NAME[k]) ? "an" : "a"} ${KIND_NAME[k].replace(/^R-rated/, "R-rated").toLowerCase().replace(/^r-rated/, "R-rated")} earns`,
      value: `₹${p.kinds[k].range[0]}–${p.kinds[k].range[1]} crore net`,
      basis: "record",
      how: `The lowest and highest India net reported for ${p.kinds[k].films.join(", ")}.${p.kinds[k].running.length ? ` ${p.kinds[k].running.join("; ")}, so the top of this range will rise as its run continues.` : ""} Each card draws a hidden point in the range.`,
      sources: p.kinds[k].sources,
    })),
    { rule: "What each language brings in", value: Object.entries(p.langShare).map(([l, v]) => `${l} ${pct(v)}`).join(" · "), basis: "derived", how: `Each language's share of the takings on ${p.langBasis.film.replace(', opening day', "'s opening day")}. A release without a dub forgoes that language's share.`, sources: p.langBasis.sources },
    { rule: "What cinemas pay the distributor", value: `Week one ${share[0]}% → week four ${share[3]}%`, basis: "record", how: `Week one and the floor are the record's. Weeks two and three (${pct(share[1])}, ${pct(share[2])}) are a straight line between them: a game rule.`, sources: p.share.sources },
    { rule: "What an apparel drop clears", value: `${pct(p.apparelMargin.range[0])}–${pct(p.apparelMargin.range[1])} of sales`, basis: "derived", how: `${p.apparelMargin.company}'s filed profit over its revenue, in the two years filed. That a drop sells ${Math.round(APPAREL_REVENUE * 100)}% of the film's net is a game rule.`, sources: p.apparelMargin.sources },
    { rule: "What a board game can crowdfund", value: `Up to ₹${p.crowdfund.top} crore`, basis: "record", how: `${p.crowdfund.game}'s crowdfunding total, as its makers put it. A campaign draws a hidden amount between ₹0.5 crore and that.`, sources: p.crowdfund.sources },
    { rule: "How far conventions can grow", value: `${p.cities.start} cities → ${p.cities.max}`, basis: "record", how: "Comic Con India's cities in the first season on record and the latest, as its organisers report them.", sources: p.cities.sources },
    { rule: "How many brands sign", value: KINDS.map((k) => `${KIND_NAME[k]} ${TIE_CAP[k]}`).join(" · "), basis: "game rule", how: `Loosely after the record — ${p.partners.count}+ brands in ${p.partners.categories.length} categories signed for the biggest release — but the numbers are the game's. Each tie-in pays ₹${TIE_FEE} crore and adds ${Math.round(TIE_HYPE * 100)}% to takings.`, sources: p.partners.sources },
    { rule: "Marketing", value: KINDS.map((k) => `${KIND_NAME[k]} ₹${MARKETING[k]}`).join(" · "), basis: "game rule", how: "No studio publishes its India marketing spend. These are set so that a big film must earn its keep." },
    { rule: "Goodwill", value: KINDS.map((k) => `${KIND_NAME[k]} ${GOODWILL_DELTA[k] >= 0 ? "+" : "−"}${Math.abs(GOODWILL_DELTA[k])}${NEEDS[k] ? `, needs ${NEEDS[k]}` : ""}`).join(" · "), basis: "game rule", how: `A stand-in for anticipation. You start on ${START_GOODWILL}, out of ${MAX_GOODWILL}. Takings scale from ×0.7 at none to ×1.0 at six and ×1.2 at ten. All four languages, an apparel drop, a crowdfunded game and each convention city add one. A flop (under ${Math.round(FLOP * 100)}% of the film's draw) costs one. The record's pattern — The Marvels at ₹12 crore, Doomsday's record opening — suggests anticipation matters; it does not measure it.` },
    { rule: "Same kind twice running", value: `×${FATIGUE}`, basis: "game rule", how: "Franchise fatigue, as a rule of thumb. Sitting a slot out resets it." },
    { rule: "Release plans", value: `Wide: ${CURVE.wide.map((v) => `${Math.round(v * 100)}%`).join(" / ")} · Long: ${CURVE.long.map((v) => `${Math.round(v * 100)}%`).join(" / ")}`, basis: "game rule", how: `How takings spread over four weeks. A long run adds ${Math.round((LEGS[0] - 1) * 100)}–${Math.round((LEGS[1] - 1) * 100)}% on word of mouth, but more of it arrives when cinemas pay less.` },
    { rule: "Dubbing, conventions, campaigns", value: `Hindi ₹${DUB_COST.Hindi}, Tamil ₹${DUB_COST.Tamil}, Telugu ₹${DUB_COST.Telugu} · a city ₹${CITY_COST} · a campaign ₹${FUND_COST}, needs ${FUND_NEEDS} goodwill`, basis: "game rule", how: `Costs, in crore, paid before the release. ${DEALS} deals a slot.` },
    { rule: "The calendar", value: `${CALENDAR.length} cards, one a slot`, basis: "game rule", how: CALENDAR.map((c) => `${c.name}: ${c.text.replace(/\.$/, "")}`).join(". ") + "." },
    { rule: "The game", value: `${SLOTS} slots, ₹${START_CASH} crore to start`, basis: "game rule", how: "Score is cash at the end. The studio playbook plays the same deck one slot at a time, knowing only the middle of every range." },
  ];

  return (
    <main className="ent ent-game">
      <section className="ent-g-hero">
        <p className="ent-eyebrow"><Link href="/entertainment">Entertainment</Link> · a strategy game</p>
        <h1>Release Window</h1>
        <p className="ent-lede">
          You run a studio&apos;s Indian distribution for {SLOTS} release slots. Each slot, pick one of three films,
          choose its languages and how wide to open it, and spend {DEALS} deals on brand tie-ins, comic conventions,
          an apparel drop or a crowdfunded board game. Big films need fans waiting for them, and they use that
          anticipation up. The films are invented. The market is India&apos;s: what each kind of film earns here, what a
          Hindi dub is worth, what cinemas pay week by week, and how little a merchandise drop clears all come from the{" "}
          <Link href="/entertainment">record</Link>.
        </p>
      </section>

      <section className="ent-section" aria-label="The game">
        <ReleaseGame p={p} />
        <p className="ent-note">
          A game, not a forecast. Its results are play: none of them is a figure about any real film, studio or brand, and
          nothing here should be quoted as one. Your game is saved in this browser; the deck number in the address deals
          the same cards to anyone you share it with.
        </p>
      </section>

      <section className="ent-section" id="rules">
        <h2>Where every rule comes from</h2>
        <p className="ent-note">
          <b>Record</b> is a reported figure, as reported. <b>Derived</b> is computed from reported figures. <b>Game rule</b> is invented
          to make a game, and says so. Record figures are read from the same file as /entertainment (checked {m.accessed}),
          so a revision there changes the game.
        </p>
        <div className="ent-g-rules" role="table" aria-label="Rules and their basis">
          {rows.map((r) => (
            <div key={r.rule} role="row" className="ent-g-rule">
              <div role="cell"><b>{r.rule}</b><span className={`ent-g-basis ent-g-b-${r.basis.replace(" ", "-")}`}>{r.basis}</span></div>
              <div role="cell"><span className="ent-g-val">{r.value}</span><p>{r.how}{r.sources && <> <Src urls={r.sources} /></>}</p></div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
