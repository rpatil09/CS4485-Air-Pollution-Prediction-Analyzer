import { useEffect, useState } from "react";
import { api } from "../api";
import { useApi } from "../hooks";
import { fmt, int } from "../format";
import { Async, Card, Chip } from "./ui";

const MODELS = [
  { id: "linear", label: "Linear regression (baseline)", color: "#0072B2" },
  { id: "randomForest", label: "Random Forest", color: "#009E73" },
  { id: "xgboost", label: "XGBoost", color: "#D55E00" },
  { id: "catboost", label: "CatBoost", color: "#8B4BA8" },
] as const;

export function ModelComparison({ horizon }: { horizon: number }) {
  const [refresh, setRefresh] = useState(0);
  const result = useApi(() => api.comparison(horizon), [horizon, refresh]);
  useEffect(() => {
    if (result.data?.available) return;
    const timer = window.setInterval(() => setRefresh((v) => v + 1), 10000);
    return () => window.clearInterval(timer);
  }, [result.data?.available]);
  const [metric, setMetric] = useState<"mae" | "rmse">("rmse");
  return <Card title="Trained model comparison" id="cmp-h" flex="3 1 600px"
    chip={<Chip kind="real">All locations · {horizon} day{horizon === 1 ? "" : "s"} ahead</Chip>}
    hint="Linear regression is the trained baseline. Random Forest, XGBoost, and CatBoost are separate trained models."
    how="Each bar shows test error in µg/m³. Shorter is better. All four models use the same inputs, target days, and chronological split. Select MAE for average miss or RMSE to give more weight to large misses.">
    <Async state={result} label="Loading model comparison…">{(data) => {
      const max = Math.max(...data.models.flatMap((m) => m.test ? [m.test[metric]] : []), 0.01);
      return <>
        <div className="seg" role="group" aria-label="Model comparison metric">
          {(["rmse", "mae"] as const).map((key) => <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}>Test {key.toUpperCase()}</button>)}
        </div>
        {!data.available && <p role="status">Comparison scores have not been generated for this forecast horizon yet. The first evaluation can take several minutes; this chart updates when results are ready. No estimated scores are shown.</p>}
        {data.available && <p className="hint">Training targets before {data.trainEnd}; validation before {data.valEnd}; then refit on training + validation. Scored on the same {int(data.testRows)} test rows for every model.</p>}
        <div style={{ display: "grid", gap: 18 }} aria-label={`Test ${metric.toUpperCase()} by model (µg/m³)`}>
          {MODELS.map((m) => {
            const score = data.models.find((row) => row.id === m.id)?.test;
            return <div key={m.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6 }}><b>{m.label}</b><span className="mono">{score ? `${fmt(score[metric], 2)} µg/m³` : "Not evaluated"}</span></div>
              <div style={{ height: 28, background: "#EDF1F4", borderRadius: 5 }}>
                {score && <div style={{ height: "100%", width: `${100 * score[metric] / max}%`, background: m.color, borderRadius: 5 }} />}
              </div>
            </div>;
          })}
        </div>
        {data.available && <details><summary>Exact validation and test scores</summary>
          <div className="tablewrap"><table aria-label="Trained model scores"><thead><tr><th>Model</th><th>Val RMSE</th><th>Test MAE</th><th>Test RMSE</th><th>Test R²</th></tr></thead>
            <tbody>{MODELS.map((m) => { const row = data.models.find((r) => r.id === m.id); return <tr key={m.id}><td>{m.label}</td><td className="m">{fmt(row?.validation?.rmse, 2)}</td><td className="m">{fmt(row?.test?.mae, 2)}</td><td className="m">{fmt(row?.test?.rmse, 2)}</td><td className="m">{fmt(row?.test?.r2, 2)}</td></tr>; })}</tbody>
          </table></div>
        </details>}
        <details><summary>What did the earlier baselines mean?</summary>
          <p>Those were simple forecasting rules, not separately trained regression models:</p>
          <ul><li><b>Same as today (persistence):</b> repeat today's measured PM2.5.</li>
            <li><b>Usual level (climatology):</b> use the city's average PM2.5 in the target month, calculated from the training years only.</li>
            <li><b>Blend:</b> 55% of today's PM2.5 + 45% of the usual monthly level.</li></ul>
          <p>Linear regression fits coefficients from the training data and is the baseline in the trained model comparison above.</p>
        </details>
      </>;
    }}</Async>
  </Card>;
}
