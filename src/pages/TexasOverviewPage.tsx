import OverviewStats from '../components/overview/OverviewStats'
import TexasMap from '../components/overview/TexasMap'
import DallasCard from '../components/overview/DallasCard'
import LocationCoverage from '../components/overview/LocationCoverage'
import HistoricalControls from '../components/Historical/HistoricalControls'
import SummaryStats from '../components/Historical/SummaryStats'
import MonthlyTrendChart from '../components/Historical/MonthlyTrendChart'
import YearMonthHeatMap from '../components/Historical/YearMonthHeatMap'
import CorrelationBars from '../components/Historical/CorrelationBars'
import CategoryDays from '../components/Historical/CategoryDays'
import WeekdayPattern from '../components/Historical/WeekdayPattern'
import DataQuality from '../components/Historical/DataQuality'

type TexasOverviewPageProps = {
  onOpenForecast: () => void
}

export default function TexasOverviewPage({ onOpenForecast }: TexasOverviewPageProps) {
  return (
    <main className="page">
      {/* ---------- Overview ---------- */}
      <div>
        <h1>Texas Overview</h1>
        <p className="page-sub">
          PM2.5 forecasting for 23 Texas locations using EPA air-quality data and NOAA weather data
        </p>
        <span className="tag page-tag">Primary Case Study: Dallas, Texas</span>
      </div>

      <div className="notice-warn">
        <b>Demo location list.</b> Only Dallas uses real EPA and NOAA results. The other 22 rows are
        mock placeholders from <code>locationsData.ts</code> and will be replaced when the final
        stations are chosen.
      </div>

      <OverviewStats />
      <TexasMap onOpenForecast={onOpenForecast} />
      <DallasCard onOpenForecast={onOpenForecast} />

      {/* ---------- Historical trends ---------- */}
      <div id="historical">
        <h2 className="section-title-lg">Historical Trends</h2>
        <p className="page-sub">
          Dallas, Texas (Primary Case Study) · PM2.5 · 2019–2024. Pick another location below.
        </p>
      </div>

      <HistoricalControls />
      <SummaryStats />
      <MonthlyTrendChart />
      <YearMonthHeatMap />
      <CorrelationBars />
      <CategoryDays />
      <WeekdayPattern />
      <DataQuality />

      {/* ---------- All locations ---------- */}
      <LocationCoverage onOpenForecast={onOpenForecast} />

      <footer className="footer footer-split">
        <p>Data: US EPA AQS PM2.5 and NOAA ISD weather, 2019–2024. Historical records, not live readings.</p>
        <p>This is an academic research estimate, not an official health advisory.</p>
      </footer>
    </main>
  )
}