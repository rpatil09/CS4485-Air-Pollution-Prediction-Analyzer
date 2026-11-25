import { useEffect, useState } from "react";
import { api } from "../api";
import { useApi } from "../hooks";
import { fmt, int } from "../format";
import { Card, Chip } from "./ui";
import type { ComparisonRow, Scores } from "../types";
import { COMPARISON_METRICS, ModelComparisonBars, type ComparisonDisplay, type ComparisonMetric } from "./ModelComparisonBars";

const MODELS = [
  { id: "linear", label: "Linear regression (baseline)" },
  { id: "randomForest", label: "Random Forest" },
  { id: "xgboost", label: "XGBoost" },
];

export function ModelComparison({ horizon = 1, aggregation = "daily", current, display, onDisplayChange }: {
  horizon?: number; aggregation?: "daily" | "weekly";
  current: { validation: Scores; test: Scores };
  display: ComparisonDisplay; onDisplayChange: (display: ComparisonDisplay) => void;
}) {
  const [refresh, setRefresh] = useState(0);
  const result = useApi(() => api.comparison(horizon, aggregation), [horizon, aggregation, refresh]);
  const visibleReady = MODELS.every((m) => result.data?.models.some((r) => r.id === m.id && r.test));
  useEffect(() => {
    if (visibleReady) return;
    const timer = window.setInterval(() => setRefresh((v) => v + 1), 10000);
    return () => window.clearInterval(timer);
  }, [visibleReady]);
  const data = result.data;
  const reference = data?.currentCatboost ?? current;
  const rows: (ComparisonRow & { label: string; active?: boolean })[] = [
    ...MODELS.map((m) => ({ ...m, ...(data?.models.find((r) => r.id === m.id) ?? { validation: null, test: null }) })),
    { id: "catboostCurrent", label: "CatBoost · current", ...reference, active: true },
  ];
  const baseline = rows.find((r) => r.id === "linear")?.test?.rmse;
  return <Card title="Model comparison" id="cmp-h" flex="1 1 100%"
    chip={<Chip kind="real">All {data?.locationCount ?? 23} locations</Chip>}
    hint={`${aggregation === "weekly" ? "Next week's median PM2.5" : `${horizon} day${horizon === 1 ? "" : "s"} ahead`}. Train: 2015–2022 · validate: 2023 · test: 2024–2025${data?.testRows ? ` · ${int(data.testRows)} shared test rows` : ""}.`}
    how="MAE and RMSE measure error in µg/m³: lower is better. R² measures explained variation: higher is better. Each tuned model is selected using validation RMSE, then refitted on training + validation. All four use the same dataset, inputs and test rows within this forecast target.">
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 16 }}>
      <div className="seg" role="group" aria-label="Model comparison display">
        <button type="button" aria-pressed={display.view === "table"} onClick={() => onDisplayChange({ ...display, view: "table" })}>Table</button>
        <button type="button" aria-pressed={display.view === "chart"} onClick={() => onDisplayChange({ ...display, view: "chart" })}>Bar chart</button>
      </div>
      {display.view === "chart" && <div className="field" style={{ flex: "0 1 240px" }}>
        <label className="lbl" htmlFor="comparison-chart-metric">Chart metric</label>
        <select id="comparison-chart-metric" value={display.metric} onChange={(e) => onDisplayChange({ ...display, metric: e.target.value as ComparisonMetric })}>
          {(Object.keys(COMPARISON_METRICS) as ComparisonMetric[]).map((key) => <option key={key} value={key}>{COMPARISON_METRICS[key].label}</option>)}
        </select>
      </div>}
    </div>
    {result.error && <p role="alert">Comparison results could not be loaded. Saved current CatBoost scores are shown below.</p>}
    {!visibleReady && !result.error && <p role="status" className="hint">{1 + MODELS.filter((m) => data?.models.some((r) => r.id === m.id && r.test)).length} of 4 model evaluations ready. Completed scores appear automatically; current CatBoost metrics are already available.</p>}
    {display.view === "chart" ? <ModelComparisonBars rows={rows} metric={display.metric} /> : <div className="tablewrap"><table aria-labelledby="cmp-h" style={{ minWidth: 700 }}>
      <thead><tr><th>Model</th><th>Val RMSE</th><th>Test MAE</th><th>Test RMSE</th><th>Test R²</th><th>RMSE vs linear</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id} className={row.active ? "hl" : undefined}>
        <td style={{ fontWeight: row.active ? 600 : 500 }}>{row.label}<div style={{ fontSize: 13, color: "var(--teal-d)" }}>{row.active ? "the forecasting model" : row.id === "linear" ? "trained linear baseline" : row.test ? `${row.trials?.length ?? 3} validation candidates` : "evaluation pending"}</div></td>
        <td className="m">{fmt(row.validation?.rmse, 2)}</td><td className="m">{fmt(row.test?.mae, 2)}</td><td className="m">{fmt(row.test?.rmse, 2)}</td><td className="m">{fmt(row.test?.r2, 2)}</td>
        <td className="m">{row.id === "linear" ? "baseline" : baseline && row.test ? `${fmt(100 * (baseline - row.test.rmse) / baseline)}%` : "—"}</td>
      </tr>)}</tbody>
    </table></div>}
    <p className="hint">Positive improvement means lower RMSE than linear regression. The highlighted CatBoost row is the current model used by forecasts and prediction charts.</p>
    <details><summary>Selected parameters and validation trials</summary>
      {MODELS.map((m) => { const row = data?.models.find((r) => r.id === m.id); return <div key={m.id} style={{ marginTop: 14 }}><b>{m.label}</b>
        <p className="hint">{row?.parameters ? Object.entries(row.parameters).map(([key, value]) => `${key}: ${value}`).join(" · ") : "Evaluation pending"}</p>
        {row?.trials && <div className="tablewrap"><table aria-label={`${m.label} validation candidates`}><thead><tr><th>Candidate parameters</th><th>Validation RMSE</th></tr></thead><tbody>{row.trials.map((t, i) => <tr key={i}><td>{Object.entries(t.parameters).map(([k, v]) => `${k}=${v}`).join(", ")}</td><td className="m">{fmt(t.validation.rmse, 3)}</td></tr>)}</tbody></table></div>}
      </div>; })}
      <p className="hint">Linear candidates include ordinary least squares and Ridge regularization. Preprocessing is fitted on training rows only. This is a bounded parameter search, not a guarantee of globally optimal settings.</p>
    </details>
    <details><summary>Earlier forecasting-rule baselines</summary>
      <p>Same as today repeats today's PM2.5. Usual level uses the city's training-period average for the target month. Blend is 55% today + 45% usual level. These are rules, not separately trained regression models. Weekly rules repeat the current week's median or use the training-period city/month median.</p>
    </details>
  </Card>;
}
