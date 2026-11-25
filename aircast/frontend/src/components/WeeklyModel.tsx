import { useMemo, useState } from "react";
import { api } from "../api";
import { fmt, int, longDate, ts } from "../format";
import { useApi, useLocation2 } from "../hooks";
import { Async, BarRows, Card, Chip, Fold, Tile } from "./ui";
import { ACTUAL_COLOR, PREDICTED_COLOR, PredictionControls, type PredictionView } from "./PredictionControls";
import { ColumnBars, LineChart, Scatter, type Series } from "./charts";
import type { EvaluationSection } from "./EvaluationToolbar";
import { ModelComparison } from "./ModelComparison";
import type { ComparisonDisplay } from "./ModelComparisonBars";
import { MONTH_NAMES } from "../format";
import type { WeeklyMetrics, WeeklyPrediction } from "../types";

const WEEK = 7 * 86_400_000;
const SKEW_LABELS: Record<string, [string, string]> = {
  pm25: ["PM2.5", "Median of the week"],
  wind: ["Average wind speed", "Median of the week"],
  gust: ["Fastest 2-minute wind", "Median of the week"],
  rain: ["Rainfall", "Total, each day capped at 50 mm"],
  smoke: ["Wildfire smoke", "Number of smoke days"],
};

function Tiles({ m }: { m: WeeklyMetrics }) {
  const s = m.overall.testLocation ?? m.overall.test.catboost;
  const base = m.overall.test.persistence;
  const all = m.overall.test.catboost;
  const maeGain = 100 * (base.mae - all.mae) / base.mae;
  return (
    <section className="row16" aria-label="Weekly CatBoost test scores">
      <Tile label="Average miss (MAE)" value={fmt(s.mae, 2)} unit="µg/m³" note={`How far off the forecast is on average, ${m.scope}, next week's median`} />
      <Tile label="Inside the likely range" value={`${Math.round(m.interval.testCoverage * 100)}%`} note={`Target ${Math.round(m.interval.level * 100)}% of test weeks, all locations`} />
      <Tile hl label="Improvement over baseline" value={`${fmt(maeGain)}%`} unit="lower MAE" note={`All locations. Baseline (same as last week) MAE ${fmt(base.mae, 2)}, RMSE ${fmt(base.rmse, 2)} vs ${fmt(all.rmse, 2)}`} />
    </section>
  );
}

function WeeklyActualVsPredicted({ pts, city }: { pts: WeeklyPrediction[]; city: string }) {
  const years = useMemo(() => [...new Set(pts.map((q) => Number(q.targetWeekStart.slice(0, 4))))].sort(), [pts]);
  const [year, setYear] = useState<number | null>(null);
  const [visible, setVisible] = useState<PredictionView>("both");
  const y = year != null && years.includes(year) ? year : years[years.length - 1];
  const shown = pts.filter((q) => Number(q.targetWeekStart.slice(0, 4)) === y);
  const domain: [number, number] = [Date.UTC(y, 0, 1), Date.UTC(y, 11, 31)];
  const mae = shown.length ? shown.reduce((s, q) => s + Math.abs(q.predicted - q.actual), 0) / shown.length : null;

  // break the line where a week is missing, so gaps show as gaps
  const segs = (key: "actual" | "predicted") => {
    const out: { x: number; y: number }[][] = [];
    let prev = -Infinity;
    for (const q of shown) {
      const x = ts(q.targetWeekStart);
      if (x - prev > WEEK + 1) out.push([]);
      out[out.length - 1].push({ x, y: q[key] });
      prev = x;
    }
    return out;
  };
  const series: Series[] = [
    ...segs("actual").map((points, i) => ({ name: `Actual ${i}`, points, dots: true, color: ACTUAL_COLOR, width: 3 })),
    ...segs("predicted").map((points, i) => ({ name: `Predicted ${i}`, dashed: true, color: PREDICTED_COLOR, width: 2.8, points })),
  ].filter((s) => visible === "both" || s.name.startsWith(visible === "actual" ? "Actual" : "Predicted"));
  const band = shown.map((q) => ({ x: ts(q.targetWeekStart), lo: q.low, hi: q.high }));

  return (
    <Card title="Actual vs predicted, by week" id="wpv-h" how="The solid blue line is each week’s measured median PM2.5. The dashed orange line is CatBoost's prediction from the week before. The orange band is the likely range. Choose Actual only, Predicted only, or Both." flex="1 1 100%"
      hint={`${city}, ${y}: ${int(shown.length)} test weeks${mae != null ? `, MAE ${fmt(mae, 2)} µg/m³` : ""}. Each point is a week's median PM2.5, predicted the week before. Shaded band is the likely range.`}>
      <div className="field" style={{ flex: "1 1 140px", maxWidth: 220 }}>
        <label className="lbl" htmlFor="wpv-year">Year</label>
        <select id="wpv-year" value={y} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
      <PredictionControls value={visible} onChange={setVisible} weekly />
      {shown.length === 0
        ? <p style={{ fontSize: 15, color: "var(--muted)" }}>No test weeks for {city} in {y}.</p>
        : <LineChart key={`${city}-${y}-${visible}`} label={`${visible} weekly median PM2.5 for ${city}, ${y}`} series={series} band={visible === "actual" ? undefined : band} bandColor={PREDICTED_COLOR}
            yMax={Math.max(5, ...shown.flatMap((q) => [q.actual, q.predicted, q.high])) * 1.1}
            xDomain={domain} xTicks={MONTH_NAMES.map((label, i) => ({ x: Date.UTC(y, i, 1), label }))} />}
    </Card>
  );
}

function Aggregation({ m }: { m: WeeklyMetrics }) {
  const rows = Object.entries(m.skewBeforeAfter).filter(([k]) => k in SKEW_LABELS) as [string, { dailySkew: number; weeklySkew: number }][];
  const peak = m.skewBeforeAfter.pm25DailyMaxVsWeeklyMedianMax as { dailyMax: number; weeklyMedianMax: number } | undefined;
  return (
    <Card title="How weeks are summarized" id="agg-h" chip={<Chip kind="real">Outlier-resistant</Chip>} flex="3 1 520px"
      hint="A few extreme days (wildfire smoke, storms, gusts) would pull a plain weekly average up. Each metric uses a summary that one bad day cannot move much.">
      <div className="tablewrap"><table aria-labelledby="agg-h" style={{ minWidth: 480 }}>
        <thead><tr><th>Metric</th><th>Weekly summary</th><th>Skew, daily</th><th>Skew, weekly</th></tr></thead>
        <tbody>{rows.map(([k, v]) => (
          <tr key={k}><td style={{ fontWeight: 500 }}>{SKEW_LABELS[k][0]}</td><td style={{ color: "var(--muted)" }}>{SKEW_LABELS[k][1]}</td>
            <td className="m">{fmt(v.dailySkew, 2)}</td><td className="m">{fmt(v.weeklySkew, 2)}</td></tr>))}</tbody>
      </table></div>
      <p style={{ fontSize: 15, color: "var(--muted)" }}>
        Skew near 0 means a balanced spread; a high number means a long tail of extreme days. Weeks with fewer than {String(m.aggregation.minDaysPerWeek)} days of data are skipped.
        {peak ? ` The highest single day was ${fmt(peak.dailyMax)} µg/m³, while the highest weekly median was ${fmt(peak.weeklyMedianMax)}.` : ""} The 90th percentile of each week is also given to the model, so real pollution spikes stay visible.
      </p>
    </Card>
  );
}

export function WeeklyModel({ section, comparisonDisplay, onComparisonDisplayChange }: {
  section: EvaluationSection; comparisonDisplay: ComparisonDisplay;
  onComparisonDisplayChange: (display: ComparisonDisplay) => void;
}) {
  const { locId, loc, setLocId } = useLocation2();
  const m = useApi(() => api.weeklyMetrics(locId), [locId]);
  const p = useApi(() => api.weeklyPredictions(locId), [locId]);
  return (
    <>
      <Async state={m} label="Loading weekly scores…">{(d) => {
        const split = d.split;
        const tot = split.trainRows + split.valRows + split.testRows;
        return (
          <>
            {section === "predictions" && <>
            <Tiles m={d} />
            <div className="row">
              <Async state={p}>{(pts) => <WeeklyActualVsPredicted pts={pts} city={loc?.name ?? ""} />}</Async>
            </div>
            </>}
            {section === "comparison" && <>
              <div className="row">
              <ModelComparison aggregation="weekly" current={{ validation: d.overall.validation.catboost, test: d.overall.test.catboost }} display={comparisonDisplay} onDisplayChange={onComparisonDisplayChange} />
              <Card title="Chronological data split" id="wvs-h" hint="Split by date, never shuffled" flex="2 1 340px">
                <div style={{ display: "flex", height: 22, borderRadius: 6, overflow: "hidden", gap: 2 }}>
                  <div style={{ width: `${(split.trainRows / tot) * 100}%`, background: "#0E6B63" }} /><div style={{ width: `${(split.valRows / tot) * 100}%`, background: "#5B8DB8" }} /><div style={{ width: `${(split.testRows / tot) * 100}%`, background: "#9A6FB0" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 15 }}>
                  {[["#0E6B63", "Training", "2015–2022", split.trainRows], ["#5B8DB8", "Validation", "2023", split.valRows], ["#9A6FB0", "Testing", `${split.testFirstWeek.slice(0, 4)}–${split.testLastWeek.slice(0, 4)}`, split.testRows]].map(([c, n, y, r]) => (
                    <span key={n as string} style={{ display: "flex", alignItems: "center", gap: 8 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: c as string, display: "inline-block" }} /><span><b style={{ fontWeight: 600 }}>{n}</b> · {y} · {int(r as number)} city-weeks</span></span>))}
                </div>
                <p style={{ fontSize: 15, color: "var(--muted)" }}>Test weeks start {longDate(split.testFirstWeek)}. No test-period value is used as a training target.</p>
              </Card>
              </div>
            </>}
            {section === "details" && <>
            <Fold title="Where it does well and how weeks are summarized" hint="By season, predicted vs actual, and how each week is summarized">
              <div className="row">
              <Aggregation m={d} />
              <Card title="Error by season" id="wsea-h" how="Each bar is the average miss in that season. A shorter bar means more accurate forecasts." hint="Mean absolute error (µg/m³) by season of the predicted week, all locations" flex="2 1 360px">
                <ColumnBars items={d.bySeason.map((s) => ({ label: s.season, value: s.mae }))} />
              </Card>
              </div>
              <div className="row">
              <Card title="Predicted vs actual" id="wsc-h" how="Each dot is one week. Left to right is what was really measured; bottom to top is what the model predicted. Dots close to the dashed line are good forecasts. Above the line means too high, below means too low." hint="All test weeks for this location. Dashed line is a perfect match." flex="1 1 340px">
                <Async state={p}>{(pts) => <Scatter label={`Predicted versus actual weekly median PM2.5 for ${loc?.name}`} points={pts.map((q) => ({ x: q.actual, y: q.predicted }))} />}</Async>
              </Card>
              </div>
            </Fold>
            <Fold title="By location and model inputs" hint="Error for every location, and what the model relied on">
              <div className="row">
              <Card title="Performance by location" id="wpl-h" how="Each row is a city. MAE is the average miss in µg/m³, so lower is better." hint="Test MAE for each location. Select a row to focus the page on it." flex="2 1 420px">
                <div style={{ maxHeight: 420, overflow: "auto" }}>
                  <table aria-labelledby="wpl-h"><thead><tr><th>Location</th><th>CatBoost MAE</th><th>Baseline MAE</th></tr></thead>
                    <tbody>{d.perLocation.map((r) => (
                      <tr key={r.id} className={`click${r.id === locId ? " hl" : ""}`} tabIndex={0} onClick={() => setLocId(r.id)} onKeyDown={(e) => e.key === "Enter" && setLocId(r.id)}>
                        <td style={{ fontWeight: 500 }}>{r.name}</td><td className="m">{fmt(r.mae, 2)}</td><td className="m" style={{ color: "var(--muted)" }}>{fmt(r.persistenceMae, 2)}</td></tr>))}</tbody></table>
                </div>
              </Card>
              <Card title="Feature importance" id="wfi-h" how="A longer bar means the model leaned on that input more. It shows what the model used, not what causes pollution." chip={<Chip kind="real">Real model output</Chip>} hint="What the weekly model relied on, not what causes pollution" flex="1 1 380px">
                <BarRows rows={d.featureImportance.slice(0, 10).map((r) => ({ name: r.label, value: r.importance }))} />
              </Card>
              </div>
            </Fold>
            </>}
          </>
        );
      }}</Async>
    </>
  );
}

