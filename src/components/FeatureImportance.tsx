import { featureImportance } from '../data/forecastData'

const groupColor = {
  pm: 'var(--teal)',
  weather: 'var(--weather)',
  calendar: 'var(--calendar)',
}

export default function FeatureImportance() {
  const max = Math.max(...featureImportance.map((f) => f.pct))

  return (
    <section className="card">
      <div className="title-row">
        <h2 className="card-title">Model Feature Importance</h2>
        <span className="tag">Real model output</span>
      </div>
      <p className="card-sub">
        Top 8 of 12 inputs in the XGBoost model. Overall importance, not an explanation of this one
        prediction.
      </p>

      <div className="legend">
        <span><i className="sq" style={{ background: groupColor.pm }} /> Recent PM2.5</span>
        <span><i className="sq" style={{ background: groupColor.weather }} /> Weather</span>
        <span><i className="sq" style={{ background: groupColor.calendar }} /> Calendar and other</span>
      </div>

      <div className="bars">
        {featureImportance.map((f) => (
          <div className="bar-row" key={f.name}>
            <span className="bar-name">{f.name}</span>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{ width: `${(f.pct / max) * 100}%`, background: groupColor[f.group] }}
              />
            </div>
            <span className="bar-pct">{f.pct}%</span>
          </div>
        ))}
      </div>

      <p className="note">
        The model relied most heavily on current-day PM2.5 and the time of year. This shows what the
        model used, not what caused pollution.
      </p>
    </section>
  )
}