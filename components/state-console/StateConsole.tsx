"use client";

/**
 * The state console: one screen where a state, a measure and a question are
 * chosen once and every panel follows. The map, the link graph, the table and
 * the plot are four views of the same selection.
 *
 * The rules it keeps: colour is size, not a verdict; "better" and "worse" are
 * always written as words; a state without a figure is hatched and named as
 * missing, and never treated as zero by the query.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LiveFeed } from "@/components/white-pill/LiveFeed";
import { STATE_TOPICS } from "@/lib/state-topics";
import {
  DOMAINS, FLAG_RULES, bandOf, bands, changeOf, flagsOf, fmt, improved, query, rankOf, signed, standouts, unitAfter, zeroBand,
  type Condition, type ConsoleData, type ConsoleState, type DistrictPayload, type Entity, type Flag, type FlagKind, type Indicator,
} from "@/lib/state-console-shared";

const RAMP = ["#1c4f8f", "#2a6bbd", "#3d8ae0", "#72abee", "#a9cdf6"];
const VIEWS = [["map", "Map"], ["links", "Links"], ["table", "Table"], ["plot", "Plot"]] as const;
type View = (typeof VIEWS)[number][0];
const TABS = [["profile", "Profile"], ["flags", "Flags"], ["events", "Events"], ["live", "Headlines"]] as const;
type Tab = (typeof TABS)[number][0];
const WEEK = 7 * 864e5;
const label = (c: string) => { const s = c.replace(/-/g, " "); return s[0]!.toUpperCase() + s.slice(1); };
const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const colourAt = (k: number, n: number) => RAMP[RAMP.length - n + k] ?? RAMP[RAMP.length - 1]!;

export function StateConsole({ data }: { data: ConsoleData }) {
  const [sel, setSel] = useState<string | null>(null);
  const [cmp, setCmp] = useState<string | null>(null);
  const [indId, setIndId] = useState("stunting");
  const [view, setView] = useState<View>("map");
  const [tab, setTab] = useState<Tab>("profile");
  const [conds, setConds] = useState<Condition[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  const states = useMemo(() => new Map(data.states.map((s) => [s.slug, s])), [data]);
  const inds = useMemo(() => new Map(data.indicators.map((i) => [i.id, i])), [data]);
  const flags = useMemo(() => flagsOf(data), [data]);
  const ind = inds.get(indId) ?? data.indicators[0]!;
  const state = sel ? states.get(sel) ?? null : null;
  const other = cmp ? states.get(cmp) ?? null : null;
  const found = useMemo(() => (conds.length ? query(data, conds) : null), [data, conds]);

  /* The selection lives in the address, so a view can be sent to someone. */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("s"), c = q.get("c"), i = q.get("i"), v = q.get("v");
    if (s && states.has(s)) setSel(s);
    if (c && states.has(c) && c !== s) setCmp(c);
    if (i && inds.has(i)) setIndId(i);
    if (VIEWS.some(([id]) => id === v)) setView(v as View);
    setConds((q.get("q") ?? "").split(",").flatMap((x): Condition[] => {
      const m = /^([a-z0-9]+)(>|<)(-?\d+(?:\.\d+)?)$/.exec(x);
      return m && inds.has(m[1]!) ? [{ indicator: m[1]!, op: m[2] === ">" ? "gte" : "lte", value: Number(m[3]) }] : [];
    }).slice(0, 3));
    setReady(true);
  }, [states, inds]);
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams();
    if (sel) q.set("s", sel);
    if (sel && cmp) q.set("c", cmp);
    q.set("i", indId);
    if (view !== "map") q.set("v", view);
    if (conds.length) q.set("q", conds.map((c) => `${c.indicator}${c.op === "gte" ? ">" : "<"}${c.value}`).join(","));
    window.history.replaceState(null, "", `?${q}`);
  }, [ready, sel, cmp, indId, view, conds]);

  const pick = useCallback((slug: string | null) => {
    setSel(slug);
    setCmp((c) => (c === slug || !slug ? null : c));
    if (!slug) setOpen(false);
  }, []);

  return (
    <div className="ops">
      <div className="ops-bar">
        <Search data={data} onState={pick} onIndicator={setIndId} />
        <div className="ops-seg" role="group" aria-label="View">
          {VIEWS.map(([id, name]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{name}</button>)}
        </div>
        <label className="ops-only-small">Measure
          <select value={ind.id} onChange={(e) => setIndId(e.target.value)}>
            {DOMAINS.map((d) => <optgroup key={d} label={d}>{data.indicators.filter((i) => i.domain === d).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>)}
          </select>
        </label>
        <CopyLink />
      </div>

      <div className="ops-grid">
        <aside className="ops-left" aria-label="Measures and filter">
          <Filter data={data} conds={conds} setConds={setConds} found={found} current={ind} onPick={pick} states={states} />
          <div className="ops-measures">
            {DOMAINS.map((d) => (
              <section key={d}>
                <h3>{d}</h3>
                {data.indicators.filter((i) => i.domain === d).map((i) => (
                  <button key={i.id} type="button" aria-pressed={i.id === ind.id} onClick={() => setIndId(i.id)}>{i.name}</button>
                ))}
              </section>
            ))}
          </div>
        </aside>

        <section className="ops-main" aria-label={VIEWS.find(([v]) => v === view)![1]}>
          {view !== "links" && <Heading ind={ind} data={data} />}
          {view === "map" && <MapView data={data} ind={ind} sel={state} cmp={cmp} found={found} onPick={pick} open={open} setOpen={setOpen} />}
          {view === "links" && <LinksView key={sel ?? ""} data={data} state={state} states={states} onPick={pick} />}
          {view === "table" && <TableView data={data} ind={ind} sel={sel} cmp={cmp} found={found} onPick={pick} onIndicator={setIndId} />}
          {view === "plot" && <PlotView data={data} ind={ind} sel={sel} cmp={cmp} found={found} onPick={pick} />}
        </section>

        <aside className="ops-right" aria-label={state ? `${state.name}: details` : "Flags across India"}>
          {state ? (
            <>
              <header className="ops-head">
                <div>
                  <h2>{state.name}</h2>
                  <p>{state.ut ? "Union Territory" : "State"}{state.population ? ` · ${fmt(state.population, "people")} people (2024 projection)` : ""}</p>
                </div>
                <button type="button" onClick={() => pick(null)} aria-label={`Close ${state.name}`}>Close</button>
              </header>
              <Governs state={state} data={data} />
              <label className="ops-cmp">Compare with
                <select value={cmp ?? ""} onChange={(e) => setCmp(e.target.value || null)}>
                  <option value="">No one</option>
                  {data.states.filter((s) => s.slug !== state.slug).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                </select>
              </label>
              <div className="ops-seg ops-tabs" role="group" aria-label="Details">
                {TABS.map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}
              </div>
              {tab === "profile" && <Profile data={data} state={state} other={other} ind={ind} onIndicator={setIndId} />}
              {tab === "flags" && <Flags flags={flags.filter((f) => f.slug === state.slug)} inds={inds} states={states} onPick={(f) => setIndId(f.indicator)} empty={`No rule is met for ${state.name}. That can mean steady figures, or missing ones.`} />}
              {tab === "events" && <EventList data={data} slug={state.slug} />}
              {tab === "live" && <div className="ops-live"><p className="ops-dim">Reports from the last seven days, unverified. None of them changes a figure here.</p><LiveFeed key={state.slug} topics={STATE_TOPICS.map(([n]) => n)} endpoint={`/api/state-live?state=${state.slug}`} /></div>}
            </>
          ) : (
            <>
              <header className="ops-head"><div><h2>Flags across India</h2><p>{flags.length} published figures that moved enough to meet a rule. Choose one to open its state.</p></div></header>
              <Flags flags={flags} inds={inds} states={states} named onPick={(f) => { setIndId(f.indicator); pick(f.slug); }} empty="No rule is met." />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ── Top bar ── */

function Search({ data, onState, onIndicator }: { data: ConsoleData; onState: (s: string) => void; onIndicator: (i: string) => void }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !t?.closest("input, select, textarea, [contenteditable]")) { e.preventDefault(); box.current?.focus(); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const hits = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    const has = (s: string) => s.toLowerCase().includes(n);
    return [
      ...data.states.filter((s) => has(s.name)).map((s) => ({ key: s.slug, kind: s.ut ? "Union Territory" : "State", name: s.name, go: () => onState(s.slug) })),
      ...data.entities.filter((e) => e.kind === "person" && has(e.name)).map((e) => ({ key: e.id, kind: "Chief minister", name: e.name, go: () => onState(e.states[0]!) })),
      ...data.indicators.filter((i) => has(i.name)).map((i) => ({ key: i.id, kind: "Measure", name: i.name, go: () => onIndicator(i.id) })),
    ].slice(0, 8);
  }, [q, data, onState, onIndicator]);
  const run = (k: number) => { hits[k]?.go(); setQ(""); setAt(0); box.current?.blur(); };
  return (
    <div className="ops-search">
      <input ref={box} type="search" role="combobox" aria-expanded={hits.length > 0} aria-controls="ops-hits" aria-activedescendant={hits.length ? `ops-hit-${at}` : undefined}
        aria-label="Search states, chief ministers and measures" placeholder="Search a state, chief minister or measure  /" value={q}
        onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(a + 1, hits.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter") run(at);
          else if (e.key === "Escape") setQ("");
        }} />
      <ul id="ops-hits" role="listbox" hidden={!q.trim()}>
        {hits.map((h, k) => <li key={h.key} id={`ops-hit-${k}`} role="option" aria-selected={k === at} onMouseDown={(e) => { e.preventDefault(); run(k); }}><span>{h.name}</span><em>{h.kind}</em></li>)}
        {hits.length === 0 && <li className="ops-dim">Nothing matches “{q}”</li>}
      </ul>
    </div>
  );
}

function CopyLink() {
  const [done, setDone] = useState(false);
  return <button type="button" className="ops-btn" onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); setDone(true); setTimeout(() => setDone(false), 1800); } catch { setDone(false); } }}>{done ? "Link copied" : "Copy link"}</button>;
}

function Heading({ ind, data }: { ind: Indicator; data: ConsoleData }) {
  const src = data.sources[ind.source]!;
  return (
    <header className="ops-mhead">
      <h2>{ind.name}</h2>
      <p>
        {ind.asOf}{typeof ind.india === "number" ? ` · India ${fmt(ind.india, ind.unit)}` : ""} · {ind.dir === 1 ? "higher is better" : ind.dir === -1 ? "lower is better" : "ranked by size only"} · <a href={src.url} {...(src.url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{src.publisher}</a>
        {ind.derived && <> · derived</>}
      </p>
      {(ind.note || ind.derived) && <details><summary>How to read this</summary><p>{ind.derived && <>{ind.derived} </>}{ind.note} {ind.missing}</p></details>}
    </header>
  );
}

/* ── Filter ── */

function Filter({ data, conds, setConds, found, current, onPick, states }: { data: ConsoleData; conds: Condition[]; setConds: (c: Condition[]) => void; found: { match: Set<string>; unknown: Set<string> } | null; current: Indicator; onPick: (s: string) => void; states: Map<string, ConsoleState> }) {
  const median = (i: Indicator) => { const v = Object.values(i.values).map((x) => x[0]).sort((a, b) => a - b); return Math.round((v[Math.floor(v.length / 2)] ?? 0) * 10) / 10; };
  const edit = (k: number, p: Partial<Condition>) => setConds(conds.map((c, i) => (i === k ? { ...c, ...p } : c)));
  return (
    <section className="ops-filter">
      <h3>Find states where</h3>
      {conds.map((c, k) => {
        const i = data.indicators.find((x) => x.id === c.indicator)!;
        return (
          <fieldset key={k}>
            <legend className="sr-only">Condition {k + 1}</legend>
            <select aria-label="Measure" value={c.indicator} onChange={(e) => edit(k, { indicator: e.target.value, value: median(data.indicators.find((x) => x.id === e.target.value)!) })}>
              {DOMAINS.map((d) => <optgroup key={d} label={d}>{data.indicators.filter((x) => x.domain === d).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}
            </select>
            <select aria-label="Comparison" value={c.op} onChange={(e) => edit(k, { op: e.target.value as Condition["op"] })}><option value="gte">is at least</option><option value="lte">is at most</option></select>
            <input aria-label={`Value, in ${i.unit}`} type="number" step="any" value={c.value} onChange={(e) => edit(k, { value: Number(e.target.value) || 0 })} />
            <span className="ops-dim">{i.unit}</span>
            <button type="button" onClick={() => setConds(conds.filter((_, x) => x !== k))}>Remove</button>
          </fieldset>
        );
      })}
      {conds.length < 3 && <button type="button" className="ops-btn" onClick={() => setConds([...conds, { indicator: current.id, op: current.dir === -1 ? "gte" : "lte", value: median(current) }])}>{conds.length ? "Add a condition" : "Add a condition on this measure"}</button>}
      {found && (
        <div className="ops-found" aria-live="polite">
          <p><b>{found.match.size}</b> {found.match.size === 1 ? "state matches" : "states match"}{found.unknown.size > 0 && <span className="ops-dim">; {found.unknown.size} can’t be judged, a figure is missing</span>}</p>
          <div>{[...found.match].map((s) => <button key={s} type="button" onClick={() => onPick(s)}>{states.get(s)!.name}</button>)}</div>
        </div>
      )}
    </section>
  );
}

/* ── Map ── */

function MapView({ data, ind, sel, cmp, found, onPick, open, setOpen }: { data: ConsoleData; ind: Indicator; sel: ConsoleState | null; cmp: string | null; found: { match: Set<string> } | null; onPick: (s: string) => void; open: boolean; setOpen: (o: boolean) => void }) {
  const [tip, setTip] = useState<{ x: number; y: number; name: string; text: string } | null>(null);
  const [pins, setPins] = useState(true);
  const [week, setWeek] = useState<number | null>(null);
  const [cat, setCat] = useState("");
  const [dist, setDist] = useState<Record<string, DistrictPayload | "error">>({});
  const wrap = useRef<HTMLDivElement>(null);
  const slug = sel?.slug ?? null;
  const zoomed = open && sel ? sel : null;

  useEffect(() => {
    if (!open || !slug || dist[slug]) return;
    const stop = new AbortController();
    fetch(`/api/state-districts?state=${slug}`, { signal: stop.signal }).then((r) => (r.ok ? (r.json() as Promise<DistrictPayload>) : Promise.reject(new Error(String(r.status)))))
      .then((j) => setDist((d) => ({ ...d, [slug]: j }))).catch(() => { if (!stop.signal.aborted) setDist((d) => ({ ...d, [slug]: "error" })); });
    return () => stop.abort();
  }, [open, slug, dist]);

  const payload = zoomed ? dist[zoomed.slug] : undefined;
  const dp = payload && payload !== "error" ? payload : null;
  const measure = dp?.measures.find((m) => m.id === ind.district) ?? null;
  const edges = useMemo(() => bands(Object.values(ind.values).map((v) => v[0])), [ind]);
  const dEdges = useMemo(() => (dp && measure ? bands(dp.districts.map((d) => d.v[measure.id]).filter((v): v is number => typeof v === "number")) : []), [dp, measure]);
  const legend = zoomed && measure ? dEdges : zoomed ? [] : edges;
  const zero = zeroBand(legend, zoomed && dp && measure ? dp.districts.map((d) => d.v[measure.id]).filter((v): v is number => typeof v === "number") : Object.values(ind.values).map((v) => v[0]));
  const unit = zoomed && measure ? measure.unit : ind.unit;
  const none = zoomed ? (dp && measure ? dp.districts.filter((d) => d.v[measure.id] === null).length : 0) : data.states.length - Object.keys(ind.values).length;

  const scale = zoomed ? Math.min(60, 0.86 * Math.min(data.width / zoomed.box[2], data.height / zoomed.box[3])) : 1;
  const move = zoomed ? `translate(${data.width / 2 - (zoomed.box[0] + zoomed.box[2] / 2) * scale}px, ${data.height / 2 - (zoomed.box[1] + zoomed.box[3] / 2) * scale}px) scale(${scale})` : "translate(0px, 0px) scale(1)";

  const cats = useMemo(() => [...new Set(data.events.map((e) => e.category))].sort(), [data.events]);
  const scoped = data.events.filter((e) => (!cat || e.category === cat) && (!zoomed || e.slug === zoomed.slug));
  const dates = data.events.map((e) => Date.parse(e.date));
  const first = Math.min(...dates), weeks = Math.floor((Math.max(...dates) - first) / WEEK) + 1;
  const weekOf = (d: string) => Math.floor((Date.parse(d) - first) / WEEK);
  const counts = Array.from({ length: weeks }, () => 0);
  for (const e of scoped) counts[weekOf(e.date)]!++;
  const peak = Math.max(1, ...counts);
  const shown = scoped.filter((e) => week === null || weekOf(e.date) === week);
  const weekName = (k: number) => longDate(new Date(first + k * WEEK).toISOString().slice(0, 10));

  const hover = (e: React.PointerEvent, name: string, text: string) => { const b = wrap.current?.getBoundingClientRect(); if (b) setTip({ x: Math.min(e.clientX - b.left, b.width - 190), y: e.clientY - b.top, name, text }); };
  const told = (s: ConsoleState) => { const v = ind.values[s.slug]; return v ? `${fmt(v[0], ind.unit)} ${unitAfter(ind.unit)}`.trim() : "No figure"; };

  return (
    <>
      <div className="ops-tools">
        <button type="button" className="ops-btn" disabled={!sel} aria-pressed={!!zoomed} onClick={() => setOpen(!open)}>{zoomed ? "Back to India" : sel ? `Open ${sel.name}’s districts` : "Choose a state to open its districts"}</button>
        <label><input type="checkbox" checked={pins} onChange={(e) => setPins(e.target.checked)} /> Reported events</label>
      </div>
      <div className="ops-map" ref={wrap} onPointerLeave={() => setTip(null)}>
        <svg viewBox={`0 0 ${data.width} ${data.height}`} role="group" aria-label={`Map of India by state: ${ind.name}`}>
          <defs><pattern id="ops-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#151b21" /><line x1="0" y1="0" x2="0" y2="6" stroke="#3a4650" strokeWidth="2" /></pattern></defs>
          <g className="ops-zoom" style={{ transform: move }}>
            {/* Ladakh is last in the list, so it is drawn over the older outline of Jammu and Kashmir. */}
            {data.states.map((s) => {
              const v = ind.values[s.slug], dim = found && !found.match.has(s.slug);
              return <path key={s.slug} d={s.d} role="button" tabIndex={zoomed ? -1 : 0} aria-pressed={s.slug === slug} aria-label={`${s.name}: ${told(s)}`}
                fill={zoomed ? "#151b21" : v ? colourAt(bandOf(v[0], edges), edges.length) : "url(#ops-hatch)"} className="ops-state" data-dim={dim || undefined}
                onClick={() => onPick(s.slug)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(s.slug); } }}
                onPointerMove={(e) => hover(e, s.name, told(s))} />;
            })}
            {dp?.districts.map((d) => {
              const v = measure ? d.v[measure.id] : null;
              const text = measure ? (typeof v === "number" ? `${fmt(v, measure.unit)} ${unitAfter(measure.unit)}`.trim() : "No measured value") : "District";
              return <path key={d.id} d={d.d} className="ops-district" fill={!measure ? "#1d2832" : typeof v === "number" ? colourAt(bandOf(v, dEdges), dEdges.length) : "url(#ops-hatch)"} onPointerMove={(e) => hover(e, d.name, text)}><title>{`${d.name}: ${text}`}</title></path>;
            })}
            {/* Not drawn once districts are open: the state file is coarser than the district outlines, and the two would not meet. */}
            {!zoomed && [cmp, slug].map((k, i) => k && <Outline key={`${i}${k}`} states={data.states} slug={k} className={i ? "ops-sel" : "ops-other"} />)}
            {/* The islands and city territories are a few pixels wide, so each also gets a ring that can be hit. */}
            {!zoomed && data.states.filter((s) => Math.max(s.box[2], s.box[3]) < 24 || s.slug === "lakshadweep").map((s) => { const v = ind.values[s.slug]; return <circle key={s.slug} cx={s.cx} cy={s.cy} r="8" className="ops-tiny" data-on={s.slug === slug || undefined} data-dim={(found && !found.match.has(s.slug)) || undefined} fill={v ? colourAt(bandOf(v[0], edges), edges.length) : "url(#ops-hatch)"} onClick={() => onPick(s.slug)} onPointerMove={(e) => hover(e, s.name, told(s))} />; })}
            {pins && shown.map((e) => <a key={e.id} href={e.url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true"><circle cx={e.x} cy={e.y} r={3.6 / scale} className="ops-pin" onPointerMove={(p) => hover(p, `${e.place}, ${longDate(e.date)}`, e.title)} /></a>)}
          </g>
        </svg>
        {tip && <div className="ops-tip" style={{ left: tip.x, top: tip.y }}><b>{tip.name}</b><span>{tip.text}</span></div>}
      </div>
      {zoomed && <p className="ops-dim ops-dnote">{payload === "error" ? "The district outlines could not be loaded. Close and open the state to try again." : !dp ? "Loading districts…" : measure ? `${dp.districts.length} districts by “${measure.name}”, ${measure.vintage}. The district measure can come from an earlier round than the state figure.` : `${dp.districts.length} districts. This measure is not held by district, so they are drawn without colour.`}</p>}
      <div className="ops-legend">
        {legend.map((b, k) => <span key={k}><i style={{ background: colourAt(k, legend.length) }} />{k === 0 && zero ? fmt(0, unit) : k < legend.length - 1 ? `${fmt(b, unit)} to ${fmt(legend[k + 1]!, unit)}` : `${fmt(b, unit)} and over`}</span>)}
        {none > 0 && <span><i className="ops-nodata" />No figure ({none})</span>}
        {pins && <span><i className="ops-pinkey" />Reported event</span>}
      </div>
      <div className="ops-time">
        <div className="ops-timehead">
          <h3>Reported events by week</h3>
          <label>Kind <select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All</option>{cats.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></label>
          {week !== null && <button type="button" className="ops-btn" onClick={() => setWeek(null)}>Show all weeks</button>}
        </div>
        <div className="ops-weeks" role="group" aria-label="Weeks. Choose one to show only its events.">
          {counts.map((n, k) => <button key={k} type="button" disabled={!n} aria-pressed={week === k} aria-label={`Week of ${weekName(k)}: ${n} ${n === 1 ? "event" : "events"}`} title={`Week of ${weekName(k)}: ${n}`} onClick={() => setWeek(week === k ? null : k)}><i style={{ height: `${(100 * n) / peak}%` }} /></button>)}
        </div>
        <p className="ops-axis"><span>{weekName(0)}</span><span>{week === null ? `${shown.length} events` : `Week of ${weekName(week)}: ${shown.length} ${shown.length === 1 ? "event" : "events"}`}</span><span>{longDate(new Date(Math.max(...dates)).toISOString().slice(0, 10))}</span></p>
        <p className="ops-dim">What this site’s news feeds picked up and could place. It measures coverage, not how much happened.</p>
      </div>
    </>
  );
}

/**
 * A state's outline. Jammu and Kashmir's polygon still contains Ladakh, so its
 * line is made of two parts: the old outline away from Ladakh, and Ladakh's
 * own edge where it runs inside the old outline.
 */
function Outline({ states, slug, className }: { states: ConsoleState[]; slug: string; className: string }) {
  const s = states.find((x) => x.slug === slug), l = states.find((x) => x.slug === "ladakh");
  if (!s) return null;
  if (slug !== "jammu-and-kashmir" || !l) return <path d={s.d} className={className} />;
  const a = `ops-out-${className}`, b = `ops-in-${className}`;
  return (
    <g className={className}>
      <mask id={a} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="#fff" /><path d={l.d} fill="#000" stroke="#000" strokeWidth="7" /></mask>
      <mask id={b} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><path d={s.d} fill="#fff" stroke="#000" strokeWidth="7" /></mask>
      <path d={s.d} mask={`url(#${a})`} /><path d={l.d} mask={`url(#${b})`} />
    </g>
  );
}

/* ── Links ── */

const KIND: Record<Entity["kind"] | "border", string> = { person: "Chief minister", party: "Party", alliance: "Alliance", border: "Borders", corridor: "Corridors", expressway: "Expressways", episode: "Public-order episodes" };

function LinksView({ data, state, states, onPick }: { data: ConsoleData; state: ConsoleState | null; states: Map<string, ConsoleState>; onPick: (s: string) => void }) {
  const nodes = useMemo(() => {
    if (!state) return [];
    const list = data.entities.filter((e) => e.states.includes(state.slug)).map((e) => ({ id: e.id, kind: e.kind as Entity["kind"] | "border", name: e.name, detail: e.detail, url: e.url, source: e.source, to: e.states.filter((s) => s !== state.slug) }));
    if (state.neighbours.length) list.push({ id: "border", kind: "border", name: `Shares a border with ${state.neighbours.length}`, detail: "Read from the state boundary file", url: undefined, source: "map", to: state.neighbours });
    const order = Object.keys(KIND);
    return list.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.to.length - a.to.length);
  }, [data, state]);
  const [on, setOn] = useState<string | null>(null);
  if (!state) return <p className="ops-empty">Choose a state, from the search box or the map, to see who governs it, what runs through it and which states those lead to.</p>;
  const active = nodes.find((n) => n.id === on) ?? nodes.find((n) => n.to.length) ?? nodes[0];
  const href = active ? active.url ?? data.sources[active.source]!.url : "";
  const row = 42, h = Math.max(nodes.length * row, (active?.to.length ?? 0) * 26, 200) + 24;
  const yOf = (k: number) => (h - nodes.length * row) / 2 + k * row + row / 2;
  const to = active?.to ?? [], tyOf = (k: number) => (h - to.length * 26) / 2 + k * 26 + 13;
  const ay = active ? yOf(nodes.indexOf(active)) : h / 2;
  const curve = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}C${(x0 + x1) / 2} ${y0} ${(x0 + x1) / 2} ${y1} ${x1} ${y1}`;
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  const press = (f: () => void) => ({ role: "button" as const, tabIndex: 0, onClick: f, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f(); } } });
  return (
    <>
      <div className="ops-links">
        <svg viewBox={`0 0 760 ${h}`} role="group" aria-label={`What ${state.name} is linked to`}>
          {nodes.map((n, k) => <path key={n.id} d={curve(130, h / 2, 196, yOf(k))} className="ops-edge" data-on={n === active || undefined} />)}
          {to.map((s, k) => <path key={s} d={curve(566, ay, 610, tyOf(k))} className="ops-edge" data-on />)}
          <g><rect x="8" y={h / 2 - 22} width="122" height="44" rx="4" className="ops-core" /><text x="69" y={h / 2 + 4} textAnchor="middle" className="ops-coret">{cut(state.name, 17)}</text></g>
          {nodes.map((n, k) => (
            <g key={n.id} className="ops-node" data-on={n === active || undefined} aria-pressed={n === active} aria-label={`${KIND[n.kind]}: ${n.name}. ${n.detail}. Links to ${n.to.length} other states.`} {...press(() => setOn(n.id))}>
              <title>{`${n.name}. ${n.detail}`}</title>
              <rect x="196" y={yOf(k) - 18} width="370" height="36" rx="4" />
              <text x="208" y={yOf(k) - 4} className="ops-kind">{KIND[n.kind]}</text>
              <text x="208" y={yOf(k) + 11}>{cut(n.name, 50)}</text>
              {n.to.length > 0 && <text x="556" y={yOf(k) + 4} textAnchor="end" className="ops-kind">{n.to.length} more</text>}
            </g>
          ))}
          {to.map((s, k) => <g key={s} className="ops-node" aria-label={`Go to ${states.get(s)!.name}`} {...press(() => onPick(s))}><title>{states.get(s)!.name}</title><rect x="610" y={tyOf(k) - 11} width="144" height="22" rx="4" /><text x="620" y={tyOf(k) + 4}>{cut(states.get(s)!.name, 20)}</text></g>)}
        </svg>
      </div>
      {active && <div className="ops-ldetail"><h3>{active.name}</h3><p>{active.detail}. Source: <a href={href} {...(href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{data.sources[active.source]!.title}</a>.</p>
        <p className="ops-dim">A link is a recorded fact two states share. It says nothing about influence or cause. Corridors count a state only where a mapped node falls inside it, so a line that merely crosses is not listed.</p></div>}
    </>
  );
}

/* ── Table ── */

function TableView({ data, ind, sel, cmp, found, onPick, onIndicator }: { data: ConsoleData; ind: Indicator; sel: string | null; cmp: string | null; found: { match: Set<string> } | null; onPick: (s: string) => void; onIndicator: (i: string) => void }) {
  const [up, setUp] = useState(false);
  const cols = data.indicators.filter((i) => i.domain === ind.domain);
  const rows = data.states.filter((s) => !found || found.match.has(s.slug)).sort((a, b) => {
    const x = ind.values[a.slug]?.[0], y = ind.values[b.slug]?.[0];
    return x === undefined ? (y === undefined ? a.name.localeCompare(b.name) : 1) : y === undefined ? -1 : up ? x - y : y - x;
  });
  const csv = () => {
    const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const lines = [["State", ...data.indicators.map((i) => `${i.name} (${i.unit}, ${i.asOf}${i.derived ? ", derived" : ""})`)], ...data.states.map((s) => [s.name, ...data.indicators.map((i) => i.values[s.slug]?.[0] ?? "")]), ["Source", ...data.indicators.map((i) => data.sources[i.source]!.url)]];
    const url = URL.createObjectURL(new Blob([lines.map((l) => l.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "indian-states.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <div className="ops-tools"><span className="ops-dim">{ind.domain}: {rows.length} of {data.states.length} states and territories</span><button type="button" className="ops-btn" onClick={csv}>Download all {data.indicators.length} measures (CSV)</button></div>
      <div className="ops-table" tabIndex={0} role="region" aria-label="Table of states">
        <table>
          <thead><tr><th scope="col">State</th>{cols.map((c) => <th key={c.id} scope="col" aria-sort={c.id === ind.id ? (up ? "ascending" : "descending") : "none"}><button type="button" onClick={() => { if (c.id === ind.id) setUp(!up); else onIndicator(c.id); }}>{c.name}{c.id === ind.id ? (up ? " ↑" : " ↓") : ""}</button><small>{c.asOf}</small></th>)}</tr></thead>
          <tbody>{rows.map((s) => <tr key={s.slug} data-on={s.slug === sel ? "sel" : s.slug === cmp ? "cmp" : undefined}><th scope="row"><button type="button" onClick={() => onPick(s.slug)}>{s.name}</button></th>{cols.map((c) => { const v = c.values[s.slug]; return <td key={c.id} data-on={c.id === ind.id || undefined}>{v ? fmt(v[0], c.unit) : <span className="ops-dim" title={c.missing}>none</span>}</td>; })}</tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

/* ── Plot ── */

function PlotView({ data, ind, sel, cmp, found, onPick }: { data: ConsoleData; ind: Indicator; sel: string | null; cmp: string | null; found: { match: Set<string> } | null; onPick: (s: string) => void }) {
  const [yId, setY] = useState(ind.id === "school10" ? "stunting" : "school10");
  const [hot, setHot] = useState<string | null>(null);
  const y = data.indicators.find((i) => i.id === yId)!;
  const pts = data.states.flatMap((s) => { const a = ind.values[s.slug]?.[0], b = y.values[s.slug]?.[0]; return a === undefined || b === undefined ? [] : [{ s, a, b }]; });
  const W = 720, H = 500, L = 62, B = 50;
  const axis = (vs: number[]) => { const lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo || 1) * 0.06; return [lo >= 0 ? Math.max(0, lo - pad) : lo - pad, hi + pad] as const; };
  const [x0, x1] = axis(pts.map((p) => p.a)), [y0, y1] = axis(pts.map((p) => p.b));
  const px = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - 16), py = (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - B - 16);
  const ticks = (a: number, b: number) => {
    const raw = (b - a) / 5, p = 10 ** Math.floor(Math.log10(raw)), step = p * ([1, 2, 5, 10].find((m) => m * p >= raw) ?? 10);
    return Array.from({ length: 8 }, (_, k) => (Math.ceil(a / step) + k) * step).filter((t) => t <= b);
  };
  const named = (slug: string) => slug === sel || slug === cmp || slug === hot;
  return (
    <>
      <div className="ops-tools"><label>Against <select value={yId} onChange={(e) => setY(e.target.value)}>{DOMAINS.map((d) => <optgroup key={d} label={d}>{data.indicators.filter((i) => i.domain === d).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>)}</select></label></div>
      <div className="ops-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${ind.name} against ${y.name}, by state`}>
          {ticks(x0, x1).map((t) => <g key={`x${t}`}><line x1={px(t)} x2={px(t)} y1={16} y2={H - B} className="ops-gl" /><text x={px(t)} y={H - B + 18} textAnchor="middle">{fmt(Math.round(t * 10) / 10, ind.unit)}</text></g>)}
          {ticks(y0, y1).map((t) => <g key={`y${t}`}><line x1={L} x2={W - 16} y1={py(t)} y2={py(t)} className="ops-gl" /><text x={L - 8} y={py(t) + 4} textAnchor="end">{fmt(Math.round(t * 10) / 10, y.unit)}</text></g>)}
          <text x={(L + W) / 2} y={H - 8} textAnchor="middle" className="ops-an">{ind.name} →</text>
          <text transform={`translate(14 ${(H - B) / 2 + 8}) rotate(-90)`} textAnchor="middle" className="ops-an">{y.name} →</text>
          {[...pts].sort((a, b) => Number(named(a.s.slug)) - Number(named(b.s.slug))).map(({ s, a, b }) => (
            <g key={s.slug} role="button" tabIndex={0} aria-label={`${s.name}: ${fmt(a, ind.unit)} and ${fmt(b, y.unit)}`} className="ops-pt" data-on={s.slug === sel ? "sel" : s.slug === cmp ? "cmp" : undefined} data-dim={(found && !found.match.has(s.slug)) || undefined}
              onClick={() => onPick(s.slug)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(s.slug); } }} onPointerEnter={() => setHot(s.slug)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(s.slug)} onBlur={() => setHot(null)}>
              <circle cx={px(a)} cy={py(b)} r="14" fill="transparent" /><circle cx={px(a)} cy={py(b)} r={named(s.slug) ? 7 : 5} className="ops-dot" />
              {named(s.slug) && <text x={px(a) + (px(a) > W * 0.75 ? -12 : 12)} y={py(b) + 4} textAnchor={px(a) > W * 0.75 ? "end" : "start"} className="ops-ptl">{s.name}</text>}
            </g>
          ))}
        </svg>
      </div>
      <p className="ops-dim">{pts.length} of {data.states.length} have both figures; {ind.asOf} against {y.asOf}. Two measures moving together does not show that one causes the other.</p>
    </>
  );
}

/* ── Details panel ── */

function Governs({ state, data }: { state: ConsoleState; data: ConsoleData }) {
  const by = (k: Entity["kind"]) => data.entities.find((e) => e.kind === k && e.states.includes(state.slug));
  const cm = by("person"), party = by("party"), al = by("alliance"), src = data.sources.governs!;
  return (
    <p className="ops-gov">
      {cm ? <><b>{cm.name}</b>, {party?.name}{al ? ` (${al.name})` : ""}. {cm.detail}. </> : state.noLegislature ? <>No legislature: administered by the Union government. </> : <>No chief minister recorded in the source. </>}
      <a href={src.url} target="_blank" rel="noopener noreferrer">{src.publisher}, {longDate(src.accessed)}</a>
      {state.note && <span className="ops-dim"> {state.note}</span>}
    </p>
  );
}

function Strip({ ind, slug, cmp }: { ind: Indicator; slug: string; cmp: string | null }) {
  const vs = Object.entries(ind.values), xs = vs.map(([, v]) => v[0]), lo = Math.min(...xs), hi = Math.max(...xs);
  const x = (v: number) => 4 + (hi === lo ? 0.5 : (v - lo) / (hi - lo)) * 292;
  const own = ind.values[slug], o = cmp ? ind.values[cmp] : undefined;
  return (
    <svg viewBox="0 0 300 14" className="ops-strip" aria-hidden="true">
      <line x1="4" x2="296" y1="7" y2="7" />
      {vs.map(([s, v]) => <circle key={s} cx={x(v[0])} cy="7" r="2.2" />)}
      {o && <rect x={x(o[0]) - 3.5} y="3.5" width="7" height="7" className="ops-scmp" />}
      {own && <circle cx={x(own[0])} cy="7" r="5" className="ops-ssel" />}
    </svg>
  );
}

function Profile({ data, state, other, ind, onIndicator }: { data: ConsoleData; state: ConsoleState; other: ConsoleState | null; ind: Indicator; onIndicator: (i: string) => void }) {
  const { first, last } = useMemo(() => standouts(data, state.slug), [data, state.slug]);
  return (
    <div className="ops-profile">
      {(first.length > 0 || last.length > 0) && (
        <div className="ops-stand">
          {first.length > 0 && <p><b>Among the best three:</b> {first.map((i) => i.name.toLowerCase()).join("; ")}.</p>}
          {last.length > 0 && <p><b>Among the last three:</b> {last.map((i) => i.name.toLowerCase()).join("; ")}.</p>}
        </div>
      )}
      <p className="ops-dim">Each line places every state from lowest to highest. <span className="ops-key"><i /> {state.name}</span>{other && <span className="ops-key ops-key2"><i /> {other.name}</span>}</p>
      {DOMAINS.map((d) => (
        <section key={d}>
          <h3>{d}</h3>
          {data.indicators.filter((i) => i.domain === d).map((i) => {
            const v = i.values[state.slug], o = other ? i.values[other.slug] : undefined, r = rankOf(i, state.slug), c = changeOf(i, state.slug), good = improved(i, c);
            return (
              <button key={i.id} type="button" aria-pressed={i.id === ind.id} onClick={() => onIndicator(i.id)}>
                <span className="ops-pn">{i.name}</span>
                <span className="ops-pv">{v ? fmt(v[0], i.unit) : "No figure"}{other && <em>{o ? fmt(o[0], i.unit) : "No figure"}</em>}</span>
                {v ? <Strip ind={i} slug={state.slug} cmp={other?.slug ?? null} /> : <span className="ops-miss">{i.missing}</span>}
                {v && r && <span className="ops-pr">{i.dir === 0 ? `${r.rank} of ${r.of} by size` : `${r.rank} of ${r.of}, best first`}{c !== null && <span data-good={good ?? undefined}>{signed(c, i.unit)} since {i.prevAsOf}{good === null ? "" : good ? ", better" : ", worse"}</span>}</span>}
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function Flags({ flags, inds, states, named, onPick, empty }: { flags: Flag[]; inds: Map<string, Indicator>; states: Map<string, ConsoleState>; named?: boolean; onPick: (f: Flag) => void; empty: string }) {
  const [kind, setKind] = useState<FlagKind | "">("");
  const [all, setAll] = useState(false);
  const kinds = (Object.keys(FLAG_RULES) as FlagKind[]).filter((k) => flags.some((f) => f.kind === k));
  const list = flags.filter((f) => !kind || f.kind === kind);
  if (!flags.length) return <p className="ops-empty">{empty}</p>;
  const shown = all ? list : list.slice(0, 24);
  return (
    <div className="ops-flags">
      {kinds.length > 1 && <label>Show <select value={kind} onChange={(e) => { setKind(e.target.value as FlagKind | ""); setAll(false); }}><option value="">All ({flags.length})</option>{kinds.map((k) => <option key={k} value={k}>{FLAG_RULES[k].label} ({flags.filter((f) => f.kind === k).length})</option>)}</select></label>}
      {kind && <p className="ops-dim">{FLAG_RULES[kind].rule}</p>}
      <ul>
        {shown.map((f) => {
          const i = inds.get(f.indicator)!, v = i.values[f.slug]!;
          return <li key={`${f.kind}${f.slug}${f.indicator}`}><button type="button" onClick={() => onPick(f)} data-kind={f.kind === "better" ? "better" : "worse"}>
            <span className="ops-fk">{FLAG_RULES[f.kind].label}</span>
            {named && <b>{states.get(f.slug)!.name}</b>}
            <span>{i.name}: {fmt(v[1]!, i.unit)} → {fmt(v[0], i.unit)}</span>
            <span className="ops-dim">{i.prevAsOf} to {i.asOf}</span>
          </button></li>;
        })}
      </ul>
      {list.length > shown.length && <button type="button" className="ops-btn" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </div>
  );
}

function EventList({ data, slug }: { data: ConsoleData; slug: string }) {
  const mine = data.events.filter((e) => e.slug === slug);
  if (!mine.length) return <p className="ops-empty">No stored report has been placed here. The feeds follow defence, infrastructure and industry, so a quiet list is not a quiet state.</p>;
  return <ul className="ops-events">{mine.map((e) => <li key={e.id}><a href={e.url} target="_blank" rel="noopener noreferrer">{e.title}</a><span className="ops-dim">{longDate(e.date)} · {e.place} · {label(e.category)} · {e.outlet} · {e.status}</span></li>)}</ul>;
}
