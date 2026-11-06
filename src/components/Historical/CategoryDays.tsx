import { categoryDays } from '../../data/historicalData'

export default function CategoryDays() {
  return (
    <section className="card">
      <h2 className="card-title">Air quality category days per year</h2>
      <p className="card-sub">Days with EPA data only. Numbers inside bars are day counts.</p>

      <div className="legend">
        <span><i className="sq" style={{ background: 'var(--good)' }} /> Good (AQI 0–50)</span>
        <span><i className="sq" style={{ background: 'var(--moderate)' }} /> Moderate (51–100)</span>
        <span><i className="sq" style={{ background: 'var(--sensitive)' }} /> Sensitive groups and above (101+)</span>
      </div>

      <div className="cat-rows">
        {categoryDays.map((y) => {
          const total = y.good + y.moderate + y.sensitive
          return (
            <div className="cat-row" key={y.year}>
              <span className="cat-year">{y.year}</span>
              <div className="cat-bar">
                <span style={{ width: `${(y.good / total) * 100}%`, background: 'var(--good)' }}>
                  {y.good}
                </span>
                <span style={{ width: `${(y.moderate / total) * 100}%`, background: 'var(--moderate)' }}>
                  {y.moderate}
                </span>
                {y.sensitive > 0 && (
                  <span
                    style={{ width: `${(y.sensitive / total) * 100}%`, background: 'var(--sensitive)' }}
                    title={`${y.sensitive} day(s) AQI 101+`}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}