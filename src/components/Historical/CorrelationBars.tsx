import { correlations } from '../../data/historicalData'

export default function CorrelationBars() {
  // The strongest correlation fills half the track; others scale to it.
  const maxAbs = Math.max(...correlations.map((c) => Math.abs(c.r)))

  return (
    <section className="card">
      <h2 className="card-title">Relationship with next-day PM2.5</h2>
      <p className="card-sub">Correlation from −1 to +1. It shows association, not cause.</p>

      <div className="bars corr-bars">
        {correlations.map((c) => {
          const width = (Math.abs(c.r) / maxAbs) * 50 // % of the whole track
          const positive = c.r >= 0
          return (
            <div className="bar-row" key={c.name}>
              <span className="bar-name">{c.name}</span>
              <div className="corr-track">
                <div
                  className="corr-fill"
                  style={{
                    width: `${width}%`,
                    left: positive ? '50%' : `${50 - width}%`,
                    background: positive ? 'var(--teal)' : 'var(--weather)',
                  }}
                />
                <div className="corr-zero" />
              </div>
              <span className="bar-pct mono">
                {positive ? '+' : '−'}
                {Math.abs(c.r).toFixed(2)}
              </span>
            </div>
          )
        })}
      </div>

      <p className="card-sub" style={{ marginTop: 24 }}>
        PM2.5 today is strongly associated with PM2.5 tomorrow. Weather associations are weaker.
      </p>
    </section>
  )
}