import { useState } from "react";
import { api } from "../api";
import { fmt, longDate, ts } from "../format";
import { useApi, useLocation2 } from "../hooks";
import { Async, BarRows, Card, Chip, ErrorPanel, Foot, Fold, HorizonSelect, Legend, LoadingPanel, LocationSelect, Tile, TitleBlock } from "../components/ui";
import type { ForecastDay } from "../types";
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
const dayLabel = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

function AqiPill({ aqi, category, small }: { aqi: number; category: string; small?: boolean }) {
  const c = CAT_STYLE[category] ?? CAT_STYLE.Unhealthy;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: c.bg, color: c.fg, borderRadius: 999, padding: small ? "3px 10px" : "7px 14px", fontSize: small ? 13 : 16, fontWeight: 600 }}>
      <span style={{ width: small ? 8 : 10, height: small ? 8 : 10, borderRadius: "50%", background: c.dot }} />AQI {aqi}{small ? "" : ` · ${category}`}
    </span>
  );
}

function DayCard({ d }: { d: ForecastDay }) {
  return (
    <div className="tile" style={{ gap: 6 }}>
      <div className="t"><span>{d.horizon === 1 ? "Tomorrow" : `Day ${d.horizon}`}</span></div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>{dayLabel(d.date)}</div>
      <div className="v"><b>{fmt(d.value)}</b><span>µg/m³</span></div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>Likely {fmt(d.low)}–{fmt(d.high)}</div>
      <div><AqiPill aqi={d.aqi} category={d.category} small /></div>
    </div>
  );
}

export function Forecast() {
  const { locId, loc } = useLocation2();
  const f = useApi(() => api.forecast(locId), [locId]);
  const h = useApi(() => api.history(locId, 30), [locId]);
  const [fiH, setFiH] = useState(1);
  const imp = useApi(() => api.importance(fiH), [fiH]);
  const tr = useApi(() => api.trends(locId), [locId]);
  const m = useApi(() => api.metrics(locId), [locId]);
  const today = new Date().toISOString().slice(0, 10);
  const fc = f.data;
  const pct = fc?.interval ? Math.round(fc.interval.level * 100) : 80;

  return (
    <>
      <TitleBlock title="Forecast" sub={`${loc?.name ?? ""}, Texas · daily average PM2.5 for the next 7 days`} right={loc?.primary ? <Chip kind="primary">Primary Case Study</Chip> : undefined} />
      <div className="controls"><LocationSelect /></div>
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
              <div style={{ alignSelf: "flex-start" }}><AqiPill aqi={fc.aqi} category={fc.category} /></div>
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
                <dt>Likely range ({pct}%)</dt><dd>{fc.interval ? `${fmt(fc.interval.low)}–${fmt(fc.interval.high)} µg/m³` : "Not available"}</dd>
              </dl>
              <details style={{ fontSize: 14, color: "var(--muted)", lineHeight: 1.5 }}>
                <summary style={{ fontWeight: 600, color: "var(--ink)" }}>About this forecast and how accurate it is</summary>
                <dl className="dl" style={{ marginTop: 10 }}>
                  <dt>Last data observation</dt><dd>{longDate(fc.lastObservation)}</dd>
                  <dt>Model used</dt><dd>{fc.model}</dd>
                </dl>
                {m.data?.horizons.length ? (
                  <>
                    <p style={{ marginTop: 8 }}>Average miss (MAE) in {loc?.name} on 2024–2025 test days, by how far ahead the forecast was made:</p>
                    <ul className="plain" style={{ marginTop: 6 }}>
                      {m.data.horizons.map((x) => <li key={x.horizon}>Day {x.horizon}: {fmt(x.catboost.mae, 1)} µg/m³ <span>(usual level for the month: {fmt(x.climatology.mae, 1)})</span></li>)}
                    </ul>
                    <p style={{ marginTop: 6 }}>The likely range comes from how far off the model was on 2023 days. It held the real value on about {Math.round(100 * m.data.horizons[0].coverage)}% of test days here.</p>
                  </>
                ) : <p style={{ marginTop: 8 }}>A measured test error will show here once the model has been scored for this location.</p>}
              </details>
            </>
          )}
        </section>
        <Card title="Observed and predicted PM2.5" id="ch-h" how="The solid line is real recent readings. After the vertical line, the dashed line is the forecast and the shaded band is the likely range (80% of the time the real value lands inside it). The dotted green line is the Good-air limit, so below it is good air." hint={fc ? `${loc?.name}, last 30 records to ${longDate(fc.lastObservation)}` : loc?.name} flex="2 1 560px">
          <Legend items={[{ kind: "obs", label: "Observed" }, { kind: "pred", label: "Predicted" }, { kind: "band", label: `Likely range (${pct}%)` }, { kind: "div", label: "Forecast begins" }, { kind: "good", label: "Good-air limit 9.0" }]} />
          <Async state={h} label="Loading history…">{(hist) => {
            const obs = hist.map((p) => ({ x: ts(p.date), y: p.pm25 }));
            const last = obs[obs.length - 1];
            const days = fc?.days ?? [];
            const pred = days.map((d) => ({ x: ts(d.date), y: d.value }));
            const x0 = obs[0].x, x1 = pred.length ? pred[pred.length - 1].x : last.x;
            return (
              <LineChart label={`Daily PM2.5 for ${loc?.name}, solid for observed values${days.length ? `, then dashed predictions for the next ${days.length} days, from ${fmt(days[0].value)} tomorrow to ${fmt(days[days.length - 1].value)} on day ${days.length}` : ""}`}
                series={[{ name: "Observed", points: obs }, ...(pred.length ? [{ name: "Predicted", dashed: true, color: "#0E6B63", width: 2.4, dots: true, points: [last, ...pred] }] : [])]}
                band={days.length ? [{ x: last.x, lo: last.y, hi: last.y }, ...days.map((d) => ({ x: ts(d.date), lo: d.low, hi: d.high }))] : undefined}
                refY={9} xDomain={[x0, x1 + (x1 - x0) * 0.02]} xTicks={dateTicks(x0, x1)}
                divider={pred.length ? { x: (last.x + pred[0].x) / 2, label: "Forecast begins" } : undefined} />
            );
          }}</Async>
        </Card>
      </div>
      {fc && fc.days.length > 0 && (
        <section aria-labelledby="wk-h" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div><h2 id="wk-h">7-Day Outlook</h2>
            <p className="hint" style={{ fontSize: 15 }}>Each day has its own model, made from {longDate(fc.lastObservation)} data. Further days are less certain, so their ranges are wider.</p></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
            {fc.days.map((d) => <DayCard key={d.horizon} d={d} />)}
            {fc.weekly && (
              <div className="tile hl" style={{ gap: 6 }}>
                <div className="t"><span>Week average</span></div>
                <div style={{ fontSize: 14, color: "var(--muted)" }}>{dayLabel(fc.weekly.start)} – {dayLabel(fc.weekly.end)}</div>
                <div className="v"><b>{fmt(fc.weekly.value)}</b><span>µg/m³</span></div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>Average of the 7 days</div>
                <div><AqiPill aqi={fc.weekly.aqi} category={fc.weekly.category} small /></div>
              </div>
            )}
          </div>
        </section>
      )}
      {fc && (
        <Fold title="Latest observation the forecast starts from" hint={`${longDate(fc.latest.date)} · PM2.5 from EPA AQS, weather from NOAA · historical record, not live`}>
          <div className="row16">
            <Tile label="PM2.5" value={fmt(fc.latest.pm25)} unit="µg/m³" />
            <Tile label="7-day average PM2.5" value={fmt(fc.latest.avg7Pm25)} unit="µg/m³" />
            <Tile label="Average temperature" value={fmt(fc.latest.tavgC)} unit="°C" />
            <Tile label="Wind speed" value={fmt(fc.latest.windMs)} unit="m/s" />
            <Tile label="Rainfall" value={fmt(fc.latest.precipMm)} unit="mm" />
          </div>
        </Fold>
      )}
      <Fold title="What the model relied on, and the seasonal pattern" hint="Feature importance and average PM2.5 by month">
      <div className="row">
        <Card title="Model Feature Importance" id="fi-h" how="A longer bar means the model leaned on that input more. It shows what the model used, not what causes pollution." chip={<Chip kind="real">Real model output</Chip>} flex="3 1 480px"
          hint="Overall importance in the CatBoost model, not an explanation of this one prediction.">
          <div style={{ maxWidth: 260 }}><HorizonSelect id="fi-horizon" label="Model for" value={fiH} onChange={setFiH} max={fc?.days.length || 7} /></div>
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
        <Card title="Seasonal pattern" id="se-h" how="Each bar is the average PM2.5 for that month. Taller means more pollution, and the highlighted bar is the highest month." hint={`Average PM2.5 by month in ${loc?.name} (µg/m³)`} flex="2 1 360px">
          <Async state={tr}>{(d) => {
            const avg = MONTH_NAMES.map((_, i) => { const v = Object.values(d.heatmap).map((r) => r[i]).filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; });
            const hi = avg.indexOf(Math.max(...avg));
            return <><ColumnBars items={MONTH_NAMES.map((l, i) => ({ label: l[0], value: avg[i] }))} highlight={hi} /><p style={{ fontSize: 15, color: "var(--muted)" }}>Highest in {MONTH_NAMES[hi]} (dark bar).</p></>;
          }}</Async>
        </Card>
      </div>
      </Fold>
      <p role="note" style={{ fontSize: 14, color: "var(--muted)", borderTop: "1px solid var(--line)", paddingTop: 16 }}>This forecast is an estimate produced for academic and research purposes. It is not an official health advisory.</p>
      <Foot left="Data: US EPA AQS and NOAA weather. Every day of the 7-day forecast is scored on 2024–2025 test days." right="" />
    </>
  );
}
