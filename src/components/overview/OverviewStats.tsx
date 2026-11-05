import { DAYS_IN_PERIOD, locations } from '../../data/locationsData'

// Average coverage across all 23 locations, as a percentage
const avgCoverage =
  (locations.reduce((sum, l) => sum + l.matchedDays / DAYS_IN_PERIOD, 0) / locations.length) * 100

const stats = [
  {
    label: 'Monitoring locations',
    badge: 'Demo list',
    value: String(locations.length),
    note: 'Texas cities with an EPA monitor and NOAA weather station',
  },
  {
    label: 'Dataset period',
    badge: null,
    value: '2019–2024',
    note: 'Jan 1, 2019 to Dec 31, 2024 · 2,192 days',
  },
  {
    label: 'Total usable observations',
    badge: 'Includes mock',
    value: '39,845',
    note: 'Days with complete inputs and a next-day value',
  },
  {
    label: 'Average data coverage',
    badge: 'Includes mock',
    value: `${avgCoverage.toFixed(1)}%`,
    note: 'Matched EPA–NOAA days ÷ days in period',
  },
]

export default function OverviewStats() {
  return (
    <div className="summary-grid">
      {stats.map((s) => (
        <div className="card stat" key={s.label}>
          <div className="stat-top">
            <span className="stat-label">{s.label}</span>
            {s.badge && <span className="badge-mock">{s.badge}</span>}
          </div>
          <div className="stat-value stat-value-lg">{s.value}</div>
          <div className="stat-note">{s.note}</div>
        </div>
      ))}
    </div>
  )
}