type DallasCardProps = {
  onOpenForecast: () => void
}

const details = [
  { label: 'EPA monitor', value: 'Dallas Hinton · 481130069', mono: false },
  { label: 'NOAA station', value: 'Love Field · 72258013960', mono: false },
  { label: 'Matched days', value: '2,013', mono: true },
  { label: 'Average PM2.5', value: '9.1 µg/m³', mono: true },
  { label: 'Test MAE (2024)', value: '3.2 µg/m³', mono: true },
]

export default function DallasCard({ onOpenForecast }: DallasCardProps) {
  // Scrolls the page down to the Historical Trends heading
  function goToHistory() {
    document.getElementById('historical')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section className="card">
      <span className="tag tag-sm">Primary Case Study</span>
      <h2 className="card-title dallas-title">Dallas, Texas</h2>
      <p className="card-sub">Full pipeline connected: real EPA and NOAA data with trained models.</p>

      <dl className="dallas-details">
        {details.map((d) => (
          <div className="dallas-row" key={d.label}>
            <dt>{d.label}</dt>
            <dd className={d.mono ? 'mono' : ''}>{d.value}</dd>
          </div>
        ))}
      </dl>

      <div className="btn-row">
        <button className="btn-primary" onClick={onOpenForecast}>Open Dallas forecast</button>
        <button className="btn-outline" onClick={goToHistory}>Historical analysis</button>
      </div>
    </section>
  )
} 