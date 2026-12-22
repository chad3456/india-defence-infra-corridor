import { EstimateSpread, FilmLadder, Footfall, HollywoodShare, LanguageSplit, Openings, RevenueBars, cr } from "@/components/entertainment/Charts";
import { LiveFeed } from "@/components/white-pill/LiveFeed";
import { loadMarvelIndia } from "@/lib/entertainment";
import { ENT_LIVE_TOPICS } from "@/lib/entertainment-topics";

/**
 * The entertainment industry tab: how much India loves Marvel, measured at the
 * ticket window; what the films earn and who earns it; the brand tie-ins
 * around Avengers: Doomsday; and the comics and board games growing beside
 * them. Data: data/entertainment/marvel-india.json, every figure sourced.
 * Every count and ratio in the prose is computed from that file.
 */

export const metadata = {
  title: "Marvel in India: box office, merchandise, comics and board games · Bharat Tracker",
  description:
    "How much India loves the Marvel films, measured at the ticket window — Doomsday's record opening, Spider-Man's ₹503 crore, The Marvels' ₹12 crore — what the films and the 40+ brand tie-ins earn and for whom, and how comics and board games are growing beside them. Every figure sourced; live reporting on box office, merchandise drops, comics and tabletop.",
};

const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
function Src({ urls, label = "Sources" }: { urls: string[]; label?: string }) {
  return <span className="ent-src">{label}: {urls.map((u, i) => <span key={u}>{i ? ", " : ""}<a href={u} target="_blank" rel="noopener noreferrer">{host(u)}</a></span>)}</span>;
}
const month = (d: string) => new Date(`${d}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export default function EntertainmentPage() {
  const m = loadMarvelIndia();
  const { films, derived: dv, doomsday, endgame } = m;
  const top = films[0]!;
  const floor = films.at(-1)!;
  const bnd = films.find((f) => f.id === "bnd")!;
  const dd = dv.languageShares[0]!;
  const ddRegional = 100 - (dd.shares.English ?? 0);
  const dp = dv.languageShares[1]!;
  const hw = m.hollywood.points;
  const conv = m.comics.conventions;
  const games = dv.estimateSpread.find((g) => g.market === "Board games")!;
  const souled = m.licensees.companies[0]!;
  const sGrowth = 100 * (souled.points.at(-1)!.revenue / souled.points[0]!.revenue - 1);

  return (
    <article className="ent">
      <header className="ent-hero">
        <div className="ent-heroart" aria-hidden>
          {films.map((f, i) => <i key={f.id} style={{ height: `${(100 * f.net[1]) / top.net[1]}%`, animationDelay: `${i * 0.11}s` }} className={`ent-d-${f.distributor.toLowerCase()}`} />)}
        </div>
        <div className="ent-herotext">
          <p className="ent-eyebrow">Entertainment · Marvel in India · comics · board games</p>
          <h1>India doesn&apos;t love Marvel. It loves the Avengers and Spider-Man.</h1>
          <p className="ent-lede">
            {doomsday.title} opened to <b>₹{cr(doomsday.opening!)} crore</b> on its first day in India — {dv.openingRatio.toFixed(1)} times what Endgame managed in 2019 — and passed
            Endgame&apos;s whole Indian run in {doomsday.days} days. {bnd.title} had already closed this August as the biggest Hollywood film ever shown here, at ₹{cr(bnd.net[0])} crore. But
            {" "}{floor.title} took ₹{cr(floor.net[0])}–{cr(floor.net[1])} crore: the biggest Marvel film in India out-earned it about {Math.round(dv.topToFloor)} times over. The love is for the event,
            not the logo — and around each event now sits a merchandise machine of {m.partners.count}-plus brand deals, a comic-convention circuit that has roughly doubled by its organisers' count, and a home-grown board-game scene.
          </p>
        </div>
      </header>

      <div className="ent-stats">
        <div><b>₹{cr(doomsday.opening!)} cr</b><span>{doomsday.title}&apos;s opening day, net — {dv.openingRatio.toFixed(1)}× Endgame&apos;s ₹{cr(endgame.opening!)} cr (derived)</span></div>
        <div><b>₹{cr(bnd.net[0])} cr</b><span>{bnd.title}, net: the biggest Hollywood film ever in India — distributed by Sony, not Disney</span></div>
        <div><b>{hw.at(-1)!.share}%</b><span>Hollywood&apos;s share of India&apos;s box office in {hw.at(-1)!.year}, up from {hw.at(-2)!.share}% in {hw.at(-2)!.year} (Ormax, gross)</span></div>
        <div><b>{Math.round(ddRegional)}%</b><span>of Doomsday&apos;s opening day came from Hindi, Tamil and Telugu shows, not English (derived)</span></div>
        <div><b>{m.partners.count}+</b><span>brand collaborations Disney announced in India for {m.partners.film}, from burgers to motorcycles</span></div>
        <div><b>{(conv.at(-1)!.footfall / 100000).toFixed(0)} lakh+</b><span>Comic Con India footfall in the {conv.at(-1)!.season} season, about {dv.conventionGrowth.toFixed(0)}× {conv[0]!.season} (organiser-reported)</span></div>
      </div>

      <section className="ent-section">
        <h2>The love, measured at the ticket window</h2>
        <p className="ent-note">
          India net takings for the Marvel films with figures two trackers agree on. Where they differ, the bar ends in a range. Spider-Man films are made with Marvel Studios but
          distributed by Sony; the Avengers films and Deadpool by Disney. {doomsday.title} is still in cinemas, so its bar is unfinished.
        </p>
        <FilmLadder films={films} />
        <p className="ent-legend"><span><i className="ent-d-disney" /> Disney</span><span><i className="ent-d-sony" /> Sony</span><span><i className="ent-k-hatch" /> still running</span><span><i className="ent-k-whisk" /> trackers disagree</span></p>
        <div className="ent-two">
          <div>
            <h3 className="ent-h3">Opening day, net (₹ crore)</h3>
            <Openings rows={[{ title: endgame.title, year: endgame.year, v: endgame.opening! }, { title: bnd.title, year: bnd.year, v: bnd.opening!, single: true }, { title: doomsday.title, year: doomsday.year, v: doomsday.opening! }]} />
            <p className="ent-note">* A single tracker&apos;s estimate. <Src urls={[...endgame.sources.slice(2, 3), bnd.sources[3]!, doomsday.sources[2]!]} /></p>
          </div>
          <div>
            <h3 className="ent-h3">And the films India skipped</h3>
            <p className="ent-note">
              {floor.title} ({floor.year}) took ₹{cr(floor.net[0])}–{cr(floor.net[1])} crore net. {m.weak.title} ({m.weak.year}) took ₹{m.weak.net} crore in its first {m.weak.firstDays} days. {m.weak.note.replace(/^.*?days\. /, "")}
              {" "}The franchise&apos;s Indian audience turns out for team-ups and for Spider-Man; it does not turn out for Marvel as such. <Src urls={[...floor.sources, ...m.weak.sources]} />
            </p>
            <p className="ent-note">
              <b>Tickets, not rupees:</b> {m.footfall.claim} {m.footfall.single ? "One trade report; not independently confirmed." : ""} <Src urls={m.footfall.sources} label="Source" />
            </p>
          </div>
        </div>
        <p className="ent-note"><Src urls={[...new Set(films.flatMap((f) => f.sources))]} label="Box office sources" /></p>
      </section>

      <section className="ent-section ent-two">
        <div>
          <h2>Hollywood&apos;s slice of India&apos;s screens</h2>
          <HollywoodShare points={hw} />
          <p className="ent-note">{m.hollywood.note} <Src urls={m.hollywood.sources} /></p>
        </div>
        <div>
          <h2>Not just in English</h2>
          <LanguageSplit rows={dv.languageShares} />
          <p className="ent-note">
            Dubbed shows brought in {Math.round(ddRegional)}% of {doomsday.title}&apos;s opening day and {Math.round(100 - (dp.shares.English ?? 0))}% of Deadpool &amp; Wolverine&apos;s whole run (shares derived from the trackers&apos;
            language figures). Hindi alone was about a third. <Src urls={[...new Set(m.languages.flatMap((l) => l.sources))]} />
          </p>
        </div>
      </section>

      <section className="ent-section">
        <h2>Where the money goes</h2>
        <div className="ent-callout">
          <b>No one publishes Marvel&apos;s merchandise sales in India.</b> Not Disney, not its licensees, not the retailers. Market-size figures for &ldquo;licensed merchandise&rdquo; circulate,
          but none we found names its method, and they disagree widely. So this page does not show one. What can be shown: the share of a ticket that reaches a distributor, and the filed
          revenue of licensed pop-culture retailers whose accounts are reported.
        </div>
        <div className="ent-two">
          <div>
            <h3 className="ent-h3">A distributor&apos;s cut of Doomsday, so far</h3>
            <div className="ent-cut">
              <div><span>India net, {doomsday.days} days</span><i style={{ width: "100%" }} /><b>₹{cr(doomsday.net[0])} cr</b></div>
              <div><span>Distributor&apos;s share at {m.distributorShare.low}–{m.distributorShare.high}%</span><i className="ent-cutlo" style={{ width: `${m.distributorShare.low}%` }} /><i className="ent-cuthi" style={{ left: `${m.distributorShare.low}%`, width: `${m.distributorShare.high - m.distributorShare.low}%` }} /><b>₹{cr(dv.doomsdayShare[0])}–{cr(dv.doomsdayShare[1])} cr</b></div>
            </div>
            <p className="ent-note">
              Derived: the net so far multiplied by the range of shares Indian cinemas pay distributors. It is a range, not an estimate of profit. {m.distributorShare.note} <Src urls={m.distributorShare.sources} label="Source" />
            </p>
          </div>
          <div>
            <h3 className="ent-h3">{m.licensees.title}</h3>
            <RevenueBars companies={m.licensees.companies} />
            <p className="ent-note">
              The Souled Store&apos;s operating revenue grew {Math.round(sGrowth)}% in a year, while its profit fell to ₹{souled.points.at(-1)!.profit} crore. {m.licensees.note}{" "}
              <Src urls={[...m.licensees.companies.flatMap((c) => c.sources)]} label="Filings, as reported" /> · <Src urls={souled.licenceSources ?? []} label="Licences" />
            </p>
          </div>
        </div>
        <p className="ent-note"><b>At home:</b> {m.streaming.claim} <Src urls={m.streaming.sources} /></p>
      </section>

      <section className="ent-section">
        <h2>Doomsday&apos;s brand army</h2>
        <p className="ent-note">{m.partners.countNote} The ones reported by name, and what each did. Categories announced: {m.partners.categories.join(", ")}. <Src urls={m.partners.sources} /></p>
        <div className="ent-wall">
          {m.partners.named.map((p) => (
            <article key={p.name} className="ent-partner">
              <p className="ent-cat">{p.category}{p.date ? ` · from ${new Date(p.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}</p>
              <h3>{p.name}</h3>
              <p>{p.what}</p>
              {p.caveat && <p className="ent-caveat">{p.caveat}</p>}
              <p className="ent-srcline"><Src urls={p.sources} /></p>
            </article>
          ))}
        </div>
      </section>

      <section className="ent-section">
        <h2>Marvel in India, in moments</h2>
        <ol className="ent-time">
          {m.moments.map((t) => (
            <li key={t.date + t.text.slice(0, 12)}>
              <time>{month(t.date)}</time>
              <p>{t.text} <Src urls={t.sources} /></p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ent-section ent-two">
        <div>
          <h2>Comics: the page behind the screen</h2>
          <Footfall rows={[
            ...conv.map((c) => ({ label: `${c.season} season`, v: c.footfall, note: `${c.cities} cities${c.approx ? ", 'over'" : ""}` })),
            ...m.comics.cityEditions.map((c) => ({ label: `${c.city} ${c.year}`, v: c.footfall, note: `${c.days} days` })),
          ]} />
          <p className="ent-note">{m.comics.conventionNote} <Src urls={[...conv, ...m.comics.cityEditions].flatMap((c) => c.sources)} /></p>
        </div>
        <div>
          <h2 className="ent-h2b">The Indian publishers</h2>
          {m.comics.publishers.map((p) => (
            <div key={p.name} className="ent-pub">
              <h3>{p.name} <span className="ent-kind">{p.kind}</span></h3>
              <p>{p.claim} <Src urls={p.sources} /></p>
            </div>
          ))}
        </div>
      </section>

      <section className="ent-section">
        <h2>Strategy on the table</h2>
        <div className="ent-wall ent-wall3">
          {m.tabletop.map((t) => (
            <article key={t.name} className="ent-partner">
              <p className="ent-cat">{t.kind} · {t.year}</p>
              <h3>{t.name}</h3>
              <p>{t.claim}</p>
              <p className="ent-srcline"><Src urls={t.sources} /></p>
            </article>
          ))}
        </div>
        <p className="ent-note ent-g-cta">
          <a href="/entertainment/game"><b>Play Release Window →</b></a> A strategy game built on this page&apos;s numbers: bring eight
          films to Indian screens, choose their dubs and tie-ins, grow the conventions and crowdfund a board game, against a studio playbook dealt the same deck.
        </p>
        <h3 className="ent-h3">What the market-research firms say — and why not to quote them</h3>
        <EstimateSpread groups={dv.estimateSpread} />
        <p className="ent-note">
          {m.estimates.note} For India&apos;s board-game market in {games.rows[0]!.year}, the estimates run from ${games.low.toLocaleString("en-IN")} million to ${games.high.toLocaleString("en-IN")} million,
          {" "}{games.ratio.toFixed(1)} times apart. <Src urls={m.estimates.rows.map((r) => r.url)} />
        </p>
      </section>

      <section className="ent-section" id="live">
        <h2>Tracking it as it is reported</h2>
        <p className="ent-note">
          The merchandise cannot be tracked by sales, because no sales are published. What can be tracked live is what is reported: new drops and sell-outs, brand tie-ins, the box office
          as trackers update it, comics and board-game news. Refreshed every three minutes; headlines are pointers to reports, never figures for the charts above.
        </p>
        <LiveFeed topics={ENT_LIVE_TOPICS.map(([t]) => t)} endpoint="/api/entertainment-live" />
      </section>

      <section className="ent-section">
        <h2>How this page is kept honest</h2>
        <dl className="ent-method">
          <div><dt>Box office is estimated, by everyone</dt><dd>No Indian distributor files audited takings. Sacnilk, Koimoi and Bollywood Hungama count from ticketing data and trade sources, and Ormax models a total. A figure appears here only when two agree, or is marked when only one reports it; where they differ, the range is shown.</dd></div>
          <div><dt>Net is not gross</dt><dd>Film figures are net, after GST; Ormax&apos;s yearly totals are gross. The two are never put on one axis.</dd></div>
          <div><dt>Disney is not Marvel is not Sony</dt><dd>The Spider-Man films are distributed by Sony, so their Indian takings go to Sony, with Marvel Studios sharing in profits under terms that are not public. Counted apart, the Disney films here took about ₹{Math.round(dv.disneyNet).toLocaleString("en-IN")} crore net and the Sony ones about ₹{Math.round(dv.sonyNet).toLocaleString("en-IN")} crore (derived, at the middle of each range).</dd></div>
          <div><dt>No invented merchandise numbers</dt><dd>Sales of licensed goods are not published. The page shows partnerships as announced and revenue as filed, and says what each does not show.</dd></div>
          <div><dt>Claims are labelled as claims</dt><dd>Convention footfall is reported by organisers; Amar Chitra Katha&apos;s copy counts are its own; market-size figures are research firms&apos; models. Each says so where it appears.</dd></div>
          <div><dt>Love is hard to measure</dt><dd>Tickets and rupees measure turnout, not affection, and they favour films with more screens and higher prices. They are the best public measure there is.</dd></div>
        </dl>
        <p className="ent-note">Figures checked {m.accessed}. {m.note}</p>
      </section>
    </article>
  );
}
