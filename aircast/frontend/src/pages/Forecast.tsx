import { api } from "../api";
import { fmt, longDate, ts } from "../format";
import { useApi, useLocation2 } from "../hooks";
import { Async, BarRows, Card, Chip, ErrorPanel, Foot, Legend, LoadingPanel, LocationSelect, PollutantSeg, Tile, TitleBlock } from "../components/ui";
import { ColumnBars, LineChart, dateTicks } from "../components/charts";
import { MONTH_NAMES } from "../format";

const CAT_STYLE: Record<string, { bg: string; fg: string; dot: string }> = {
  Good: { bg: "#E2F4E8", fg: "#1C6B3C", dot: "#2E9A58" },
  Moderate: { bg: "#FCF3C8", fg: "#6B5300", dot: "#C9A400" },
  "Unhealthy for Sensitive Groups": { bg: "#FDE6D1", fg: "#7A3A00", dot: "#E07A1F" },
  Unhealthy: { bg: "#F9DADA", fg: "#8A1F1F", dot: "#D9534F" },
};
const WEATHER = new Set(["tmax_c", "tmin_c", "prcp_mm", "awnd_ms", "wsf2_ms"]);
const groupColor = (f: string) => (f.startsWith("pm25") ? "#0E6B63" : WEATHER.has(f) ? "#5B8DB8" : "#9AA8A5");

export function Forecast() {
  const { locId, loc } = useLocation2();
  const f = useApi(() => api.forecast(locId), [locId]);
  const h = useApi(() => api.history(locId, 30), [locId]);
  const imp = useApi(() => api.importance(), []);
  const tr = useApi(() => api.trends(locId), [locId]);
  const m = useApi(() => api.metrics(locId), [locId]);
  const today = new Date().toISOString().slice(0, 10);
  const fc = f.data;
  const cat = fc ? CAT_STYLE[fc.category] ?? CAT_STYLE.Unhealthy : null;

  return (
    <>
      <TitleBlock title="Forecast" sub={`${loc?.name ?? ""}, Texas · next-day average PM2.5`} right={loc?.primary ? <Chip kind="primary">Primary Case Study</Chip> : undefined} />
      <div className="controls"><LocationSelect /><PollutantSeg />
        <div className="field auto"><span className="lbl">Forecast target</span><div style={{ height: 44, display: "flex", alignItems: "center", padding: "0 14px", border: "1px solid var(--teal-b)", background: "var(--teal-l)", borderRadius: 10, fontSize: 15, fontWeight: 600, color: "var(--teal-d)" }}>Next day, validated</div></div>
      </div>
      {fc && fc.predictionDate < today && (
        <div className="banner" role="note">This dataset is historical. The latest record is {longDate(fc.lastObservation)}, so “tomorrow” means {longDate(fc.predictionDate)}, not today.</div>
      )}
      <div className="row">
        <section className="card" style={{ flex: "1 1 340px" }} aria-labelledby="fc-h">
          {f.error ? <><h2 id="fc-h">Predicted PM2.5 for Tomorrow</h2><ErrorPanel error={f.error} /></> : !fc ? <><h2 id="fc-h">Predicted PM2.5 for Tomorrow</h2><LoadingPanel label="Loading forecast…" /></> : (
            <>
              <div>
                <h2 id="fc-h">Predicted PM2.5 for Tomorrow</h2>
                <p className="hint" style={{ marginTop: 2 }}>{longDate(fc.predictionDate)}</p>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 12 }}>
                  <span style={{ fontSize: 84, lineHeight: 1, fontWeight: 500, letterSpacing: "-0.03em" }}>{fmt(fc.value)}</span>
                  <span style={{ fontSize: 17, color: "var(--muted)" }}>µg/m³</span>
                </div>
              </div>
              <div style={{ display: "inline-flex", alignSelf: "flex-start", alignItems: "center", gap: 8, background: cat!.bg, color: cat!.fg, borderRadius: 999, padding: "7px 14px", fontSize: 16, fontWeight: 600 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: cat!.dot }} />AQI {fc.aqi} · {fc.category}
              </div>
              <div>
                <div style={{ position: "relative", paddingTop: 12 }}>
                  <svg width="12" height="8" viewBox="0 0 12 8" style={{ position: "absolute", left: `${Math.min(fc.aqi / 200, 1) * 100}%`, top: 0, marginLeft: -6 }} aria-hidden="true"><path d="M0 0h12L6 8z" fill="#10201E" /></svg>
                  <div style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden" }}>
                    {["#3DB46D", "#F2D13B", "#F2923A", "#D9534F"].map((c) => <div key={c} style={{ flex: 1, background: c }} />)}
                  </div>
                </div>
                <div style={{ display: "flex", marginTop: 8, fontSize: 13, color: "var(--muted)" }}>{["Good", "Moderate", "Sensitive", "Unhealthy+"].map((x) => <div key={x} style={{ flex: 1 }}>{x}</div>)}</div>
              </div>
              <dl className="dl" style={{ borderTop: "1px solid var(--line)", paddingTop: 14 }}>
                <dt>Last data observation</dt><dd>{longDate(fc.lastObservation)}</dd>
                <dt>Model used</dt><dd>{fc.model}</dd>
                <dt>Prediction interval</dt><dd style={{ color: "var(--muted)", fontWeight: 400 }}>{fc.interval ? "See API" : "Not produced by this model"}</dd>
              </dl>
              <details style={{ fontSize: 14, color: "var(--muted)", lineHeight: 1.5 }}>
                <summary style={{ fontWeight: 600, color: "var(--ink)" }}>How accurate is this?</summary>
                <p style={{ marginTop: 8 }}>{m.data?.overall.testLocation
                  ? `On the 2024–2025 test period this model missed the next-day value in ${loc?.name} by ${fmt(m.data.overall.testLocation.catboost.mae, 1)} µg/m³ on average (MAE). That is a measured error, not a prediction interval for this single forecast.`
                  : "A measured test error will show here once the model has been scored for this location."}</p>
              </details>
            </>
          )}
        </section>
        <Card title="Observed and predicted PM2.5" id="ch-h" hint={fc ? `${loc?.name}, last 30 records to ${longDate(fc.lastObservation)}` : loc?.name} flex="2 1 560px">
          <Legend items={[{ kind: "obs", label: "Observed" }, { kind: "pred", label: "Predicted" }, { kind: "div", label: "Forecast begins" }, { kind: "good", label: "Good-air limit 9.0" }]} />
          <Async state={h} label="Loading history…">{(hist) => {
            const obs = hist.map((p) => ({ x: ts(p.date), y: p.pm25 }));
            const last = obs[obs.length - 1];
            const px = fc ? ts(fc.predictionDate) : null;
            const x0 = obs[0].x, x1 = px ?? last.x;
            return (
              <LineChart label={`Daily PM2.5 for ${loc?.name}, solid for observed values${fc ? `, with a dashed prediction of ${fmt(fc.value)} for ${fc.predictionDate} after the Forecast begins line` : ""}`}
                series={[{ name: "Observed", points: obs }, ...(fc && px ? [{ name: "Predicted", dashed: true, color: "#0E6B63", width: 2.4, points: [last, { x: px, y: fc.value }] }] : [])]}
                refY={9} xDomain={[x0, x1 + (x1 - x0) * 0.02]} xTicks={dateTicks(x0, x1)}
                divider={px ? { x: (last.x + px) / 2, label: "Forecast begins" } : undefined}
                mark={fc && px ? { x: px, y: fc.value, text: `Predicted ${fmt(fc.value)}` } : undefined} />
            );
          }}</Async>
        </Card>
      </div>
      {fc && (
        <section aria-labelledby="lo-h" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div><h2 id="lo-h">Latest Available Observation</h2>
            <p className="hint" style={{ fontSize: 15 }}>{longDate(fc.latest.date)} · PM2.5 from EPA AQS · weather from NOAA · historical records, not live readings</p></div>
          <div className="row16">
            <Tile label="PM2.5" value={fmt(fc.latest.pm25)} unit="µg/m³" />
            <Tile label="7-day average PM2.5" value={fmt(fc.latest.avg7Pm25)} unit="µg/m³" />
            <Tile label="Average temperature" value={fmt(fc.latest.tavgC)} unit="°C" />
            <Tile label="Wind speed" value={fmt(fc.latest.windMs)} unit="m/s" />
            <Tile label="Rainfall" value={fmt(fc.latest.precipMm)} unit="mm" />
          </div>
        </section>
      )}
      <div className="row">
        <Card title="Model Feature Importance" id="fi-h" chip={<Chip kind="real">Real model output</Chip>} flex="3 1 480px"
          hint="Overall importance in the CatBoost model, not an explanation of this one prediction.">
          <Async state={imp}>{(rows) => {
            const top = rows.slice(0, 8);
            return (
              <>
                <div className="legend">
                  <span><i style={{ width: 10, height: 10, borderRadius: 3, background: "#0E6B63", display: "inline-block" }} />Recent PM2.5</span>
                  <span><i style={{ width: 10, height: 10, borderRadius: 3, background: "#5B8DB8", display: "inline-block" }} />Weather</span>
                  <span><i style={{ width: 10, height: 10, borderRadius: 3, background: "#9AA8A5", display: "inline-block" }} />Season, smoke, regional</span>
                </div>
                <BarRows rows={top.map((r) => ({ name: r.label, value: r.importance, color: groupColor(r.feature) }))} />
                <p style={{ fontSize: 15, lineHeight: 1.5 }}>The model relied most heavily on “{top[0].label}” and “{top[1].label}”. This shows what the model used, not what caused pollution.</p>
              </>
            );
          }}</Async>
        </Card>
        <Card title="Seasonal pattern" id="se-h" hint={`Average PM2.5 by month in ${loc?.name} (µg/m³)`} flex="2 1 360px">
          <Async state={tr}>{(d) => {
            const avg = MONTH_NAMES.map((_, i) => { const v = Object.values(d.heatmap).map((r) => r[i]).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; });
            const hi = avg.indexOf(Math.max(...avg));
            return <><ColumnBars items={MONTH_NAMES.map((l, i) => ({ label: l[0], value: avg[i] }))} highlight={hi} /><p style={{ fontSize: 15, color: "var(--muted)" }}>Highest in {MONTH_NAMES[hi]} (dark bar).</p></>;
          }}</Async>
        </Card>
      </div>
      <p role="note" style={{ fontSize: 14, color: "var(--muted)", borderTop: "1px solid var(--line)", paddingTop: 16 }}>This forecast is an estimate produced for academic and research purposes. It is not an official health advisory.</p>
      <Foot left="Data: US EPA AQS and NOAA weather. Only the next-day forecast is validated." right="" />
    </>
  );
}
