import { api } from "../api";
import { fmt, int, shortDate, ts } from "../format";
import { useApi, useLocation2 } from "../hooks";
import { Async, BarRows, Card, Chip, Foot, Legend, LocationSelect, Tile, TitleBlock } from "../components/ui";
import { ColumnBars, LineChart, Scatter, dateTicks } from "../components/charts";
import type { Metrics } from "../types";

function Tiles({ m }: { m: Metrics }) {
  const s = m.overall.testLocation ?? m.overall.test;
  const cb = s.catboost, base = s.persistence;
  const imp = 100 * (base.rmse - cb.rmse) / base.rmse;
  return (
    <section className="row16" aria-label="CatBoost test scores">
      <Tile label="MAE" value={fmt(cb.mae, 2)} unit="µg/m³" note={`Average miss, ${m.scope}`} />
      <Tile label="RMSE" value={fmt(cb.rmse, 2)} unit="µg/m³" note="Penalizes large misses more" />
      <Tile label="R²" value={fmt(cb.r2, 2)} note="Share of variation explained" />
      <Tile hl label="Improvement over baseline" value={`${fmt(imp)}%`} unit="lower RMSE" note={`Baseline (tomorrow = today) RMSE ${fmt(base.rmse, 2)}`} />
    </section>
  );
}

export function Model() {
  const { locId, loc, setLocId } = useLocation2();
  const m = useApi(() => api.metrics(locId), [locId]);
  const p = useApi(() => api.predictions(locId, 300), [locId]);
  const imp = useApi(() => api.importance(), []);
  return (
    <>
      <TitleBlock title="Model Evaluation" sub="Next-day PM2.5 · CatBoost vs two baselines · test period used once" right={loc?.primary ? <Chip kind="primary">Primary Case Study</Chip> : undefined} />
      <div className="banner" role="note"><b>All numbers are real model output</b> from the trained CatBoost model, measured on days it never saw. Settings were tuned on 2023 only.</div>
      <div className="controls"><LocationSelect /></div>
      <Async state={m} label="Loading model scores…">{(d) => {
        const split = d.split;
        const tot = split.trainRows + split.valRows + split.testRows;
        const rows: [string, string][] = [["persistence", "Persistence baseline"], ["blend", "Blend baseline"], ["catboost", "CatBoost"]];
        return (
          <>
            <Tiles m={d} />
            <div className="row">
              <Card title="Actual vs predicted" id="pv-h" hint={`${loc?.name}, most recent 60 test days. Each prediction was made the day before.`} flex="2 1 560px">
                <Legend items={[{ kind: "obs", label: "Actual" }, { kind: "pred", label: "Predicted (CatBoost)" }]} />
                <Async state={p}>{(pts) => {
                  const last = pts.slice(-60);
                  return <LineChart label={`Actual versus CatBoost-predicted PM2.5 for ${loc?.name}`} series={[
                    { name: "Actual", points: last.map((q) => ({ x: ts(q.targetDate), y: q.actual })) },
                    { name: "Predicted", dashed: true, color: "#0E6B63", width: 2.4, points: last.map((q) => ({ x: ts(q.targetDate), y: q.predicted })) }]}
                    xTicks={dateTicks(ts(last[0].targetDate), ts(last[last.length - 1].targetDate))} />;
                }}</Async>
              </Card>
              <Card title="Predicted vs actual" id="sc-h" hint="Test days, dashed line is a perfect match" flex="1 1 340px">
                <Async state={p}>{(pts) => <Scatter label={`Predicted versus actual PM2.5 for ${loc?.name} on test days`} points={pts.map((q) => ({ x: q.actual, y: q.predicted }))} />}</Async>
              </Card>
            </div>
            <div className="row">
              <Card title="Model comparison" id="cmp-h" chip={<Chip kind="real">All {d.perLocation.length} locations</Chip>} hint={`Fitted on ${split.trainStart.slice(0, 4)}–${Number(split.trainEnd.slice(0, 4)) - 1}, validated on ${Number(split.trainEnd.slice(0, 4))}, scored once on ${split.valEnd.slice(0, 4)}–${split.testEnd.slice(0, 4)}`} flex="3 1 600px">
                <div className="tablewrap"><table aria-labelledby="cmp-h" style={{ minWidth: 620 }}>
                  <thead><tr><th>Model</th><th>Val RMSE</th><th>Test MAE</th><th>Test RMSE</th><th>Test R²</th><th>RMSE vs baseline</th></tr></thead>
                  <tbody>{rows.map(([k, name]) => {
                    const v = d.overall.validation[k], t = d.overall.test[k];
                    return (
                      <tr key={k} className={k === "catboost" ? "hl" : ""}>
                        <td style={{ fontWeight: k === "catboost" ? 600 : 500 }}>{name}{k === "catboost" && <div style={{ fontSize: 13, fontWeight: 500, color: "var(--teal-d)" }}>the forecasting model</div>}</td>
                        <td className="m">{fmt(v.rmse, 2)}</td><td className="m">{fmt(t.mae, 2)}</td><td className="m">{fmt(t.rmse, 2)}</td><td className="m">{fmt(t.r2, 2)}</td>
                        <td style={{ color: "var(--muted)" }}>{k === "persistence" ? "baseline" : `${fmt(t.rmseImprovementPct)}%`}</td>
                      </tr>);
                  })}</tbody></table></div>
                <p style={{ fontSize: 15, color: "var(--muted)" }}>The blend baseline mixes today's PM2.5 (55%) with that city's usual level for the month (45%).</p>
              </Card>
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
            <div className="row">
              <Card title={`${loc?.primary ? "Dallas-specific performance" : `${loc?.name} performance`}`} id="st-h" hint="CatBoost error on test days, grouped by actual PM2.5" flex="3 1 520px">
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
              <Card title="Error by season" id="sea-h" hint={`Mean absolute error (µg/m³) by season of the predicted day, ${loc?.name}`} flex="2 1 360px">
                <ColumnBars items={d.bySeason.map((s) => ({ label: s.season, value: s.mae }))} />
              </Card>
            </div>
            <div className="row">
              <Card title="Performance by location" id="pl-h" hint="Test MAE for each location. Select a row to focus the page on it." flex="2 1 420px">
                <div style={{ maxHeight: 420, overflow: "auto" }}>
                  <table aria-labelledby="pl-h"><thead><tr><th>Location</th><th>CatBoost MAE</th><th>Baseline MAE</th></tr></thead>
                    <tbody>{d.perLocation.map((r) => (
                      <tr key={r.id} className={`click${r.id === locId ? " hl" : ""}`} tabIndex={0} onClick={() => setLocId(r.id)} onKeyDown={(e) => e.key === "Enter" && setLocId(r.id)}>
                        <td style={{ fontWeight: 500 }}>{r.name}</td><td className="m">{fmt(r.mae, 2)}</td><td className="m" style={{ color: "var(--muted)" }}>{fmt(r.persistenceMae, 2)}</td></tr>))}</tbody></table>
                </div>
              </Card>
              <Card title="Feature importance" id="fi-h" chip={<Chip kind="real">Real model output</Chip>} hint="What the model relied on, not what causes pollution" flex="1 1 380px">
                <Async state={imp}>{(rows) => <BarRows rows={rows.slice(0, 10).map((r) => ({ name: r.label, value: r.importance }))} />}</Async>
              </Card>
            </div>
          </>
        );
      }}</Async>
      <Foot left="Metrics are measured on test days the model never saw. Features use today or earlier only." />
      {void shortDate}
    </>
  );
}
