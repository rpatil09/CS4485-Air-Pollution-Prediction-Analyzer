import { useState } from 'react'
import Header from './components/Header'
import ForecastPage from './pages/ForecastPage'
import HistoricalPage from './pages/HistoricalPage'

export default function App() {
  const [activeTab, setActiveTab] = useState('Forecast')

  return (
    <>
      <Header activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === 'Texas Overview' && <HistoricalPage />}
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