import { HorizonSelect, LocationSelect } from "./ui";
export type EvaluationSection = "predictions" | "comparison" | "details";
export function EvaluationToolbar({ target, setTarget, horizon, setHorizon, section, setSection }: {
  target: "daily" | "weekly"; setTarget: (value: "daily" | "weekly") => void;
  horizon: number; setHorizon: (value: number) => void;
  section: EvaluationSection; setSection: (value: EvaluationSection) => void;
}) {
  return <section className="evaluation-toolbar" aria-label="Evaluation filters">
    <div className="controls" style={{ margin: 0 }}>
      <LocationSelect />
      <div className="field" style={{ flex: "1 1 230px" }}><label className="lbl" htmlFor="evaluation-target">Forecast target</label>
        <select id="evaluation-target" value={target} onChange={(e) => setTarget(e.target.value as "daily" | "weekly")}>
          <option value="daily">Daily PM2.5 · 1–7 days ahead</option><option value="weekly">Weekly median PM2.5 · next week</option>
        </select>
      </div>
      {target === "daily" && <HorizonSelect value={horizon} onChange={setHorizon} />}
    </div>
    <div className="seg" role="group" aria-label="Evaluation view">
      {([["predictions", "Predictions"], ["comparison", "Model comparison"], ["details", "Details & diagnostics"]] as const).map(([key, label]) =>
        <button type="button" key={key} aria-pressed={section === key} onClick={() => setSection(key)}>{label}</button>)}
    </div>
    <p className="hint" style={{ margin: 0 }}>{target === "daily" ? `Daily concentration, ${horizon} day${horizon === 1 ? "" : "s"} ahead.` : "Next calendar week's median concentration (not the average of seven daily forecasts)."} Location and view stay selected when changing the forecast target.</p>
  </section>;
}
