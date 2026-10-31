import { useState } from "react";

export default function HistoricalControls() {
  const [location, setLocation] = useState('dallas')
  const [compare, setCompare] = useState('none')
  const [from, setFrom] = useState('2019-01-01')
  const [to, setTo] = useState('2024-12-31')

  return (
    <section className="card hist-controls">
        <label className="field hc-location">
         <span className="field-label">Location</span>
        <select value={location} onChange={(e) => setLocation(e.target.value)}>
          <option value="dallas">Dallas — Primary Case Study</option>
        </select>
      </label> 

        <label className="field hc-compare">
            <span className="field-label">Compare with</span>
        <select value={compare} onChange={(e) => setCompare(e.target.value)}>
          <option value="none">No comparison</option>
        </select>
      </label> 

        <label className="field hc-from">
            <span className="field-label">From</span>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
      </label> 

        <label className="field hc-to">
             <span className="field-label">To</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </label>

       <div className="field hc-pollutant">
        <span className="field-label">Pollutant</span>
        <div className="segmented">
          <button className="selected">PM2.5</button>
          <button disabled className="muted">NO₂ (planned)</button>
        </div>
      </div>

      <button className="btn-primary hc-update">Update</button>
    </section>

  )

}