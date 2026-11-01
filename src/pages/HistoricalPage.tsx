import HistoricalControls from "../components/Historical/HistoricalControls";
import SummaryStats from "../components/Historical/SummaryStats";
import MonthlyTrendChart from "../components/Historical/MonthlyTrendChart";

export default function HistoricalPage() {
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Historical Trends</h1>
          <p className="page-sub">Dallas, Texas · Dallas Hinton monitor · PM2.5 · 2019–2024</p>
        </div>
        <span className="tag">Primary Case Study</span>
      </div>

      <HistoricalControls />
      <SummaryStats />
      <MonthlyTrendChart />

      <footer className="footer footer-tight">
        <p>Data: US EPA AQS (site 481130069, POC 4), 2019–2024. September 2024 has no data. Historical records, not live readings.</p>
        <p>Category counts use EPA's daily AQI values.</p>
      </footer>
    </main>
  )
}