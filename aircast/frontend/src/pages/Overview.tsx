import { fmt, int } from "../format";
import { useHash, useLocation2 } from "../hooks";
import { Card, Chip, Fold, Tile, TitleBlock, Foot } from "../components/ui";
import { TexasMap } from "../components/TexasMap";
import { TrendsSection } from "../components/TrendsSection";
import type { Meta } from "../types";

export function Overview({ meta }: { meta: Meta | null }) {
  const { locations, loc, setLocId } = useLocation2();
  const [, , go] = useHash();
  const open = (id: string) => { setLocId(id); go("/forecast", id); };
  const totalObs = locations.reduce((s, l) => s + l.usableObs, 0);
  const avgCov = locations.length ? locations.reduce((s, l) => s + l.coveragePct, 0) / locations.length : 0;
  return (
    <>
      <TitleBlock title="Texas Overview" sub={`PM2.5 forecasting for ${locations.length} Texas locations using EPA air-quality data and NOAA weather data`}
        right={<Chip kind="primary">Primary Case Study: Dallas, Texas</Chip>} />
      <section className="row16" aria-label="Summary">
        <Tile label="Monitoring locations" value={locations.length} note="Texas cities with an EPA monitor and NOAA weather station" />
        <Tile label="Dataset period" value={meta ? `${meta.periodStart.slice(0, 4)}–${meta.periodEnd.slice(0, 4)}` : "n/a"} note={meta ? `${meta.periodStart} to ${meta.periodEnd} · ${int(meta.periodDays)} days` : ""} />
        <Tile label="Total usable observations" value={int(totalObs)} note="Days with complete inputs and a next-day value" />
        <Tile label="Average data coverage" value={`${fmt(avgCov)}%`} note="Matched EPA–NOAA days ÷ days in period" />
      </section>
      <div className="row">
        <Card title="Where AirCast has data" id="map-h" hint="Select a location to open its forecast." flex="3 1 520px">
          <div className="legend">
            <span><i style={{ width: 18, height: 18, borderRadius: "50%", background: "#0A3F3A", border: "3px solid #fff", boxShadow: "0 0 0 2px #0E6B63", display: "inline-block" }} />Primary Case Study: Dallas</span>
            <span><i style={{ width: 14, height: 14, borderRadius: "50%", background: "#7FA8C9", border: "2px solid #2D4F6E", display: "inline-block" }} />Other location</span>
          </div>
          <TexasMap locations={locations} selected={loc?.id} onPick={open} />
        </Card>
        {loc && (
          <Card flex="1 1 320px">
            <div>
              {loc.primary && <Chip kind="primary">Primary Case Study</Chip>}
              <h2 style={{ fontSize: 24, marginTop: loc.primary ? 10 : 0 }}>{loc.name}, Texas</h2>
              <p className="hint">{loc.mae == null ? "No model score yet." : "Real EPA and NOAA data with a trained model."}</p>
            </div>
            <dl className="dl">
              <dt>EPA site</dt><dd>{loc.epaSiteId ?? "n/a"}</dd>
              <dt>NOAA station</dt><dd>{loc.noaaId ?? "n/a"}</dd>
              <dt>Days with data</dt><dd className="mono">{int(loc.matchedDays)}</dd>
              <dt>Average PM2.5</dt><dd className="mono">{fmt(loc.avgPm25)} µg/m³</dd>
              <dt>Test MAE</dt><dd className="mono">{loc.mae == null ? "Awaiting" : `${fmt(loc.mae, 2)} µg/m³`}</dd>
            </dl>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: "auto" }}>
              <a className="btn primary" href={`#/forecast?loc=${loc.id}`}>Open {loc.name} forecast</a>
              <a className="btn" href="#trends" onClick={(e) => { e.preventDefault(); document.getElementById("trends")?.scrollIntoView({ behavior: "smooth" }); }}>Historical analysis</a>
            </div>
          </Card>
        )}
      </div>
      <div id="trends" style={{ display: "flex", flexDirection: "column", gap: 24, scrollMarginTop: 16 }}>
        <div><h2 style={{ fontSize: 26 }}>Historical Trends</h2><p className="hint" style={{ fontSize: 16 }}>{loc?.name}, Texas · PM2.5 · pick another location below.</p></div>
        <TrendsSection />
      </div>
      <Fold title="Coverage for every location" hint="Matched days, data coverage, average PM2.5 and model error for all locations">
      <Card title="Location coverage" id="cov-h" hint="Select any row to open that location's forecast." flex="1 1 100%">
        <div className="tablewrap">
          <table aria-labelledby="cov-h" style={{ minWidth: 760 }}>
            <thead><tr><th>Location</th><th>EPA–NOAA matched days</th><th>Coverage</th><th>Avg PM2.5 (µg/m³)</th><th>Model MAE (µg/m³)</th></tr></thead>
            <tbody>
              {locations.map((l) => (
                <tr key={l.id} className={`click${l.primary ? " hl" : ""}`} tabIndex={0} onClick={() => open(l.id)} onKeyDown={(e) => e.key === "Enter" && open(l.id)}>
                  <td><span style={{ fontWeight: 500, fontSize: 16 }}>{l.name}</span>{l.primary && <> <Chip kind="primary">Primary Case Study</Chip></>}</td>
                  <td className="m">{int(l.matchedDays)}</td>
                  <td><div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "flex-end" }}><div className="bar" style={{ width: 100, height: 8 }}><i style={{ height: 8, width: `${l.coveragePct}%` }} /></div><span className="mono" style={{ width: 52 }}>{fmt(l.coveragePct)}%</span></div></td>
                  <td className="m">{fmt(l.avgPm25)}</td>
                  <td className="m" style={{ color: l.mae == null ? "var(--muted)" : undefined }}>{l.mae == null ? "Awaiting" : fmt(l.mae, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 14, color: "var(--muted)" }}>Model MAE is the average next-day miss on the 2024–2025 test period. “Awaiting” means no result yet, not zero.</p>
      </Card>
      </Fold>
      <Foot left={`Data: US EPA AQS PM2.5 and NOAA weather, ${meta?.periodStart.slice(0, 4) ?? ""}–${meta?.periodEnd.slice(0, 4) ?? ""}. Historical records, not live readings.`} />
    </>
  );
}
