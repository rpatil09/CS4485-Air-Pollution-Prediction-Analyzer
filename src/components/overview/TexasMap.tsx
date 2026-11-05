import { locations, texasOutline } from '../../data/locationsData'

// Map size in SVG units. The SVG stretches to fit the card; these just set the shape.
const WIDTH = 1000
const HEIGHT = 860
const PAD = 30

// Bounding box of Texas
const MIN_LON = -106.65
const MAX_LON = -93.5
const MIN_LAT = 25.84
const MAX_LAT = 36.5

// Turn longitude/latitude into x/y inside the SVG.
// Longitude lines are closer together this far north, so x is squeezed by cos(31°).
const lonScale = Math.cos((31 * Math.PI) / 180)
const scale = Math.min(
  (WIDTH - 2 * PAD) / ((MAX_LON - MIN_LON) * lonScale),
  (HEIGHT - 2 * PAD) / (MAX_LAT - MIN_LAT),
)

function project(lon: number, lat: number) {
  return {
    x: PAD + (lon - MIN_LON) * lonScale * scale,
    y: PAD + (MAX_LAT - lat) * scale, // y grows downward in SVG, so flip latitude
  }
}

type TexasMapProps = {
  onOpenForecast: () => void
}

export default function TexasMap({ onOpenForecast }: TexasMapProps) {
  const outlinePoints = texasOutline
    .map(([lon, lat]) => {
      const p = project(lon, lat)
      return `${p.x},${p.y}`
    })
    .join(' ')

  return (
    <section className="card">
      <h2 className="card-title">Where AirCast has data</h2>
      <p className="card-sub">Select a location to open its forecast.</p>

      <div className="legend">
        <span><i className="map-dot-key map-dot-key-primary" /> Primary Case Study: Dallas</span>
        <span><i className="map-dot-key" /> Other supported location (placeholder)</span>
      </div>

      <svg className="tx-map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Map of Texas monitoring locations">
        <polygon points={outlinePoints} className="tx-shape" />

        {/* Placeholder cities first, so Dallas is drawn on top */}
        {locations
          .filter((l) => !l.real)
          .map((l) => {
            const p = project(l.lon, l.lat)
            return (
              <g key={l.name} className="tx-city">
                <title>{`${l.name} (placeholder)`}</title>
                <circle cx={p.x} cy={p.y} r={13} className="tx-ring" />
                <circle cx={p.x} cy={p.y} r={9} className="tx-dot" />
              </g>
            )
          })}

        {locations
          .filter((l) => l.real)
          .map((l) => {
            const p = project(l.lon, l.lat)
            return (
              <g key={l.name} className="tx-city tx-primary" onClick={onOpenForecast}>
                <title>{`${l.name} · open forecast`}</title>
                <circle cx={p.x} cy={p.y} r={19} className="tx-ring" />
                <circle cx={p.x} cy={p.y} r={14} className="tx-dot" />
                <rect x={p.x + 28} y={p.y - 22} width={322} height={44} rx={8} className="tx-label-bg" />
                <text x={p.x + 44} y={p.y + 8} className="tx-label">Dallas · Primary Case Study</text>
              </g>
            )
          })}
      </svg>
    </section>
  )
}