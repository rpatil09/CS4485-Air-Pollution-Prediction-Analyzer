import { summaryStats } from "../../data/historicalData";

export default function SummaryStats() {
    return (
        <div className="summary-grid">
            {summaryStats.map((s) => (
                <div className="card stat" key={s.label}>
                    <div className="stat-label">{s.label}</div>
                    <div className="stat-value">
                        {s.value}
                        {s.unit && <span className="stat-unit">{s.unit}</span>}
                    </div>
                  <div className="stat-note">{s.note}</div>
             </div>
             ))}
             </div>
           )
         }