import { useMemo, useState } from "react";
import { api } from "../api";
import { MONTH_NAMES, fmt, int, shortDate, ts } from "../format";
import { useApi, useLocation2 } from "../hooks";
import { Async, BarRows, Card, Chip, Foot, Fold, Tile, TitleBlock } from "../components/ui";
import { ACTUAL_COLOR, PREDICTED_COLOR, PredictionControls, type PredictionView } from "../components/PredictionControls";
import { ModelComparison } from "../components/ModelComparison";
import type { ComparisonDisplay } from "../components/ModelComparisonBars";
import { ColumnBars, LineChart, Scatter, dateTicks, type Pt, type Series } from "../components/charts";
import { EvaluationToolbar, type EvaluationSection } from "../components/EvaluationToolbar";
import { WeeklyModel } from "../components/WeeklyModel";
import type { HorizonScores, Metrics, PredictionPoint } from "../types";

const daysAhead = (h: number) => (h === 1 ? "1 day ahead" : `${h} days ahead`);

function Tiles({ m }: { m: Metrics }) {
  const s = m.overall.testLocation ?? m.overall.test;
  const cb = s.catboost, base = s.persistence;
  const imp = 100 * (base.rmse - cb.rmse) / base.rmse;
  const cov = m.horizons.find((x) => x.horizon === m.horizon)?.coverage;
  return (
    <section className="row16" aria-label="CatBoost test scores">
      <Tile label="Average miss (MAE)" value={fmt(cb.mae, 2)} unit="µg/m³" note={`How far off the forecast is on average, ${m.scope}, ${daysAhead(m.horizon)}`} />
      <Tile label="Inside the likely range" value={cov == null ? "n/a" : `${Math.round(cov * 100)}%`} note={`Target ${Math.round(m.interval.level * 100)}% of test days`} />
      <Tile hl label="Improvement over baseline" value={`${fmt(imp)}%`} unit="lower RMSE" note={`Baseline (same as today) RMSE ${fmt(base.rmse, 2)}`} />
    </section>
  );
}

const LINES = [
  { key: "catboost", label: "CatBoost", color: "#0E6B63", width: 2.8, dashed: false },
  { key: "persistence", label: "Same as today", color: "#9A6FB0", width: 2, dashed: false },
  { key: "climatology", label: "Usual level for the month", color: "#5B8DB8", width: 2, dashed: true },
] as const;

/** How the average miss grows with days ahead, against the two simple baselines. */
function ErrorByDays({ rows, h, setH, scope }: { rows: HorizonScores[]; h: number; setH: (h: number) => void; scope: string }) {
  if (!rows.length) return null;
  const sel = rows.find((r) => r.horizon === h) ?? rows[0];
  const gain = (r: HorizonScores) => 100 * (r.climatology.mae - r.catboost.mae) / r.climatology.mae;
  const flat = rows.find((r) => gain(r) < 5);
  return (
    <Card title="Error by days ahead" id="hz-h" how="Lower is better. Each dot is how far off the forecast is on average (in µg/m³) for that many days ahead. The teal line is our model and the other lines are simple guesses (repeat today, or use the usual level for the month). When teal is below the others, the model is adding value. Forecasts get harder the further ahead you go." chip={<Chip kind="real">Test 2024–2025</Chip>} flex="1 1 100%"
      hint={`Average miss (MAE, µg/m³) for ${scope}. Each day ahead is a separate model, scored on days it never saw. Select a row to focus the page on it.`}>
      <div className="legend">
        {LINES.map((l) => (
          <span key={l.key}><svg width="24" height="12" aria-hidden="true"><path d="M0 6h24" stroke={l.color} strokeWidth="2.4" strokeDasharray={l.dashed ? "5 3" : undefined} /></svg>{l.label}</span>
        ))}
      </div>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: "3 1 480px", minWidth: 0 }}>
          <LineChart label={`Average miss by days ahead for ${scope}. ${rows.map((r) => `Day ${r.horizon}: CatBoost ${fmt(r.catboost.mae, 2)}, same as today ${fmt(r.persistence.mae, 2)}, usual level ${fmt(r.climatology.mae, 2)}`).join("; ")}`}
            series={LINES.map((l) => ({ name: l.label, color: l.color, width: l.width, dashed: l.dashed, dots: true, points: rows.map((r) => ({ x: r.horizon, y: r[l.key].mae })) }))}
            xDomain={[0.7, rows[rows.length - 1].horizon + 0.3]} xTicks={rows.map((r) => ({ x: r.horizon, label: `Day ${r.horizon}` }))}
            mark={{ x: sel.horizon, y: sel.catboost.mae, text: fmt(sel.catboost.mae, 2) }} />
        </div>
        <div className="tablewrap" style={{ flex: "2 1 340px" }}>
          <table aria-labelledby="hz-h">
            <thead><tr><th>Day</th><th>CatBoost</th><th>Same as today</th><th>Usual level</th><th>In range</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.horizon} className={`click${r.horizon === h ? " hl" : ""}`} tabIndex={0} onClick={() => setH(r.horizon)} onKeyDown={(e) => e.key === "Enter" && setH(r.horizon)}>
                <td style={{ fontWeight: 500 }}>Day {r.horizon}</td><td className="m">{fmt(r.catboost.mae, 2)}</td>
                <td className="m" style={{ color: "var(--muted)" }}>{fmt(r.persistence.mae, 2)}</td><td className="m" style={{ color: "var(--muted)" }}>{fmt(r.climatology.mae, 2)}</td>
                <td className="m">{Math.round(r.coverage * 100)}%</td></tr>))}</tbody>
          </table>
        </div>
      </div>
      <p style={{ fontSize: 15, lineHeight: 1.5 }}>
        {rows.every((r) => r.catboost.mae < r.persistence.mae) ? "CatBoost beats “same as today” at every day ahead. " : ""}{flat
          ? `From day ${flat.horizon} on, it is within 5% of simply using the usual level for that month, so later days add little beyond the seasonal pattern.`
          : `It also stays at least 5% better than the usual level for the month through day ${rows[rows.length - 1].horizon}.`}
      </p>
    </Card>
  );
}

const DAY = 86_400_000;

/** Split a daily series wherever a day is missing, so gaps show as breaks instead of straight lines. */
function segments(pts: PredictionPoint[], key: "actual" | "predicted") {
  const out: Pt[][] = [];
  let prev = -Infinity;
  for (const q of pts) {
    const x = ts(q.targetDate);
    if (x - prev > DAY) out.push([]);
    out[out.length - 1].push({ x, y: q[key] });
    prev = x;
  }
  return out;
}

function ActualVsPredicted({ pts, city, h }: { pts: PredictionPoint[]; city: string; h: number }) {
  const years = useMemo(() => [...new Set(pts.map((q) => Number(q.targetDate.slice(0, 4))))].sort(), [pts]);
  const [year, setYear] = useState<number | null>(null);
  const [month, setMonth] = useState(-1); // -1 = all months
  const [visible, setVisible] = useState<PredictionView>("both");
  const changeMonth = (direction: number) => {
    setMonth((current) => {
      if (current === -1) return direction > 0 ? 0 : 11;
      return (current + direction + 12) % 12;
    });
  };
  const y = year != null && years.includes(year) ? year : years[0];

  const shown = pts.filter((q) => Number(q.targetDate.slice(0, 4)) === y && (month < 0 || Number(q.targetDate.slice(5, 7)) - 1 === month));
  const domain: [number, number] = month < 0
    ? [Date.UTC(y, 0, 1), Date.UTC(y, 11, 31)]
    : [Date.UTC(y, month, 1), Date.UTC(y, month + 1, 0)];
  const xTicks = month < 0
    ? MONTH_NAMES.map((label, i) => ({ x: Date.UTC(y, i, 1), label }))
    : dateTicks(domain[0], domain[1]);
  const mae = shown.length ? shown.reduce((s, q) => s + Math.abs(q.predicted - q.actual), 0) / shown.length : null;
  const period = month < 0 ? `${y}` : `${MONTH_NAMES[month]} ${y}`;

  const series: Series[] = [
    ...segments(shown, "actual").map((points, i) => ({ name: `Actual ${i}`, color: ACTUAL_COLOR, width: 3, points })),
    ...segments(shown, "predicted").map((points, i) => ({ name: `Predicted ${i}`, dashed: true, dashPattern: "7 4", color: PREDICTED_COLOR, width: 2.8, points })),

  ].filter((s) => visible === "both" || s.name.startsWith(visible === "actual" ? "Actual" : "Predicted"));

  return (
    <Card title="Actual vs predicted" id="pv-h" how={`The solid blue line is measured PM2.5. The dashed orange line is CatBoost's prediction ${h === 1 ? "from the day before" : `from ${h} days before`}. Choose Actual only, Predicted only, or Both. Closer lines mean a more accurate forecast.`} flex="1 1 100%"
      hint={`${city}, ${period}: ${int(shown.length)} test days${mae != null ? `, MAE ${fmt(mae, 2)} µg/m³` : ""}. Each prediction was made ${h === 1 ? "the day before" : `${h} days before`}.`}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 16px" }}>
        <div className="field" style={{ flex: "1 1 140px" }}>
          <label className="lbl" htmlFor="pv-year">Year</label>
          <select id="pv-year" value={y} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
        <div className="field" style={{ flex: "1 1 180px" }}>
          <label className="lbl" htmlFor="pv-month">Month</label>
          <select id="pv-month" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            <option value={-1}>All months (Jan–Dec)</option>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
        </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
        <button type="button" className="month-nav-btn" onClick={() => changeMonth(-1)}>← Previous</button>
        <button type="button" className="month-nav-btn" onClick={() => changeMonth(1)}>Next →</button>
      </div>
      </div>
      <PredictionControls value={visible} onChange={setVisible} />
      {shown.length === 0
        ? <p style={{ fontSize: 15, color: "var(--muted)" }}>No test days for {city} in {period}.</p>
        : <LineChart key={`${city}-${period}-${visible}-${h}`} height={360} tooltip={true} yMax={Math.max(5, ...shown.flatMap((q) => [q.actual, q.predicted])) * 1.1} label={`${visible === "both" ? "Actual and predicted" : visible} PM2.5 for ${city}, ${period}`} series={series} xTicks={xTicks} xDomain={domain} />}
    </Card>
  );
}

export function Model() {
  const { locId, loc, setLocId } = useLocation2();
  const [view, setView] = useState<"daily" | "weekly">("daily");
  const [h, setH] = useState(1);
  const [section, setSection] = useState<EvaluationSection>("predictions");
  const [comparisonDisplay, setComparisonDisplay] = useState<ComparisonDisplay>({ view: "table", metric: "testRmse" });
  const m = useApi(() => api.metrics(locId, h), [locId, h]);
  const p = useApi(() => api.predictions(locId, 1000, h), [locId, h]);
  const imp = useApi(() => api.importance(h), [h]);
  return (
    <>
      <TitleBlock title="Model Evaluation" sub="Explore forecasts, compare trained models, and inspect errors using the same location and target filters." right={loc?.primary ? <Chip kind="primary">Primary Case Study</Chip> : undefined} />
      <EvaluationToolbar target={view} setTarget={setView} horizon={h} setHorizon={setH} section={section} setSection={setSection} />
      {view === "weekly" ? <WeeklyModel section={section} comparisonDisplay={comparisonDisplay} onComparisonDisplayChange={setComparisonDisplay} /> : <>
      <Async state={m} label="Loading model scores…">{(d) => {
        const split = d.split;
        const tot = split.trainRows + split.valRows + split.testRows;
        return (
          <>
            {section === "predictions" && <>
            <Tiles m={d} />
            <div className="row">
              <Async state={p}>{(pts) => <ActualVsPredicted pts={pts} city={loc?.name ?? ""} h={h} />}</Async>
            </div>
            <div className="row"><ErrorByDays rows={d.horizons} h={h} setH={setH} scope={d.scope} /></div>
            </>}
            {section === "comparison" && <>
              <div className="row">
              <ModelComparison key={h} horizon={h} current={{ validation: d.overall.validation.catboost, test: d.overall.test.catboost }} display={comparisonDisplay} onDisplayChange={setComparisonDisplay} />
              <Card title="Chronological data split" id="vs-h" hint="Split by date, never shuffled" flex="2 1 340px">
                <div style={{ display: "flex", height: 22, borderRadius: 6, overflow: "hidden", gap: 2 }}>
                  <div style={{ width: `${(split.trainRows / tot) * 100}%`, background: "#0E6B63" }} /><div style={{ width: `${(split.valRows / tot) * 100}%`, background: "#5B8DB8" }} /><div style={{ width: `${(split.testRows / tot) * 100}%`, background: "#9A6FB0" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 15 }}>
                  {[["#0E6B63", "Training", `${split.trainStart.slice(0, 4)}–${Number(split.trainEnd.slice(0, 4)) - 1}`, split.trainRows], ["#5B8DB8", "Validation", split.trainEnd.slice(0, 4), split.valRows], ["#9A6FB0", "Testing", `${split.valEnd.slice(0, 4)}–${split.testEnd.slice(0, 4)}`, split.testRows]].map(([c, n, y, r]) => (
                    <span key={n as string} style={{ display: "flex", alignItems: "center", gap: 8 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: c as string, display: "inline-block" }} /><span><b style={{ fontWeight: 600 }}>{n}</b> · {y} · {int(r as number)} rows</span></span>))}
                </div>
                <p style={{ fontSize: 15, color: "var(--muted)" }}>The test years are not used to tune the model. After validation, the model is refit on training plus validation, then scored once.</p>
              </Card>
              </div>
            </>}
            {section === "details" && <>
            <Fold title="Where it does well and where it misses" hint="By pollution level, season, and predicted vs actual">
              <div className="row">
              <Card title={`${loc?.primary ? "Dallas-specific performance" : `${loc?.name} performance`}`} id="st-h" how="Days are sorted into low, medium and high pollution. Each bar is the average miss for that group, so a shorter bar is more accurate. “Actual” and “predicted” are the average values for that group." hint={`CatBoost error on test days, ${daysAhead(h)}, grouped by actual PM2.5`} flex="3 1 520px">
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {d.byLevel.map((b) => (
                    <div key={b.level} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 16px" }}>
                      <div style={{ flex: "1 1 220px" }}><div style={{ fontSize: 15, fontWeight: 600 }}>{b.level}</div>
                        <div style={{ fontSize: 14, color: "var(--muted)" }}>{Math.round(b.share * 100)}% of days · actual {fmt(b.actualMean)}, predicted {fmt(b.predictedMean)}</div></div>
                      <div style={{ flex: "1 1 200px", display: "flex", alignItems: "center", gap: 10 }}><div className="bar" style={{ flex: 1 }}><i style={{ width: `${Math.min(b.mae / 8, 1) * 100}%` }} /></div><span className="mono" style={{ flex: "0 0 84px", fontSize: 15 }}>MAE {fmt(b.mae)}</span></div>
                    </div>))}
                </div>
                {d.byLevel.length >= 3 && d.byLevel[2].predictedMean < d.byLevel[2].actualMean - 1 &&
                  <div style={{ background: "var(--bg)", borderRadius: 10, padding: "14px 16px", fontSize: 15, lineHeight: 1.5 }}>On the highest-pollution days the model predicts lower than what happened (about {fmt(d.byLevel[2].predictedMean)} vs {fmt(d.byLevel[2].actualMean)}). It is better on ordinary days.</div>}
              </Card>
              <Card title="Error by season" id="sea-h" how="Each bar is the average miss in that season. A shorter bar means more accurate forecasts. A taller bar is a season where forecasting is harder." hint={`Mean absolute error (µg/m³) by season of the predicted day, ${loc?.name}, ${daysAhead(h)}`} flex="2 1 360px">
                <ColumnBars items={d.bySeason.map((s) => ({ label: s.season, value: s.mae }))} />
              </Card>
              </div>
              <div className="row">
              <Card title="Predicted vs actual" id="sc-h" hint={`All test days, ${daysAhead(h)}.`} flex="1 1 100%">
                <div className="row" style={{ alignItems: "center" }}>
                  <div style={{ flex: "1 1 300px", minWidth: 0 }}><Async state={p}>{(pts) => <Scatter label={`Predicted versus actual PM2.5 for ${loc?.name} on test days`} points={pts.map((q) => ({ x: q.actual, y: q.predicted }))} />}</Async></div>
                  <p className="how" style={{ flex: "1 1 280px" }}><b>How to read it:</b> Each dot is one day. Left to right is what was really measured; bottom to top is what the model predicted. The dashed line is a perfect match, so dots close to it are good forecasts. Dots above the line mean the model guessed too high, and dots below mean it guessed too low.</p>
                </div>
              </Card>
              </div>
            </Fold>
            <Fold title="By location and model inputs" hint="Error for every location, and what the model relied on">
              <div className="row">
              <Card title="Performance by location" id="pl-h" how="Each row is a city. MAE is the average miss in µg/m³, so lower is better. The baseline column is the miss from simply repeating today’s value." hint={`Test MAE for each location, ${daysAhead(h)}. Select a row to focus the page on it.`} flex="2 1 420px">
                <div style={{ maxHeight: 420, overflow: "auto" }}>
                  <table aria-labelledby="pl-h"><thead><tr><th>Location</th><th>CatBoost MAE</th><th>Baseline MAE</th></tr></thead>
                    <tbody>{d.perLocation.map((r) => (
                      <tr key={r.id} className={`click${r.id === locId ? " hl" : ""}`} tabIndex={0} onClick={() => setLocId(r.id)} onKeyDown={(e) => e.key === "Enter" && setLocId(r.id)}>
                        <td style={{ fontWeight: 500 }}>{r.name}</td><td className="m">{fmt(r.mae, 2)}</td><td className="m" style={{ color: "var(--muted)" }}>{fmt(r.persistenceMae, 2)}</td></tr>))}</tbody></table>
                </div>
              </Card>
              <Card title="Feature importance" id="fi-h" how="A longer bar means the model leaned on that input more when making its forecast. It shows what the model used, not what causes pollution." chip={<Chip kind="real">Real model output</Chip>} hint={`What the ${daysAhead(h)} model relied on, not what causes pollution`} flex="1 1 380px">
                <Async state={imp}>{(rows) => <BarRows rows={rows.slice(0, 10).map((r) => ({ name: r.label, value: r.importance }))} />}</Async>
              </Card>
              </div>
            </Fold>
            </>}
          </>
        );
      }}</Async>
      </>}
      <Foot left={view === "daily" ? "Metrics are measured on test days the model never saw. Features use today or earlier only." : "Metrics are measured on test weeks the model never saw. Features use the current week or earlier only."} />
      {void shortDate}
    </>
  );
}

