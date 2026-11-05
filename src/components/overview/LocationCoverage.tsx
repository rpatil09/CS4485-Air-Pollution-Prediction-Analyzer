import { DAYS_IN_PERIOD, locations } from '../../data/locationsData'

type LocationCoverageProps = {
  onOpenForecast: () => void
}

export default function LocationCoverage({ onOpenForecast }: LocationCoverageProps) {
  return (
    <section className="card">
      <h2 className="card-title">Location coverage</h2>
      <p className="card-sub">Select any row to open that location.</p>

      <div className="table-wrap">
        <table className="cov-table">
          <thead>
            <tr>
              <th>Location</th>
              <th className="num">EPA–NOAA<br />matched days</th>
              <th>Coverage</th>
              <th className="num">Avg PM2.5 (µg/m³)</th>
              <th className="num">Model MAE (µg/m³)</th>
              <th className="num">Data</th>
            </tr>
          </thead>
          <tbody>
            {locations.map((l) => {
              const coverage = (l.matchedDays / DAYS_IN_PERIOD) * 100
              return (
                <tr
                  key={l.name}
                  className={l.real ? 'row-primary' : ''}
                  onClick={l.real ? onOpenForecast : undefined}
                >
                  <td className="loc-name">
                    {l.name}
                    {l.real && <span className="tag tag-sm">Primary Case Study</span>}
                  </td>
                  <td className="num mono">{l.matchedDays.toLocaleString()}</td>
                  <td>
                    <div className="cov-cell">
                      <div className="cov-track">
                        <div className="cov-fill" style={{ width: `${coverage}%` }} />
                      </div>
                      <span className="mono">{coverage.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="num mono">{l.avgPm25.toFixed(1)}</td>
                  <td className={l.modelMae === null ? 'num mono soft' : 'num mono'}>
                    {l.modelMae === null ? 'Awaiting' : l.modelMae.toFixed(2)}
                  </td>
                  <td className="num">
                    {l.real ? <span className="tag tag-blue tag-sm">Real</span> : <span className="badge-mock">Mock</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <p className="card-sub" style={{ marginTop: 20 }}>
        Model MAE is shown only where a model has been trained and tested. “Awaiting” means no result yet, not zero.
      </p>
    </section>
  )
}