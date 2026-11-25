import { useEffect, useState } from "react";
import { api } from "../api";
import { useApi } from "../hooks";
import { fmt, int } from "../format";
import { Card, Chip } from "./ui";
import type { ComparisonRow, Scores } from "../types";

const MODELS = [
  { id: "linear", label: "Linear regression (baseline)" },
  { id: "randomForest", label: "Random Forest" },
  { id: "xgboost", label: "XGBoost" },
  { id: "catboost", label: "CatBoost · tuned" },
];

export function ModelComparison({ horizon = 1, aggregation = "daily", current }: {
  horizon?: number; aggregation?: "daily" | "weekly";
  current: { validation: Scores; test: Scores };
}) {
  const [refresh, setRefresh] = useState(0);
  const result = useApi(() => api.comparison(horizon, aggregation), [horizon, aggregation, refresh]);
  useEffect(() => {
    if (result.data?.available) return;
    const timer = window.setInterval(() => setRefresh((v) => v + 1), 10000);
    return () => window.clearInterval(timer);
  }, [result.data?.available]);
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
    {result.error && <p role="alert">Comparison results could not be loaded. Saved current CatBoost scores are shown below.</p>}
    {!data?.available && !result.error && <p role="status" className="hint">{data?.models.filter((r) => r.test).length ?? 0} of 4 model evaluations ready. Completed scores appear automatically; current CatBoost metrics are already available.</p>}
    <div className="tablewrap"><table aria-labelledby="cmp-h" style={{ minWidth: 700 }}>
      <thead><tr><th>Model</th><th>Val RMSE</th><th>Test MAE</th><th>Test RMSE</th><th>Test R²</th><th>RMSE vs linear</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id} className={row.active ? "hl" : undefined}>
        <td style={{ fontWeight: row.active ? 600 : 500 }}>{row.label}<div style={{ fontSize: 13, color: "var(--teal-d)" }}>{row.active ? "the forecasting model" : row.id === "linear" ? "trained linear baseline" : row.test ? `${row.trials?.length ?? 3} validation candidates` : "evaluation pending"}</div></td>
        <td className="m">{fmt(row.validation?.rmse, 2)}</td><td className="m">{fmt(row.test?.mae, 2)}</td><td className="m">{fmt(row.test?.rmse, 2)}</td><td className="m">{fmt(row.test?.r2, 2)}</td>
        <td className="m">{row.id === "linear" ? "baseline" : baseline && row.test ? `${fmt(100 * (baseline - row.test.rmse) / baseline)}%` : "—"}</td>
      </tr>)}</tbody>
    </table></div>
    <p className="hint">Positive improvement means lower RMSE than linear regression. The highlighted CatBoost row is the existing model used by forecasts and prediction charts. Tuned models are evaluation results; they do not silently replace the forecasting model.</p>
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
