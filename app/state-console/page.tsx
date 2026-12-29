import { StateConsole } from "@/components/state-console/StateConsole";
import { FLAG_RULES, flagsOf, loadConsole, type FlagKind } from "@/lib/state-console";

export const metadata = {
  title: "State console",
  description: "Every state-level record this site holds on one screen: 36 states and Union Territories by health, schooling, money, infrastructure, public order and elections, with who governs, what links them and which figures moved. Every number sourced.",
};

export default function StateConsolePage() {
  const data = loadConsole();
  const flags = flagsOf(data);
  const used = Object.values(data.sources).filter((s) => s.id !== "map");
  return (
    <div className="ops-page">
      <header className="ops-intro">
        <h1>State console</h1>
        <p>Pick a state, a measure or a question, and the map, links, table and plot all follow. {data.states.length} states and Union Territories, {data.indicators.length} measures, {data.events.length} placed reports.</p>
      </header>
      <StateConsole data={data} />

      <div className="ops-notes">
        <section>
          <h2>What raises a flag</h2>
          <p>Flags are fixed rules run over published figures, and this site chose the thresholds. They mark movement, not blame. {flags.length} are raised now.</p>
          <dl>{(Object.keys(FLAG_RULES) as FlagKind[]).map((k) => <div key={k}><dt>{FLAG_RULES[k].label} <span>{flags.filter((f) => f.kind === k).length}</span></dt><dd>{FLAG_RULES[k].rule}</dd></div>)}</dl>
        </section>
        <section>
          <h2>What this cannot tell you</h2>
          <ul>
            <li>There is no overall score or ranking of states. Adding these measures together would need weights, and the weights would be an opinion.</li>
            <li>Nothing here is a census count after 2011. Populations are projections, so every per-person figure rests on one.</li>
            <li>State income is missing: this site holds no sourced series for it yet.</li>
            <li>Survey figures carry sampling error. Lakshadweep, Ladakh and the Andamans can move several points by chance.</li>
            <li>Manipur was not surveyed in NFHS-6, so its health and women’s measures are blank rather than carried forward.</li>
            <li>Rioting and conflict figures count what police registered and what the press reported.</li>
            {data.eventsWithheld > 0 && <li>{data.eventsWithheld} stored {data.eventsWithheld === 1 ? "report is" : "reports are"} left out because the date in the link disagrees with the stored date by more than a week.</li>}
          </ul>
        </section>
        <section className="ops-src">
          <h2>Sources and how old they are</h2>
          <div className="ops-table" tabIndex={0} role="region" aria-label="Sources"><table>
            <thead><tr><th scope="col">Source</th><th scope="col">Used for</th><th scope="col">Describes</th><th scope="col">Last read</th></tr></thead>
            <tbody>{used.map((s) => {
              const n = data.indicators.filter((i) => i.source === s.id).map((i) => i.name);
              return <tr key={s.id}><th scope="row"><a href={s.url} {...(s.url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{s.publisher}</a><small>{s.title}</small></th><td>{n.length ? n.join("; ") : s.id === "governs" ? "Who governs" : "Links"}</td><td>{s.asOf || "Various"}</td><td>{s.accessed || "—"}</td></tr>;
            })}</tbody>
          </table></div>
        </section>
      </div>
    </div>
  );
}
