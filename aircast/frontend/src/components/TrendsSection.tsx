import { api } from "../api";
import { fmt, int, longDate, ts } from "../format";
import { useApi, useLocation2 } from "../hooks";
import { Async, Card, Chip, Fold, LocationSelect, Tile } from "./ui";
import { ColumnBars, Diverging, Heatmap, LineChart, StackedYears, monthTicks } from "./charts";

export function TrendsSection() {
  const { locId, loc } = useLocation2();
  const t = useApi(() => api.trends(locId), [locId]);
  const q = useApi(() => api.dataQuality(locId), [locId]);
  return (
    <>
      <div className="controls" aria-label="Trend settings">
        <LocationSelect />
      </div>
      <Async state={t} label="Loading trends…">{(d) => {
        const pts = d.monthly.map((m) => ({ x: ts(m.month + "-01"), y: m.avg }));
        const years = Object.entries(d.yearly).sort();
        return (
          <>
            <section className="row16" aria-label="Trend summary">
              <Tile label="Average daily PM2.5" value={fmt(d.avg)} unit="µg/m³" note={`Median ${fmt(d.median)} · ${int(d.days)} days with data`} />
              <Tile label="Days above the Good limit" value={`${Math.round(d.pctAboveGood)}%`} note={`${int(d.daysAboveGood)} of ${int(d.days)} days above 9.0 µg/m³`} />
              <Tile label="Highest daily reading" value={fmt(d.peak.value)} unit="µg/m³" note={longDate(d.peak.date)} />
              <Tile label="Days above 35.4 µg/m³" value={int(d.daysAqiOver100)} note="AQI above 100" />
            </section>
            <Card title="Monthly average PM2.5" id="mo-h" how="Each point is one month’s average PM2.5. Peaks are the more polluted months. The dotted green line is the Good limit, so points below it are good air." hint={`${loc?.name ?? ""}, ${d.firstDate} to ${d.lastDate}. Each point is one month's average.`}>
              <div className="legend"><span><svg width="24" height="12"><path d="M0 6h24" stroke="#10201E" strokeWidth="2.4" /></svg>Monthly average</span>
                <span><svg width="24" height="12"><path d="M0 6h24" stroke="#2E9A58" strokeWidth="1.8" strokeDasharray="1 4" strokeLinecap="round" /></svg>Good limit (9.0 µg/m³)</span></div>
              <LineChart label={`Monthly average PM2.5 for ${d.location}`} series={[{ name: "Monthly average", points: pts }]} refY={9}
                xTicks={monthTicks(pts, d.monthly.map((m) => m.month))} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 24px", borderTop: "1px solid var(--line2)", paddingTop: 12, fontSize: 14, color: "var(--muted)" }}>
                <span>Yearly average</span>{years.map(([y, v]) => <span key={y}>{y} <b className="mono" style={{ color: "var(--ink)" }}>{fmt(v)}</b></span>)}
              </div>
            </Card>
            <Fold title="More trend charts" hint="Year by month, link with next-day PM2.5, category days per year, weekday pattern">
            <div className="row">
              <Card title="Year by month" id="hm-h" how="Each row is a year and each square is a month. Darker squares mean more pollution. Read across a row to see that year’s seasonal pattern." hint="Average PM2.5 (µg/m³). Darker means higher. Dashed means no data." flex="3 1 520px"><Heatmap data={d.heatmap} /></Card>
              <Card title="Relationship with next-day PM2.5" id="co-h" how="A bar to the right means that when this goes up, tomorrow’s PM2.5 tends to go up. A bar to the left means it tends to go down. A longer bar is a stronger link, but it is not proof of cause." hint="Correlation from −1 to +1. It shows association, not cause." flex="2 1 360px">
                <Diverging rows={d.correlations} />
                <p style={{ fontSize: 14, color: "var(--muted)", lineHeight: 1.5 }}>Today's PM2.5 is the strongest link to tomorrow's. Weather associations are weaker.</p>
              </Card>
            </div>
            <div className="row">
              <Card title="Air quality category days per year" id="ca-h" how="Each bar is one year, split into good, moderate and unhealthy days. More green means a cleaner year." hint="Days with PM2.5 data. Numbers inside bars are day counts." flex="3 1 520px"><StackedYears data={d.categories} /></Card>
              <Card title="Weekday pattern" id="wk-h" how="Each bar is the average PM2.5 for that day of the week. Look for whether some days are consistently higher than others." hint="Average PM2.5 by day of week (µg/m³)" flex="2 1 360px">
                <ColumnBars items={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((l, i) => ({ label: l, value: d.weekday[i] }))} />
              </Card>
            </div>
            </Fold>
          </>
        );
      }}</Async>
      <details className="panel">
        <summary><span>Data Quality and Monitoring Pair</span><Chip kind="real">From dataset</Chip><span style={{ fontSize: 15, fontWeight: 400, color: "var(--muted)" }}>Select to open</span></summary>
        <Async state={q} label="Loading data quality…">{(d) => {
          const s = d.station;
          const left: [string, string][] = [["Location", d.location], ["EPA site ID", s.epaSiteId ?? "n/a"], ["EPA POC", s.epaPoc == null ? "Not in dataset" : String(s.epaPoc)],
            ["EPA latitude, longitude", s.epaLat == null ? "n/a" : `${fmt(s.epaLat, 4)}, ${fmt(s.epaLon, 4)}`], ["NOAA station ID", s.noaaId ?? "n/a"],
            ["NOAA station name", s.noaaName ?? "Not in dataset"], ["NOAA latitude, longitude", s.noaaLat == null ? "Not in dataset" : `${fmt(s.noaaLat, 4)}, ${fmt(s.noaaLon, 4)}`]];
          const right: [string, string][] = [["Distance between stations", s.distanceKm == null ? "Not in dataset" : `${fmt(s.distanceKm)} km`],
            ["Matched EPA–NOAA days", int(d.matchedDays)], ["Days in dataset period", int(d.periodDays)], ["Coverage", `${fmt(d.coveragePct)}%`],
            ["Missing-value count", `${d.missingValueCount}${d.missingValueCount ? " (" + Object.entries(d.missingValues).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(", ") + ")" : ""}`],
            ["Duplicate-record count", String(d.duplicateRecords)]];
          return (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0 40px", paddingBottom: 16 }}>
              <div style={{ flex: "1 1 380px" }}>{left.map(([k, v]) => <div className="kv" key={k}><span>{k}</span><span>{v}</span></div>)}</div>
              <div style={{ flex: "1 1 380px" }}>{right.map(([k, v]) => <div className="kv" key={k}><span>{k}</span><span>{v}</span></div>)}</div>
            </div>
          );
        }}</Async>
      </details>
    </>
  );
}
