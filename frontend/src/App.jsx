import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { api } from "./api.js";
import { defaultWorkload, parseWorkloadDescription, presets } from "./presets.js";
import { cloudwiseConfig } from "../../config/cloudwise.config.js";

const money = (amount) => `₹${Number(amount).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

function Header() {
  return (
    <header className="topbar">
      <Link to="/" className="brand"><span className="brand-mark">C</span> CloudWise</Link>
      <nav>
        <NavLink to="/" end>Dashboard</NavLink>
        <NavLink to="/how-we-decide">How we decide</NavLink>
        <NavLink to="/compare">Compare</NavLink>
      </nav>
      <span className="hackathon-tag">ABES CLOUD HACKATHON · 2026</span>
    </header>
  );
}

function App() {
  return (
    <div className="app-shell">
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/how-we-decide" element={<HowWeDecide />} />
          <Route path="/scenario/:id" element={<ScenarioPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="*" element={<main className="page"><h1>Page not found</h1><Link to="/">Back to dashboard</Link></main>} />
        </Routes>
      </main>
      <footer>CloudWise · Fundamental Cloud Computing 25VA302 · Problem 2</footer>
    </div>
  );
}

function Dashboard() {
  const [input, setInput] = useState(defaultWorkload);
  const [name, setName] = useState("My cloud scenario");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const update = (key, value) => setInput((current) => ({ ...current, [key]: value }));
  const setCurve = (index, value) => {
    const rps = [...input.rps];
    rps[index] = Number(value);
    update("rps", rps);
  };

  async function estimate() {
    setBusy(true);
    setError("");
    try {
      setResult(await api("/api/estimate", { method: "POST", body: JSON.stringify(input) }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveScenario() {
    setBusy(true);
    setError("");
    try {
      const saved = await api("/api/scenarios", {
        method: "POST",
        body: JSON.stringify({ ...input, name }),
      });
      navigate(`/scenario/${saved.id}`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page dashboard">
      <section className="hero">
        <div>
          <div className="eyebrow"><span className="status-dot" /> CLOUD PLANNING, MADE CLEAR</div>
          <h1>Make your next<br /><span>cloud move</span> with confidence.</h1>
          <p>Model a real workload. See the cost, the scaling behavior, and the trade-offs before you deploy.</p>
        </div>
        <div className="hero-aside">        <div className="hero-spark">↗</div><span>{cloudwiseConfig.hoursPerMonth}-hour cost view</span><strong>One clear answer.</strong><Link to="/how-we-decide">Explore our methodology ↗</Link></div>
      </section>

      <section className="workspace-grid">
        <div className="panel workload-panel">
          <div className="panel-heading"><div><span className="step">01</span><h2>Shape your workload</h2></div><span className="quiet-label">24-HOUR PROFILE</span></div>
          <div className="preset-row">
            {Object.entries(presets).map(([label, preset]) => (
              <button className="preset-button" key={label} onClick={() => setInput({ ...preset, rps: [...preset.rps] })}>
                <span>{label === "College ERP" ? "▦" : "◈"}</span> Use {label}
              </button>
            ))}
          </div>
          <label className="field-label" htmlFor="description">Describe it in plain English <span className="optional">optional · local parser</span></label>
          <div className="parser-row">
            <input id="description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="e.g. Food delivery, 2,000 users, 300 GB storage" />
            <button className="button subtle" onClick={() => setInput(parseWorkloadDescription(description, input))}>Apply</button>
          </div>
          <div className="input-grid">
            <NumberField label="Active users" value={input.users} suffix="users" onChange={(value) => update("users", value)} />
            <NumberField label="Storage" value={input.storageGb} suffix="GB" onChange={(value) => update("storageGb", value)} />
            <NumberField label="Monthly transfer out" value={input.transferOutGb} suffix="GB" onChange={(value) => update("transferOutGb", value)} />
            <div className="name-field"><label htmlFor="scenario-name">Scenario name</label><input id="scenario-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} /></div>
          </div>
          <div className="curve-heading"><div><h3>Requests per second</h3><span>Set the expected request rate for each hour.</span></div><span>RPS</span></div>
          <div className="curve-grid">
            {input.rps.map((value, hour) => (
              <label className="hour-cell" key={hour}>
                <span>{String(hour).padStart(2, "0")}</span>
                <input aria-label={`${hour}:00 requests per second`} type="number" min="0" step="1" value={value} onChange={(event) => setCurve(hour, event.target.value)} />
              </label>
            ))}
          </div>
          <div className="toggle-row">
            <Toggle checked={input.osLevelControl} onChange={(value) => update("osLevelControl", value)} label="I need OS-level control" hint="Root access, custom runtimes, or kernel settings" />
            <Toggle checked={input.onCampusData} onChange={(value) => update("onCampusData", value)} label="Data must stay on campus" hint="Sensitive systems or residency requirements" />
          </div>
          <div className="action-row">
            <button className="button primary" onClick={estimate} disabled={busy}>{busy ? "Working…" : "Run cloud estimate"} <span>→</span></button>
            {result && <button className="button outline" onClick={saveScenario} disabled={busy}>Save & share scenario</button>}
          </div>
          {error && <div className="error-box" role="alert">{error}</div>}
        </div>

        <section className="results-column" aria-live="polite">
          {!result ? <div className="empty-result panel"><div className="empty-icon">✳</div><span className="eyebrow">YOUR CLOUD PLAN</span><h2>Your recommendation<br />will appear here.</h2><p>Enter a workload profile and run an estimate to compare cost, fit, and elasticity.</p><div className="empty-rule"><span>01</span><span>Model the workload</span><span>02</span><span>Compare your options</span></div></div> : <ResultView result={result} />}
        </section>
      </section>
    </div>
  );
}

function NumberField({ label, value, suffix, onChange }) {
  return <label className="number-field"><span>{label}</span><div><input type="number" min="0" step="1" value={value} onChange={(event) => onChange(Number(event.target.value))} /><small>{suffix}</small></div></label>;
}

function Toggle({ checked, onChange, label, hint }) {
  return <label className="toggle-control"><span><strong>{label}</strong><small>{hint}</small></span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><i /></label>;
}

function ResultView({ result }) {
  const recommendation = result.recommendation;
  return <>
    <section className="recommendation panel">
      <div className="recommend-top"><span className="eyebrow">RECOMMENDED FIT</span><span className="confidence"><span /> INPUT-DRIVEN</span></div>
      <h2>{recommendation.serviceModel}<span> + </span>{recommendation.deploymentModel}</h2>
      <ul>{recommendation.rationale.map((reason) => <li key={reason}>{reason}</li>)}</ul>
      <Link to="/how-we-decide" className="text-link">See every decision rule ↗</Link>
    </section>
    <CostChart data={result.costBreakdown.options} />
    <ElasticityChart data={result.elasticity} />
    <section className="bonus-grid">
      <div className="mini-card"><span className="eyebrow">ON-PREM BREAK-EVEN</span><strong>{result.bonuses.breakEven.monthOnPremBeatsCloud ? `Month ${result.bonuses.breakEven.monthOnPremBeatsCloud}` : "Not reached"}</strong><p>{result.bonuses.breakEven.interpretation}</p></div>
      <div className="mini-card"><span className="eyebrow">RESERVED MIX OPTIMIZER</span><strong>{result.bonuses.reservedMix.reservedBaseInstances} reserved + {result.bonuses.reservedMix.onDemandPeakInstances} on-demand</strong><p>{result.bonuses.reservedMix.tier} tier · {money(result.bonuses.reservedMix.monthlyCompute)} monthly compute</p></div>
    </section>
    <button className="button outline print-button" onClick={() => window.print()}>Print / save PDF report</button>
  </>;
}

function CostChart({ data }) {
  const max = Math.max(...data.map((option) => option.total), 1);
  return <section className="panel chart-panel">
    <div className="panel-heading"><div><span className="step">02</span><h2>{cloudwiseConfig.daysPerMonth}-day cost snapshot</h2></div><span className="quiet-label">INR · {cloudwiseConfig.hoursPerMonth} HOURS</span></div>
    <div className="cost-legend"><span><i className="compute" />Compute</span><span><i className="storage" />Storage</span><span><i className="transfer" />Transfer out</span></div>
    <div className="cost-chart">
      {data.map((option) => <div className="cost-column" key={option.id}>
        <strong>{money(option.total)}</strong>
        <div className="stack" title={`${option.detail}: ${money(option.total)}`}>
          <i className="compute" style={{ height: `${Math.max(1, option.compute / max * 100)}%` }} />
          <i className="storage" style={{ height: `${option.storage / max * 100}%` }} />
          <i className="transfer" style={{ height: `${option.transfer / max * 100}%` }} />
        </div>
        <span>{option.label}</span>
        <small>{option.detail}</small>
      </div>)}
    </div>
  </section>;
}

function ElasticityChart({ data }) {
  const maxInstances = Math.max(...data.hours.map((hour) => Math.max(hour.neededInstances, data.fixedPeakInstances)), 1);
  const width = 620;
  const height = 152;
  const finalHour = cloudwiseConfig.hoursPerDay - 1;
  const x = (index) => (index / finalHour) * width;
  const y = (value) => height - (value / maxInstances) * (height - 12) - 4;
  const ticks = Array.from({ length: 5 }, (_, index) =>
    Math.round((index * finalHour) / 4),
  );
  const needed = data.hours.map((hour) => `${x(hour.hour)},${y(hour.neededInstances)}`).join(" ");
  const active = data.hours.map((hour) => `${x(hour.hour)},${y(hour.activeInstances)}`).join(" ");
  return <section className="panel chart-panel elasticity-panel">
    <div className="panel-heading"><div><span className="step">03</span><h2>Elasticity over {cloudwiseConfig.hoursPerDay} hours</h2></div><span className="quiet-label">SCALE-UP DELAY: {cloudwiseConfig.scaleUpDelayHours} HOUR(S)</span></div>
    <div className="elasticity-legend"><span><i className="line-needed" />Needed instances</span><span><i className="line-active" />Active instances</span><span><i className="line-peak" />Fixed peak</span><span><i className="breach-dot" />SLA breach</span></div>
    <div className="elasticity-svg-wrap"><svg viewBox={`0 0 ${width} ${height + 24}`} role="img" aria-label="Hourly needed and active instances chart">
      {[0, 1, 2, 3].map((line) => <line key={line} x1="0" x2={width} y1={line * (height / 3)} y2={line * (height / 3)} className="grid-line" />)}
      <line x1="0" x2={width} y1={y(data.fixedPeakInstances)} y2={y(data.fixedPeakInstances)} className="peak-line" />
      <polyline points={needed} className="needed-line" />
      <polyline points={active} className="active-line" />
      {data.hours.filter((hour) => hour.slaBreach).map((hour) => <circle key={hour.hour} cx={x(hour.hour)} cy={y(hour.activeInstances)} r="4" className="breach-point"><title>{hour.hour}:00 SLA breach</title></circle>)}
      {ticks.map((hour) => <text key={hour} x={x(hour)} y={height + 18} textAnchor={hour === 0 ? "start" : hour === finalHour ? "end" : "middle"} className="axis-label">{String(hour).padStart(2, "0")}:00</text>)}
    </svg></div>
    <div className="metric-row">
      <Metric label="Fixed-peak capacity" value={`${data.fixedPeakInstances} instances`} />
      <Metric label="Over-provisioning waste" value={`${data.overProvisioningWastePercent.toFixed(1)}%`} />
      <Metric label="Savings vs fixed peak" value={`${data.savingsVsFixedPeakPercent.toFixed(1)}%`} />
      <Metric label="SLA breach hours" value={`${data.slaBreachHours} hours`} danger={data.slaBreachHours > 0} />
    </div>
  </section>;
}

function Metric({ label, value, danger }) {
  return <div className="metric"><span>{label}</span><strong className={danger ? "danger" : ""}>{value}</strong></div>;
}

function HowWeDecide() {
  return <div className="page content-page">
    <div className="eyebrow">TRANSPARENT BY DESIGN</div><h1>How we decide.</h1><p className="lede">Every recommendation is derived from your workload inputs and the ABES Cloud rate card—no hidden scoring model.</p>
    <div className="rule-section"><span className="step">01</span><div><h2>Service models</h2><div className="rule-grid">
      <Rule title="IaaS" text={`Recommended when OS-level control is required. Choose a Small, Medium, or Large VM tier based on the peak request rate and ${cloudwiseConfig.targetUtilization * 100}% target utilization.`} />
      <Rule title="PaaS" text={`Recommended for a bursty workload (peak RPS is at least 2× its ${cloudwiseConfig.hoursPerDay}-hour average) when OS-level control is not required.`} />
      <Rule title="SaaS" text="Recommended for a relatively steady workload when OS-level control is not required; it has the lowest operations burden." />
    </div></div></div>
    <div className="rule-section"><span className="step">02</span><div><h2>Deployment models</h2><div className="rule-grid">
      <Rule title="Public cloud" text="Default when no on-campus data constraint is selected; it is the simplest deployment to provision and scale." />
      <Rule title="Hybrid cloud" text="Recommended when data must stay on campus, retaining sensitive systems locally while allowing cloud capacity for other workloads." />
      <Rule title="Private / community" text="Consider when policy requires dedicated infrastructure or a shared institutional environment. These are comparison choices, not automatic recommendations in this estimator." />
    </div></div></div>
    <div className="rule-section"><span className="step">03</span><div><h2>Calculation & billing rules</h2><ul className="decisions-list">
      <li><b>Capacity required:</b> max({cloudwiseConfig.minInstances}, ceil(hourly RPS ÷ (instance capacity × {cloudwiseConfig.targetUtilization * 100}% target utilization))).</li>
      <li><b>Scale-up delay:</b> the current hour serves with active instances; changed capacity applies after {cloudwiseConfig.scaleUpDelayHours} hour(s). SLA breach means active instances × nominal capacity is below current RPS.</li>
      <li><b>Monthly comparison:</b> {cloudwiseConfig.daysPerMonth} days / {cloudwiseConfig.hoursPerMonth} hours; compute, storage, and outbound transfer are shown separately for each model.</li>
      <li><b>Reserved IaaS:</b> fixed peak instances are reserved for all {cloudwiseConfig.hoursPerMonth} hours with a {cloudwiseConfig.iaas.reservedDiscount * 100}% compute discount.</li>
      <li><b>On-premise:</b> VM purchase cost is amortized over {cloudwiseConfig.onPrem.amortizationMonths} months, plus monthly power and upkeep. The separate break-even view compares cloud monthly cost with upfront purchase and monthly operating cost.</li>
      <li><b>Elasticity:</b> waste is unused provisioned capacity as a share of provisioned capacity; savings compare scheduled elastic instance-hours with fixed-peak instance-hours.</li>
    </ul></div></div>
    <Link to="/" className="button primary">Model a workload →</Link>
  </div>;
}

function Rule({ title, text }) {
  return <article className="rule-card"><h3>{title}</h3><p>{text}</p></article>;
}

function ScenarioPage() {
  const { id } = useParams();
  const [scenario, setScenario] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api(`/api/scenarios/${id}`).then(setScenario).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
  }, [id]);
  if (loading) return <div className="page"><p>Loading saved scenario…</p></div>;
  if (error) return <div className="page"><div className="error-box">{error}</div><Link to="/">Return to dashboard</Link></div>;
  return <div className="page content-page scenario-page">
    <Link to="/" className="back-link">← Back to dashboard</Link>
    <div className="eyebrow">SHAREABLE SCENARIO · {new Date(scenario.created_at).toLocaleString()}</div>
    <h1>{scenario.name}</h1>
    <div className="scenario-meta"><span>{scenario.input_json.users.toLocaleString()} users</span><span>{scenario.input_json.storageGb} GB storage</span><span>{scenario.input_json.transferOutGb} GB transfer out</span></div>
    <ResultView result={scenario.result_json} />
    <div className="print-only"><pre>{JSON.stringify(scenario.input_json, null, 2)}</pre></div>
  </div>;
}

function ComparePage() {
  const [scenarios, setScenarios] = useState([]);
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api("/api/scenarios").then(setScenarios).catch((requestError) => setError(requestError.message)).finally(() => setLoading(false));
  }, []);
  async function compare() {
    setError("");
    try {
      const selected = await Promise.all([first, second].map((id) => api(`/api/scenarios/${id}`)));
      setRecords(selected);
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  return <div className="page content-page">
    <div className="eyebrow">SIDE-BY-SIDE</div><h1>Compare scenarios.</h1><p className="lede">Choose any two saved workload profiles to compare their recommendations, cost, and elasticity.</p>
    {loading ? <p>Loading scenarios…</p> : scenarios.length < 2 ? <>{error && <div className="error-box" role="alert">{error}</div>}<div className="empty-result panel"><h2>Save two scenarios to compare.</h2><p>Scenarios are stored in your configured Neon database and can be reopened by their shareable URL.</p><Link className="button primary" to="/">Create a scenario →</Link></div></> : <>
      <div className="compare-controls panel"><ScenarioSelect label="Scenario A" value={first} options={scenarios} onChange={setFirst} /><ScenarioSelect label="Scenario B" value={second} options={scenarios} onChange={setSecond} /><button className="button primary" onClick={compare} disabled={!first || !second || first === second}>Compare →</button></div>
      {error && <div className="error-box">{error}</div>}
      {records.length === 2 && <div className="compare-grid">{records.map((record) => <article className="panel compare-card" key={record.id}>
        <div className="eyebrow">{record.name}</div><h2>{record.result_json.recommendation.serviceModel}</h2><p>{record.result_json.recommendation.deploymentModel}</p>
        <div className="compare-stat"><span>Cheapest monthly option</span><b>{money(Math.min(...record.result_json.costBreakdown.options.map((option) => option.total)))}</b></div>
        <div className="compare-stat"><span>SLA breach hours</span><b>{record.result_json.elasticity.slaBreachHours}</b></div>
        <div className="compare-stat"><span>Waste</span><b>{record.result_json.elasticity.overProvisioningWastePercent.toFixed(1)}%</b></div>
        <Link to={`/scenario/${record.id}`} className="text-link">Open scenario ↗</Link>
      </article>)}</div>}
    </>}
  </div>;
}

function ScenarioSelect({ label, value, options, onChange }) {
  return <label className="scenario-select">{label}<select value={value} onChange={(event) => onChange(event.target.value)}><option value="">Select a saved scenario</option>{options.map((option) => <option value={option.id} key={option.id}>{option.name} · {new Date(option.created_at).toLocaleDateString()}</option>)}</select></label>;
}

export default App;
