import { Fragment } from 'react'
import { monthNames, monthlyByYear, years } from '../../data/historicalData'

// Which color band a value falls in. Matches the legend.
const bands = [
  { label: 'under 6.5', max: 6.5, className: 'heat-1' },
  { label: '6.5–8', max: 8, className: 'heat-2' },
  { label: '8–10', max: 10, className: 'heat-3' },
  { label: '10–12', max: 12, className: 'heat-4' },
  { label: '12 and above', max: Infinity, className: 'heat-5' },
]

function bandFor(value: number) {
  return bands.find((b) => value < b.max)!.className
}

export default function YearMonthHeatmap() {
  return (
    <section className="card">
      <h2 className="card-title">Year by month</h2>
      <p className="card-sub">Average PM2.5 (µg/m³). Darker means more particulate pollution.</p>

      <div className="legend">
        {bands.map((b) => (
          <span key={b.label}><i className={`sq-lg ${b.className}`} /> {b.label}</span>
        ))}
        <span><i className="sq-lg heat-empty" /> no data</span>
      </div>

      <div className="heatmap">
        {/* Header row: empty corner, then the 12 month names */}
        <span />
        {monthNames.map((m) => (
          <span key={m} className="heat-month">{m}</span>
        ))}

        {/* One row per year: the year label, then 12 cells */}
        {years.map((year) => (
          <Fragment key={year}>
            <span className="heat-year">{year}</span>
            {monthlyByYear[year].map((value, m) => (
              <span
                key={`${year}-${m}`}
                className={value === null ? 'heat-cell heat-empty' : `heat-cell ${bandFor(value)}`}
                title={`${monthNames[m]} ${year}: ${value ?? 'no data'}`}
              >
                {value?.toFixed(1)}
              </span>
            ))}
          </Fragment>
        ))}
      </div>
    </section>
  )
}