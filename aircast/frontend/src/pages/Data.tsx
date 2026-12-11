import { fmt, int } from "../format";
import { useApi, useLocation2 } from "../hooks";
import { api } from "../api";
import { Async, Card, Chip, Foot, Fold, TitleBlock } from "../components/ui";

const Block = ({ title, items }: { title: string; items: string[] }) => (
  <Card flex="1 1 340px"><h2>{title}</h2><ul className="plain">{items.map((i) => <li key={i}>{i}</li>)}</ul></Card>
);
const STATES = [
  ["Loading", "Fetching forecast…", "#EEF3F8", "#2D4F6E"], ["No data", "No EPA records for this location and date range.", "#F3F6F5", "#566663"],
  ["Missing weather data", "NOAA readings are missing for the latest day, so the forecast cannot use them.", "#FFF8E1", "#5C4300"],
  ["Model not trained", "No model has been trained yet. Run python -m scripts.train.", "#F3F6F5", "#566663"],
  ["Forecast unavailable", "The location's newest record is too far behind the rest of the data.", "#FFF8E1", "#5C4300"],
  ["API failure", "The data service did not respond. Try again.", "#FBEAEA", "#8A1F1F"],
];

export function Data() {
  const { locations } = useLocation2();
  const imp = useApi(() => api.importance(), []);
  const meta = useApi(() => api.meta(), []);
  return (
    <>
      <TitleBlock title="Data and Methods" sub="About the project, where the numbers come from, and how the model works" right={<Chip kind="primary">Primary Case Study: Dallas</Chip>} />
      <div className="row">
        <Block title="What it does" items={["Predicts daily average PM2.5 1 to 7 days ahead for Texas monitoring locations, with a likely range for each day", "Uses EPA air-quality data and NOAA weather data", `Covers ${locations.length} locations, with Dallas as the primary case study`, "Shows history, forecasts and how well the model performed"]} />
        <Block title="What is validated" items={["Every day ahead (1 to 7) has its own model and its own test scores", "Chronological split: train 2015–2022, validate 2023, test 2024–2025", "Compared with “same as today”, the usual level for the month, and a blend of the two", "NO₂, traffic, policy data and weather forecasts are not part of the model"]} />
      </div>
      <div className="row">
        <Block title="Known limits" items={["The model beats the baseline, but misses on the highest-pollution days", "From about day 4 on, forecasts are close to the usual level for the month", "One monitor represents each city", "Importance charts show what the model used, not what causes pollution", "Some cities have long gaps in their records, so fewer days are usable"]} />
        <Block title="Project" items={["Course project, UT Dallas, Fall 2026", "Instructor: Prof. Muhammad Ikram", "Team members: Sameer Vashisth, Ashrith Madamraju, Eshvar Thevar, Akshay Citigori, Ranvir Patil", "This forecast is an estimate produced for academic and research purposes. It is not an official health advisory."]} />
      </div>
      <Fold title="Data sources and pipeline" hint="Where the data comes from and the steps that turn it into forecasts">
      <div className="row">
        <Card title="EPA Air Quality System" hint="PM2.5, daily mean, µg/m³" flex="1 1 340px"><ul className="plain" style={{ fontSize: 15 }}><li>One monitor per location</li><li>Daily AQI kept for quality checks</li><li>Historical records, not live readings</li></ul></Card>
        <Card title="NOAA weather" hint="Daily station summaries" flex="1 1 340px"><ul className="plain" style={{ fontSize: 15 }}><li>Temperature (max, min, average), wind, fastest wind, rainfall, fog</li><li>Matched to the EPA monitor by city and date</li><li>Wildfire smoke level included as a feature</li></ul></Card>
      </div>
      <Card title="Pipeline" id="pp-h" flex="1 1 100%">
        <ol className="plain" style={{ paddingLeft: 22 }}>
          <li>Load the combined EPA and NOAA daily file for every city</li>
          <li>Drop duplicate city-date rows and keep days in order</li>
          <li>Build today's value, yesterday, 3- and 7-day averages, season, smoke, fog and regional Texas signals</li>
          <li>For each day ahead (1 to 7), keep only days whose target day is also present</li>
          <li>For each day ahead, split by date, fit a CatBoost model, validate on 2023, refit, then score the test years once</li>
          <li>Set each day's likely range from the model's 2023 misses (the middle 80%)</li>
        </ol>
      </Card>
      </Fold>
      <Fold title="Model inputs" hint="Every feature the model uses and its share of importance">
      <Card title="Model inputs" id="mi-h" hint="Features every model uses, with their share of importance in the 1-day-ahead model" flex="1 1 100%">
        <Async state={imp}>{(rows) => (
          <div className="tablewrap"><table style={{ minWidth: 520 }}><thead><tr><th>Input</th><th>Column</th><th>Importance</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.feature}><td style={{ fontWeight: 500 }}>{r.label}</td><td className="m" style={{ textAlign: "left", color: "var(--muted)" }}>{r.feature}</td><td className="m">{Math.round(r.importance * 100)}%</td></tr>)}
              <tr><td style={{ fontWeight: 500 }}>City</td><td className="m" style={{ textAlign: "left", color: "var(--muted)" }}>city_* (one per city)</td><td className="m" style={{ color: "var(--muted)" }}>hidden</td></tr></tbody></table></div>)}</Async>
      </Card>
      </Fold>
      <Fold title="Station pairs" hint="The EPA monitor and NOAA weather station used for each location">
      <Card title="Station pairs" id="sp-h" hint="Each location pairs one EPA monitor with one NOAA weather station" flex="1 1 100%">
        <div className="tablewrap"><table aria-labelledby="sp-h" style={{ minWidth: 760 }}>
          <thead><tr><th>Location</th><th>EPA site ID</th><th>NOAA station</th><th>Latitude, longitude</th><th>Days</th><th>First record</th><th>Last record</th></tr></thead>
          <tbody>{locations.map((l) => (
            <tr key={l.id} className={l.primary ? "hl" : ""}><td style={{ fontWeight: 500 }}>{l.name}</td><td className="m">{l.epaSiteId}</td><td className="m">{l.noaaId}</td>
              <td className="m">{l.lat == null ? "n/a" : `${fmt(l.lat, 3)}, ${fmt(l.lon, 3)}`}</td><td className="m">{int(l.matchedDays)}</td><td className="m">{l.firstDate}</td><td className="m">{l.lastDate}</td></tr>))}</tbody></table></div>
        <Async state={meta}>{(m) => <p style={{ fontSize: 14, color: "var(--muted)" }}>Model: {m.model}{m.trainedAt ? `, trained ${m.trainedAt.slice(0, 10)}` : ""}. Station names and distances are not in the dataset.</p>}</Async>
      </Card>
      </Fold>
      <Fold title="How the app reports problems" hint="The messages shown when data, weather or the model is unavailable">
      <Card title="Interface states" id="st-h" hint="How the app reports problems instead of showing blank space" flex="1 1 100%">
        <div className="row16">{STATES.map(([t, m, bg, fg]) => <div key={t} className="state" style={{ flex: "1 1 280px", background: bg, color: fg }}><b>{t}</b><p>{m}</p></div>)}</div>
      </Card>
      </Fold>
      <Foot left="Data: US EPA AQS and NOAA weather. Historical records, not live readings." />
    </>
  );
}
