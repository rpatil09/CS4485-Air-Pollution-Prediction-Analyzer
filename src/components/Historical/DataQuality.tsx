import { useState } from 'react'
import { dataQualityLeft, dataQualityRight } from '../../data/historicalData'

export default function DataQuality() {
  const [open, setOpen] = useState(true)

  return (
    <section className="card">
      <div className="title-row">
        <h2 className="card-title">Data Quality and Monitoring Pair</h2>
        <span className="tag tag-blue">Real · Dallas pipeline</span>
        <button className="link-btn" onClick={() => setOpen(!open)}>
          {open ? 'Select to collapse' : 'Select to expand'}
        </button>
      </div>

      {open && (
        <div className="dq-grid">
          <dl className="dq-list">
            {dataQualityLeft.map((row) => (
              <div className="dq-row" key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          <dl className="dq-list">
            {dataQualityRight.map((row) => (
              <div className="dq-row" key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  )
}