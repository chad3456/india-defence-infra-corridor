"use client";

/**
 * Release Window, the board. A game is a seed and a list of decisions: the
 * state is rebuilt by replaying them, so a refresh keeps your place and a
 * shared #seed= deals the same deck to anyone.
 */
import { useEffect, useMemo, useState } from "react";
import {
  CALENDAR, CITY_COST, CURVE, DEALS, DUB_COST, FUND_COST, FUND_DEALS, FUND_NEEDS, GOODWILL_DELTA, KIND_NAME, LANGS, MARKETING, MAX_GOODWILL,
  NEEDS, SLOTS, START_CASH, TIE_CAP, TIE_FEE, dealsUsed, goodwillNow, invalid, newGame, outcome, play, playAll, playbook, shareByWeek,
  type Decision, type GameParams, type Lang, type Outcome, type Plan, type State,
} from "@/lib/release-game";

const KEY = "release-window-v1";
const n = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-IN") : v.toFixed(1).replace(/\.0$/, ""));
const signed = (v: number) => `${v >= 0 ? "+" : "−"}₹${n(Math.abs(v))}`;
const fresh = (): Decision => ({ card: null, langs: [...LANGS], plan: "wide", tieins: 0, cities: 0, apparel: false, crowdfund: false });
const randomSeed = () => Math.floor(Math.random() * 900000) + 100000;

function replay(seed: number, moves: Decision[], p: GameParams): { state: State; moves: Decision[] } {
  let s = newGame(seed);
  const ok: Decision[] = [];
  for (const d of moves) { if (invalid(s, p, d)) break; s = play(s, p, d); ok.push(d); }
  return { state: s, moves: ok };
}

function Weeks({ weekly, share, plan }: { weekly: number[]; share: number[]; plan: Plan }) {
  const max = Math.max(...weekly, 1);
  return (
    <div className="ent-g-weeks" aria-label={`Takings by week, ${plan} release`}>
      {weekly.map((v, i) => (
        <div key={i}>
          <i style={{ height: `${Math.max(3, (100 * v) / max)}%` }} />
          <b>₹{n(v)}</b>
          <span>wk {i + 1} · {share[i]!.toFixed(1).replace(/\.0$/, "")}%</span>
        </div>
      ))}
    </div>
  );
}

function Pips({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <span className="ent-g-pips" role="img" aria-label={`${label}: ${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < value ? "on" : ""} />)}
    </span>
  );
}

function Result({ o, p }: { o: Outcome; p: GameParams }) {
  const share = shareByWeek(p);
  const delta = o.cashAfter - o.cashBefore;
  return (
    <div className="ent-g-result">
      <p className="ent-eyebrow">Slot {o.slot + 1} · {o.event.name}</p>
      <h3>{o.card ? o.card.title : "You sat this slot out"}</h3>
      {o.card && (
        <>
          <p className="ent-g-big">₹{n(o.net)} cr net <span>in play</span></p>
          <Weeks weekly={o.weekly} share={share} plan={o.decision.plan} />
        </>
      )}
      <dl className="ent-g-ledger">
        {o.card && <><dt>Distributor&apos;s share of the net</dt><dd>+₹{n(o.rental)}</dd></>}
        {o.fees > 0 && <><dt>Tie-in fees ({o.decision.tieins})</dt><dd>+₹{n(o.fees)}</dd></>}
        {o.apparel && <><dt>Apparel drop: ₹{n(o.apparel.revenue)} of sales, at a retailer&apos;s margin</dt><dd>+₹{n(o.apparel.profit)}</dd></>}
        {o.fund !== null && <><dt>Board-game crowdfunding</dt><dd>+₹{n(o.fund)}</dd></>}
        {o.costs.marketing > 0 && <><dt>Marketing</dt><dd>−₹{n(o.costs.marketing)}</dd></>}
        {o.costs.dubs > 0 && <><dt>Dubbing</dt><dd>−₹{n(o.costs.dubs)}</dd></>}
        {o.costs.cities > 0 && <><dt>Convention cities</dt><dd>−₹{n(o.costs.cities)}</dd></>}
        {o.costs.fund > 0 && <><dt>Crowdfunding campaign</dt><dd>−₹{n(o.costs.fund)}</dd></>}
        <dt className="ent-g-sum">Cash</dt><dd className={`ent-g-sum ${delta >= 0 ? "ent-g-up" : "ent-g-down"}`}>{signed(delta)} → ₹{n(o.cashAfter)}</dd>
        <dt>Goodwill</dt><dd>{o.gwBefore} → {o.gwAfter}</dd>
      </dl>
      {o.notes.map((t) => <p key={t} className="ent-g-flag">{t}</p>)}
    </div>
  );
}

export function ReleaseGame({ p }: { p: GameParams }) {
  const [seed, setSeed] = useState<number | null>(null);
  const [moves, setMoves] = useState<Decision[]>([]);
  const [draft, setDraft] = useState<Decision>(fresh);
  const [showing, setShowing] = useState<Outcome | null>(null);

  // Start: a shared #seed= first, then a saved game, then a new deck.
  useEffect(() => {
    const fromHash = Number(/seed=(\d+)/.exec(location.hash)?.[1]);
    let saved: { seed: number; moves: Decision[] } | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { saved = null; }
    if (fromHash) { setSeed(fromHash); setMoves(saved?.seed === fromHash ? saved.moves : []); }
    else if (saved?.seed) { setSeed(saved.seed); setMoves(saved.moves); }
    else setSeed(randomSeed());
  }, []);

  const game = useMemo(() => (seed === null ? null : replay(seed, moves, p)), [seed, moves, p]);
  useEffect(() => {
    if (seed === null || !game) return;
    try { localStorage.setItem(KEY, JSON.stringify({ seed, moves: game.moves })); } catch { /* private mode: play on without saving */ }
    history.replaceState(null, "", `#seed=${seed}`);
  }, [seed, game]);
  const over = !!game && game.state.slot >= SLOTS;
  const rival = useMemo(() => (over && seed !== null ? playAll(seed, p, playbook) : null), [over, seed, p]);

  if (!game || seed === null) return <div className="ent-g-board ent-g-loading">Shuffling the deck…</div>;
  const s = game.state;

  const start = (next: number) => { setSeed(next); setMoves([]); setDraft(fresh()); setShowing(null); };
  const header = (
    <div className="ent-g-bar">
      <div><span>Slot</span><b>{Math.min(s.slot + 1, SLOTS)} <small>of {SLOTS}</small></b></div>
      <div><span>Cash <em>in play</em></span><b>₹{n(s.cash)} <small>cr</small></b></div>
      <div><span>Goodwill</span><b>{s.goodwill}</b><Pips value={s.goodwill} max={MAX_GOODWILL} label="Goodwill" /></div>
      <div><span>Convention cities</span><b>{p.cities.start + s.cities} <small>of {p.cities.max}</small></b></div>
      <div className="ent-g-seed"><span>Deck</span><b>#{seed}</b>
        <button type="button" onClick={() => start(randomSeed())}>New deck</button>
        <button type="button" onClick={() => start(seed)}>Restart</button>
      </div>
    </div>
  );

  if (showing) {
    return (
      <div className="ent-g-board">
        {header}
        <Result o={showing} p={p} />
        <button type="button" className="ent-g-go" onClick={() => setShowing(null)}>{over ? "See how you did" : `On to slot ${s.slot + 1}`}</button>
      </div>
    );
  }

  if (over && rival) {
    const gain = s.cash - START_CASH, rgain = rival.cash - START_CASH, diff = s.cash - rival.cash;
    return (
      <div className="ent-g-board">
        {header}
        <div className="ent-g-result">
          <p className="ent-eyebrow">Final · deck #{seed}</p>
          <h3>{diff >= 0 ? `You beat the playbook by ₹${n(diff)} crore` : `The playbook beat you by ₹${n(-diff)} crore`}</h3>
          <p className="ent-note">You turned ₹{START_CASH} crore into ₹{n(s.cash)} ({signed(gain)}). The studio playbook, dealt the same deck and knowing only what you knew, finished on ₹{n(rival.cash)} ({signed(rgain)}). These are game results, not records.</p>
          <table className="ent-g-table">
            <thead><tr><th>Slot</th><th>Calendar</th><th>You</th><th>Cash</th><th>Playbook</th><th>Cash</th></tr></thead>
            <tbody>
              {s.log.map((o, i) => {
                const r = rival.log[i]!;
                return (
                  <tr key={i}>
                    <td>{i + 1}</td><td>{o.event.name}</td>
                    <td>{o.card ? `${o.card.title}${o.flop ? " (flop)" : ""}` : "sat out"}</td><td>₹{n(o.cashAfter)}</td>
                    <td>{r.card ? `${r.card.title}${r.flop ? " (flop)" : ""}` : "sat out"}</td><td>₹{n(r.cashAfter)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="ent-g-actions">
            <button type="button" className="ent-g-go" onClick={() => start(randomSeed())}>Deal a new deck</button>
            <button type="button" onClick={() => start(seed)}>Replay this deck</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Choosing ──
  const slot = s.deck[s.slot]!, event = CALENDAR[slot.event]!;
  const card = draft.card === null ? null : slot.cards[draft.card]!;
  const gwDay = goodwillNow(s, draft);
  const why = invalid(s, p, draft);
  const forecast = outcome(s, p, draft, true);
  const share = shareByWeek(p);
  const deals = dealsUsed(draft);
  const set = (patch: Partial<Decision>) => setDraft((d) => ({ ...d, ...patch }));
  const choose = (i: number | null) => {
    const k = i === null ? null : slot.cards[i]!.kind;
    setDraft((d) => {
      const others = d.cities + (k && d.apparel ? 1 : 0) + (d.crowdfund ? FUND_DEALS : 0);
      return { ...d, card: i, apparel: k ? d.apparel : false, tieins: k ? Math.max(0, Math.min(TIE_CAP[k], DEALS - others)) : 0 };
    });
  };
  const release = () => {
    if (why) return;
    const next = [...game.moves, draft];
    setMoves(next);
    setShowing(outcome(s, p, draft));
    setDraft(fresh());
  };
  const toggleLang = (l: Lang) => set({ langs: draft.langs.includes(l) ? draft.langs.filter((x) => x !== l) : LANGS.filter((x) => x === l || draft.langs.includes(x)) });
  const room = DEALS - deals;

  return (
    <div className="ent-g-board">
      {header}
      <div className="ent-g-event">
        <span className="ent-eyebrow">This slot&apos;s calendar</span>
        <b>{event.name}</b> <span>{event.text}</span>
      </div>

      <div className="ent-g-cards" role="radiogroup" aria-label="Choose a film to release">
        {slot.cards.map((c, i) => {
          const k = p.kinds[c.kind], locked = gwDay < NEEDS[c.kind], on = draft.card === i;
          return (
            <button key={i} type="button" role="radio" aria-checked={on} disabled={locked && !on} className={`ent-g-card ent-g-${c.kind}${on ? " on" : ""}`} onClick={() => choose(on ? null : i)}>
              <span className="ent-g-kind">{KIND_NAME[c.kind]}</span>
              <span className="ent-g-title">{c.title}</span>
              <span className="ent-g-range">Earns ₹{n(k.range[0])}–{n(k.range[1])} cr net</span>
              <span className="ent-g-from">The record&apos;s range for {k.films.join(", ")}</span>
              <span className="ent-g-meta">
                <span>Marketing ₹{MARKETING[c.kind]}</span>
                <span>Goodwill {GOODWILL_DELTA[c.kind] >= 0 ? "+" : "−"}{Math.abs(GOODWILL_DELTA[c.kind])}</span>
                {NEEDS[c.kind] > 0 && <span className={locked ? "ent-g-need" : ""}>Needs {NEEDS[c.kind]}</span>}
              </span>
              {s.prevKind === c.kind && <span className="ent-g-flagsm">Same kind as last time: −15%</span>}
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={draft.card === null} className={`ent-g-card ent-g-skip${draft.card === null ? " on" : ""}`} onClick={() => choose(null)}>
          <span className="ent-g-kind">No release</span>
          <span className="ent-g-title">Sit this slot out</span>
          <span className="ent-g-from">Rest the audience: the next film escapes the same-kind penalty. Conventions and crowdfunding still work.</span>
        </button>
      </div>

      <div className="ent-g-controls">
        <fieldset disabled={!card}>
          <legend>Languages <span>share of takings, from {p.langBasis.film}</span></legend>
          <div className="ent-g-chips">
            {LANGS.map((l) => (
              <label key={l} className={draft.langs.includes(l) ? "on" : ""}>
                <input type="checkbox" checked={draft.langs.includes(l)} disabled={l === "English"} onChange={() => toggleLang(l)} />
                {l} <b>{p.langShare[l].toFixed(0)}%</b>{DUB_COST[l] > 0 && <span>₹{DUB_COST[l]}</span>}
              </label>
            ))}
          </div>
          <p className="ent-g-hint">All four languages: +1 goodwill.</p>
        </fieldset>

        <fieldset disabled={!card}>
          <legend>Release plan</legend>
          <div className="ent-g-chips">
            {(["wide", "long"] as Plan[]).map((pl) => (
              <label key={pl} className={draft.plan === pl ? "on" : ""}>
                <input type="radio" name="plan" checked={draft.plan === pl} onChange={() => set({ plan: pl })} />
                {pl === "wide" ? "Wide opening" : "Long run"}
                <span>{pl === "wide" ? `${Math.round(CURVE.wide[0] * 100)}% in week one` : "+0–30% on word of mouth, later weeks"}</span>
              </label>
            ))}
          </div>
          <p className="ent-g-hint">Cinemas pay the distributor {p.share.week1}% of week one, falling to {p.share.floor}% by week four.</p>
        </fieldset>

        <fieldset>
          <legend>Deals <span>{deals} of {DEALS} used</span></legend>
          <div className="ent-g-steps">
            <div>
              <span>Brand tie-ins <em>₹{TIE_FEE} fee and +3% takings each; up to {card ? TIE_CAP[card.kind] : 0} for this film</em></span>
              <button type="button" aria-label="Fewer tie-ins" disabled={draft.tieins === 0} onClick={() => set({ tieins: draft.tieins - 1 })}>−</button>
              <b>{draft.tieins}</b>
              <button type="button" aria-label="More tie-ins" disabled={!card || room < 1 || draft.tieins >= TIE_CAP[card.kind]} onClick={() => set({ tieins: draft.tieins + 1 })}>+</button>
            </div>
            <div>
              <span>Convention cities <em>₹{CITY_COST} each, +1 goodwill now</em></span>
              <button type="button" aria-label="Fewer cities" disabled={draft.cities === 0} onClick={() => set({ cities: draft.cities - 1 })}>−</button>
              <b>{draft.cities}</b>
              <button type="button" aria-label="More cities" disabled={room < 1 || p.cities.start + s.cities + draft.cities >= p.cities.max} onClick={() => set({ cities: draft.cities + 1 })}>+</button>
            </div>
          </div>
          <div className="ent-g-chips">
            <label className={draft.apparel ? "on" : ""}>
              <input type="checkbox" checked={draft.apparel} disabled={!card || (!draft.apparel && room < 1)} onChange={() => set({ apparel: !draft.apparel })} />
              Apparel drop <span>1 deal · sales of 20% of the net, at a retailer&apos;s thin margin · +1 goodwill</span>
            </label>
            <label className={draft.crowdfund ? "on" : ""}>
              <input type="checkbox" checked={draft.crowdfund} disabled={(!draft.crowdfund && (room < FUND_DEALS || gwDay < FUND_NEEDS))} onChange={() => set({ crowdfund: !draft.crowdfund })} />
              Crowdfund a board game <span>2 deals · ₹{FUND_COST} · needs {FUND_NEEDS} goodwill · raises up to ₹{p.crowdfund.top} cr · +1 goodwill</span>
            </label>
          </div>
        </fieldset>
      </div>

      <div className="ent-g-forecast">
        <div>
          <p className="ent-eyebrow">Forecast · the middle of every range</p>
          {card ? (
            <>
              <p className="ent-g-big">₹{n(forecast.net)} cr net</p>
              <Weeks weekly={forecast.weekly} share={share} plan={draft.plan} />
            </>
          ) : <p className="ent-g-big">No film this slot</p>}
        </div>
        <dl className="ent-g-ledger">
          <dt>Pay now</dt><dd>−₹{n(forecast.costs.marketing + forecast.costs.dubs + forecast.costs.cities + forecast.costs.fund)}</dd>
          <dt>Expected back</dt><dd>+₹{n(forecast.rental + forecast.fees + (forecast.apparel?.profit ?? 0) + (forecast.fund ?? 0))}</dd>
          <dt className="ent-g-sum">Cash after</dt><dd className="ent-g-sum">≈ ₹{n(forecast.cashAfter)}</dd>
          <dt>Goodwill</dt><dd>{gwDay} on release day → {forecast.gwAfter}</dd>
        </dl>
        <div className="ent-g-act">
          <button type="button" className="ent-g-go" disabled={!!why} onClick={release}>{card ? `Release ${card.title}` : "Pass this slot"}</button>
          {why && <p className="ent-g-flag">{why}</p>}
        </div>
      </div>

      {s.log.length > 0 && (
        <ol className="ent-g-history" aria-label="Your releases so far">
          {s.log.map((o) => (
            <li key={o.slot} className={o.card ? `ent-g-${o.card.kind}` : "ent-g-skip"}>
              <b>{o.slot + 1}</b> {o.card ? o.card.title : "sat out"} <span>{signed(o.cashAfter - o.cashBefore)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
