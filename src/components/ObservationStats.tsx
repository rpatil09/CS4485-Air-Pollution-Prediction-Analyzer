import { latestObservation } from '../data/forecastData'

export default function ObservationStats() {
  return (
    <section>
      <h2 className="section-title">Latest Available Observation</h2>
      <p className="card-sub">
        Tue, Dec 31, 2024 · PM2.5 from EPA AQS · weather from NOAA ISD, Dallas Love Field ·
        historical records, not live readings
      </p>

      <div className="stat-grid">
        {latestObservation.map((s) => (
          <div className="card stat" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">
              {s.value}
              <span className="stat-unit">{s.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}