/**
 * Charts for /entertainment, server-rendered SVG. Ranges are drawn as ranges:
 * where trackers disagree the bar ends in a whisker between the two figures,
 * and a film still in cinemas is drawn as unfinished.
 */
import type { Film, Estimate } from "@/lib/entertainment";

const r1 = (v: number) => Math.round(v * 10) / 10;
/** Crore, as the trackers give it: one decimal under ₹1,000 crore, so ₹131.5 is never rounded to ₹132. */
export const cr = (v: number) => (v >= 1000 ? Math.round(v).toLocaleString("en-IN") : v.toFixed(1).replace(/\.0$/, ""));
const range = (n: [number, number]) => (n[0] === n[1] ? `₹${cr(n[0])} cr` : `₹${cr(n[0])}–${cr(n[1])} cr`);

/** India net takings by film, biggest first. */
export function FilmLadder({ films }: { films: Film[] }) {
  const W = 760, L = 210, R = 150, RH = 46, T = 8;
  const max = Math.max(...films.map((f) => f.net[1]));
  const x = (v: number) => r1(L + (v / max) * (W - L - R));
  const H = T + films.length * RH + 22;
  return (
    <figure className="ent-fig ent-wide">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="India net box office by Marvel film">
        <defs>
          <pattern id="ent-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" className="ent-hatch-bg" /><line x1="0" y1="0" x2="0" y2="6" className="ent-hatch-ln" />
          </pattern>
        </defs>
        {[0, 100, 200, 300, 400, 500].filter((v) => v <= max).map((v) => (
          <g key={v}><line x1={x(v)} x2={x(v)} y1={T} y2={H - 18} className="ent-grid" /><text x={x(v)} y={H - 4} textAnchor="middle" className="ent-tick">₹{v}</text></g>
        ))}
        {films.map((f, i) => {
          const y = T + i * RH;
          const running = f.status === "running";
          return (
            <g key={f.id} transform={`translate(0,${y})`} className="ent-row">
              <text x={L - 12} y={18} textAnchor="end" className="ent-name">{f.title}</text>
              <text x={L - 12} y={33} textAnchor="end" className="ent-sub">{f.year} · {f.distributor}{running ? ` · ${f.days} days, running` : ""}</text>
              <rect x={L} y={9} width={Math.max(2, x(f.net[0]) - L)} height={22} rx={4} className={`ent-bar ent-d-${f.distributor.toLowerCase()}`} style={{ animationDelay: `${i * 0.08}s` }}>
                <title>{`${f.title}: ${range(f.net)} net in India${running ? ` after ${f.days} days` : ""}`}</title>
              </rect>
              {running && <rect x={x(f.net[0])} y={9} width={26} height={22} rx={4} fill="url(#ent-hatch)" className="ent-running"><title>Still in cinemas: this figure will rise</title></rect>}
              {f.net[1] > f.net[0] && <g className="ent-whisk"><line x1={x(f.net[0])} x2={x(f.net[1])} y1={20} y2={20} /><line x1={x(f.net[1])} x2={x(f.net[1])} y1={13} y2={27} /></g>}
              <text x={x(f.net[1]) + (running ? 32 : 8)} y={25} className="ent-val">{range(f.net)}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** Opening days, net. */
export function Openings({ rows }: { rows: Array<{ title: string; year: number; v: number; single?: boolean }> }) {
  const W = 420, H = 210, B = 46, T = 26;
  const max = Math.max(...rows.map((r) => r.v));
  const bw = 74, gap = (W - rows.length * bw) / (rows.length + 1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ent-fig" role="img" aria-label="Opening day, India net">
      {rows.map((r, i) => {
        const h = ((H - B - T) * r.v) / max, x0 = gap + i * (bw + gap);
        return (
          <g key={r.title}>
            <rect x={x0} y={H - B - h} width={bw} height={h} rx={6} className={`ent-col${i === rows.length - 1 ? " ent-col-hi" : ""}`} style={{ animationDelay: `${i * 0.12}s` }} />
            <text x={x0 + bw / 2} y={H - B - h - 8} textAnchor="middle" className="ent-val">₹{cr(r.v)}{r.single ? "*" : ""}</text>
            <text x={x0 + bw / 2} y={H - B + 16} textAnchor="middle" className="ent-name ent-sm">{r.title.replace(/^(Avengers|Spider-Man): /, "")}</text>
            <text x={x0 + bw / 2} y={H - B + 30} textAnchor="middle" className="ent-sub">{r.year}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Each year's box office, with Hollywood's slice. */
export function HollywoodShare({ points }: { points: Array<{ year: number; total: number; hollywood: number; share: number; approx?: boolean }> }) {
  const W = 420, L = 44, R = 12, RH = 52, T = 4;
  const max = Math.max(...points.map((p) => p.total));
  const x = (v: number) => r1(L + (v / max) * (W - L - R));
  const H = T + points.length * RH;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ent-fig" role="img" aria-label="India box office by year, Hollywood's share">
      {points.map((p, i) => (
        <g key={p.year} transform={`translate(0,${T + i * RH})`}>
          <text x={0} y={23} className="ent-name">{p.year}</text>
          <rect x={L} y={8} width={x(p.total) - L} height={22} rx={4} className="ent-total" />
          <rect x={L} y={8} width={x(p.hollywood) - L} height={22} rx={4} className="ent-hw" style={{ animationDelay: `${i * 0.1}s` }} />
          <text x={x(p.hollywood) + 6} y={24} className="ent-val ent-sm">{p.share}% · {p.approx ? "≈" : ""}₹{p.hollywood.toLocaleString("en-IN")} cr</text>
          <text x={x(p.total)} y={44} textAnchor="end" className="ent-sub">of ₹{p.total.toLocaleString("en-IN")} cr</text>
        </g>
      ))}
    </svg>
  );
}

const LANG_CLS: Record<string, string> = { English: "ent-l-en", Hindi: "ent-l-hi", Tamil: "ent-l-ta", Telugu: "ent-l-te" };

/** Takings by language, as shares of one film's total. */
export function LanguageSplit({ rows }: { rows: Array<{ film: string; total: number; shares: Record<string, number> }> }) {
  return (
    <div className="ent-langs">
      {rows.map((r) => (
        <div key={r.film} className="ent-lang">
          <p className="ent-langname">{r.film} <span className="ent-muted">· ₹{cr(r.total)} cr net</span></p>
          <div className="ent-stack" role="img" aria-label={`${r.film}: ${Object.entries(r.shares).map(([k, v]) => `${k} ${Math.round(v)}%`).join(", ")}`}>
            {Object.entries(r.shares).map(([k, v]) => <i key={k} className={LANG_CLS[k]} style={{ width: `${v}%` }} title={`${k}: ${v.toFixed(1)}%`}>{v >= 9 ? `${k} ${Math.round(v)}%` : ""}</i>)}
          </div>
        </div>
      ))}
      <p className="ent-legend">{Object.entries(LANG_CLS).map(([k, c]) => <span key={k}><i className={c} /> {k}</span>)}</p>
    </div>
  );
}

/** Revenue by financial year, for the companies that file it. */
export function RevenueBars({ companies }: { companies: Array<{ name: string; points: Array<{ fy: string; revenue: number; profit?: number }> }> }) {
  const rows = companies.flatMap((c) => c.points.map((p) => ({ c: c.name, ...p })));
  const W = 420, L = 150, R = 70, RH = 30, T = 4;
  const max = Math.max(...rows.map((r) => r.revenue));
  const x = (v: number) => r1(L + (v / max) * (W - L - R));
  return (
    <svg viewBox={`0 0 ${W} ${T + rows.length * RH + 4}`} className="ent-fig" role="img" aria-label="Revenue by financial year">
      {rows.map((r, i) => (
        <g key={`${r.c}-${r.fy}`} transform={`translate(0,${T + i * RH})`}>
          <text x={L - 10} y={18} textAnchor="end" className="ent-name ent-sm">{r.c} {r.fy}</text>
          <rect x={L} y={5} width={x(r.revenue) - L} height={18} rx={4} className={r.c === companies[0]!.name ? "ent-rev" : "ent-rev2"} style={{ animationDelay: `${i * 0.08}s` }} />
          <text x={x(r.revenue) + 6} y={19} className="ent-val ent-sm">₹{r.revenue} cr</text>
        </g>
      ))}
    </svg>
  );
}

/** Comic Con India's footfall, a season at a time. */
export function Footfall({ rows }: { rows: Array<{ label: string; v: number; note: string }> }) {
  const W = 420, L = 132, R = 80, RH = 40;
  const max = Math.max(...rows.map((r) => r.v));
  const x = (v: number) => r1(L + (v / max) * (W - L - R));
  return (
    <svg viewBox={`0 0 ${W} ${rows.length * RH + 6}`} className="ent-fig" role="img" aria-label="Comic Con India footfall">
      {rows.map((r, i) => (
        <g key={r.label} transform={`translate(0,${i * RH})`}>
          <text x={L - 10} y={18} textAnchor="end" className="ent-name ent-sm">{r.label}</text>
          <text x={L - 10} y={31} textAnchor="end" className="ent-sub">{r.note}</text>
          <rect x={L} y={6} width={x(r.v) - L} height={20} rx={4} className="ent-comic" style={{ animationDelay: `${i * 0.1}s` }} />
          <text x={x(r.v) + 6} y={21} className="ent-val ent-sm">{r.v >= 100000 ? `${(r.v / 100000).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh` : r.v.toLocaleString("en-IN")}</text>
        </g>
      ))}
    </svg>
  );
}

/** Every market-research estimate for a market, as dots on one line: the spread is the point. */
export function EstimateSpread({ groups }: { groups: Array<{ market: string; rows: Estimate[]; low: number; high: number; ratio: number }> }) {
  const W = 760, L = 120, R = 30, RH = 66, T = 10;
  const max = Math.max(...groups.map((g) => g.high)) * 1.08;
  const x = (v: number) => r1(L + (v / max) * (W - L - R));
  const H = T + groups.length * RH + 20;
  return (
    <figure className="ent-fig ent-wide">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Market-size estimates for India, by firm">
        {[0, 500, 1000, 1500, 2000].filter((v) => v <= max).map((v) => <g key={v}><line x1={x(v)} x2={x(v)} y1={T} y2={H - 18} className="ent-grid" /><text x={x(v)} y={H - 4} textAnchor="middle" className="ent-tick">${v >= 1000 ? `${v / 1000} bn` : `${v} m`}</text></g>)}
        {groups.map((g, i) => {
          const y = T + i * RH + 26;
          return (
            <g key={g.market}>
              <text x={L - 12} y={y + 4} textAnchor="end" className="ent-name">{g.market}</text>
              {g.rows.length > 1 && <line x1={x(g.low)} x2={x(g.high)} y1={y} y2={y} className="ent-spreadln" />}
              {g.rows.map((r, j) => (
                <g key={r.firm}>
                  <circle cx={x(r.usdM)} cy={y} r={7} className="ent-est"><title>{`${r.firm}, ${r.year}: $${r.usdM.toLocaleString("en-IN")} m`}</title></circle>
                  <text x={x(r.usdM)} y={y + (j % 2 ? 22 : -12)} textAnchor="middle" className="ent-sub">{r.firm.replace(/ \(.*\)$/, "")} {r.year}</text>
                </g>
              ))}
              {g.ratio > 1.2 && <text x={(x(g.low) + x(g.high)) / 2} y={y - 12} textAnchor="middle" className="ent-val ent-sm">{g.ratio.toFixed(1)}× apart</text>}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
