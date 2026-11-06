import { weekdayAverages } from '../../data/historicalData'

export default function WeekdayPattern() {
  const values = weekdayAverages.map((d) => d.value)
  const max = Math.max(...values)
  const min = Math.min(...values)

  return (
    <section className="card">
      <h2 className="card-title">Weekday pattern</h2>
      <p className="card-sub">Average PM2.5 by day of week (µg/m³)</p>

      <div className="week-chart">
        {weekdayAverages.map((d) => (
          <div className="week-col" key={d.day}>
            {/* Bars start at 0 here, so small differences stay small */}
            <div className="week-bar" style={{ height: `${(d.value / max) * 100}%` }}>
              <span className="week-value">{d.value.toFixed(1)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="week-axis">
        {weekdayAverages.map((d) => (
          <span key={d.day}>{d.day}</span>
        ))}
      </div>

      <p className="card-sub" style={{ marginTop: 24 }}>
        Almost flat, from {min.toFixed(1)} to {max.toFixed(1)}.
      </p>
    </section>
  )
}