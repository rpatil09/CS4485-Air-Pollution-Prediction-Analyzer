import { forecast } from '../data/forecastData'

function markerPercent(pm: number) {
    const breaks = [0, 9, 35.4, 55.4, 125.4]
    for(let i = 0; i < 4; i++) {
        if(pm <= breaks[i + 1]) {
        const within = (pm - breaks[i]) / (breaks[i + 1] - breaks[i])
        return (i + within) * 25
        }
    }

    return 100
}

export default function PredictionCard() {
  return (
    <section className="card">
      <h2 className="card-title">Predicted PM2.5 for Tomorrow</h2>
      <p className="card-sub">{forecast.dateLabel}</p>

      <div className="big-number">
        {forecast.value.toFixed(1)}
        <span className="big-unit">µg/m³</span>
      </div>

      <div className="aqi-badge">
        <span className="dot" /> AQI {forecast.aqi} · {forecast.category}
      </div>

      <div className="aqi-scale">
        <div className="aqi-marker" style={{ left: `${markerPercent(forecast.value)}%` }} />
        <div className="aqi-bar">
          <span style={{ background: 'var(--good)' }} />
          <span style={{ background: 'var(--moderate)' }} />
          <span style={{ background: 'var(--sensitive)' }} />
          <span style={{ background: 'var(--unhealthy)' }} />
        </div>
        <div className="aqi-labels">
          <span>Good</span>
          <span>Moderate</span>
          <span>Sensitive</span>
          <span>Unhealthy+</span>
        </div>
      </div>

      <dl className="details">
        <dt>Last data observation</dt>
        <dd>{forecast.lastObservation}</dd>
        <dt>Model used</dt>
        <dd>{forecast.model}</dd>
        <dt>Prediction interval</dt>
        <dd className="soft">{forecast.interval}</dd>
      </dl>
    </section>
  )
}