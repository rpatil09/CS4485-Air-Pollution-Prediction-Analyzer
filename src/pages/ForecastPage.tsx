import ForecastControls from '../components/ForecastControls'
import PredictionCard from '../components/PredictionCard'
import ForecastChart from '../components/ForecastChart'
import ObservationStats from '../components/ObservationStats'
import FeatureImportance from '../components/FeatureImportance'
import SeasonalPatterns from '../components/SeasonalPatterns'

export default function ForecastPage() {
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Forecast</h1>
          <p className="page-sub">Dallas, Texas · Dallas Hinton monitor · next-day average PM2.5</p>
        </div>
        <span className="tag">Primary Case Study</span>
      </div>

      <ForecastControls />

      <div className="grid-forecast">
        <PredictionCard />
        <ForecastChart />
      </div>

      <ObservationStats />

      <div className="grid-model">
        <FeatureImportance />
        <SeasonalPatterns />
      </div>

      <footer className="footer">
        <p>This forecast is an estimate produced for academic and research purposes. It is not an official health advisory.</p>
        <p>Data: US EPA AQS (site 481130069, POC 4) and NOAA ISD (Love Field), 2019–2024. Only the next-day forecast is validated.</p>
      </footer>
    </main>
  )
}