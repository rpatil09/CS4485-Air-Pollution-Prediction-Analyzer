import { useState } from 'react'
import Header from './components/Header'
import TexasOverviewPage from './pages/TexasOverviewPage'
import ForecastPage from './pages/ForecastPage'

export default function App() {
  const [activeTab, setActiveTab] = useState('Texas Overview')

  return (
    <>
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === 'Texas Overview' && (
        <TexasOverviewPage onOpenForecast={() => setActiveTab('Forecast')} />
      )}
      {activeTab === 'Forecast' && <ForecastPage />}

      {(activeTab === 'Model Evaluation' || activeTab === 'Data and Methods') && (
        <main className="page">
          <h1>{activeTab}</h1>
          <p className="page-sub">This page is coming soon.</p>
        </main>
      )}
    </>
  )
}