import { monthlyAverages } from '../data/forecastData'

export default function SeasonalPattern() {
  const max = Math.max(...monthlyAverages.map((m) => m.value))
  const peakIndex = monthlyAverages.findIndex((m) => m.value === max)

  return (
    <section className="card">
      <h2 className="card-title">Seasonal pattern</h2>
      <p className="card-sub">Average PM2.5 by month, 2019–2024 (µg/m³)</p>

      <div className="season-chart">
        {monthlyAverages.map((m, i) => (
          <div className="season-col" key={i}>
            <div
              className={i === peakIndex ? 'season-bar peak' : 'season-bar'}
              style={{ height: `${((m.value - 4) / (max - 4)) * 100}%` }}
              title={`${m.value} µg/m³`}
            >
              {i === peakIndex && <span className="season-peak">{m.value}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="season-axis">
        {monthlyAverages.map((m, i) => (
          <span key={i}>{m.month}</span>
        ))}
      </div>

      <p className="card-sub" style={{ marginTop: 24 }}>Highest in July (dark bar).</p>
    </section>
  )
}