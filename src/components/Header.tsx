const tabs = [
  'Texas Overview',
  'Forecast',
  'Historical Trends',
  'Model Evaluation',
  'Data & Stations',
  'About Project',
]

type HeaderProps = {
  activeTab: string
  onTabChange: (tab: string) => void
}

export default function Header({ activeTab, onTabChange }: HeaderProps) {
  return (
    <header className="header">
      <div className="brand">
        <div className="brand-logo">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <path
              d="M3 14c2.5 0 3-6 6-6s3.5 8 6 8 3-5 6-5"
              stroke="white"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <span className="brand-name">AirCast</span>
      </div>

      <nav className="nav">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={tab === activeTab ? 'nav-link active' : 'nav-link'}
            onClick={() => onTabChange(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      <button className="btn-outline">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Export CSV
      </button>
    </header>
  )
}