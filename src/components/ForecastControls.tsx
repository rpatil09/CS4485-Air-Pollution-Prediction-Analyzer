import { useState } from 'react'

export default function ForecastControls() {
  const [location, setLocation] = useState('dallas')
  const [site, setSite] = useState('481130069')
  const [pollutant, setPollutant] = useState<'pm25' | 'no2'>('pm25')

  return (
    <section className="card controls">
      <div className="controls-row">
        <label className="field field-wide">
          <span className="field-label">Location</span>
          <select value={location} onChange={(e) => setLocation(e.target.value)}>
            <option value="dallas">Dallas — Primary Case Study</option>
          </select>
        </label>

        <label className="field">
          <span className="field-label">Monitor site</span>
          <select value={site} onChange={(e) => setSite(e.target.value)}>
            <option value="481130069">Dallas Hinton · 481130069</option>
          </select>
        </label>

        <div className="field">
          <span className="field-label">Pollutant</span>
          <div className="segmented">
            <button
              className={pollutant === 'pm25' ? 'selected' : ''}
              onClick={() => setPollutant('pm25')}
            >
              PM2.5
            </button>
            <button disabled className="muted">
              NO₂ (planned)
            </button>
          </div>
        </div>

        <div className="field">
          <span className="field-label">Forecast target</span>
          <div className="pill-box">Next day, validated</div>
        </div>
      </div>

      <button className="btn-primary">
        <span className="play">▶</span> Update forecast
      </button>
    </section>
  )
}