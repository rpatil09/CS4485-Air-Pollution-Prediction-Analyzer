import { useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { chartData } from '../data/forecastData'

const ranges = ['30D', '90D', '1Y'] as const

export default function ForecastChart() {
  const [range, setRange] = useState<(typeof ranges)[number]>('30D')
  const lastObserved = chartData[chartData.length - 2].date

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Observed and predicted PM2.5</h2>
          <p className="card-sub">Dallas Hinton, last 30 days to Dec 31, 2024</p>
        </div>
        <div className="segmented">
          {ranges.map((r) => (
            <button key={r} className={r === range ? 'selected' : ''} onClick={() => setRange(r)}>
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="legend">
        <span><i className="lg-solid" /> Observed</span>
        <span><i className="lg-dashed" /> Predicted</span>
        <span><i className="lg-vline" /> Forecast begins</span>
        <span><i className="lg-dotted" /> Good-air limit 9.0</span>
      </div>

      <div className="chart-box">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData} margin={{ top: 20, right: 40, left: -10, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="date"
              ticks={['Dec 2', 'Dec 9', 'Dec 16', 'Dec 23', 'Dec 30']}
              tickLine={false}
              tickMargin={10}
              axisLine={{ stroke: 'var(--grid)' }}
              tick={{ fill: 'var(--text-soft)', fontSize: 13 }}
            />
            <YAxis
              domain={[0, 25]}
              ticks={[0, 5, 10, 15, 20, 25]}
              tickLine={false}
              tickMargin={8}
              axisLine={false}
              tick={{ fill: 'var(--text-soft)', fontSize: 13 }}
            />
            <Tooltip formatter={(v) => `${v} µg/m³`} />

            <ReferenceLine y={9} stroke="var(--teal)" strokeDasharray="2 4" strokeWidth={1.5} />
            <ReferenceLine
              x={lastObserved}
              stroke="var(--text)"
              label={{ value: 'Forecast begins', position: 'insideTopRight', fontSize: 12, fill: 'var(--text-soft)', fontWeight: 600 }}
            />

            <Line
              type="linear"
              dataKey="observed"
              isAnimationActive={false}
              stroke="var(--text)"
              strokeWidth={2}
              dot={false}
              connectNulls={false}
            />
            <Line
              type="linear"
              dataKey="predicted"
              isAnimationActive={false}
              stroke="var(--teal)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={(props) => {
                const { cx, cy, index } = props as { cx: number; cy: number; index: number }
                if (index !== chartData.length - 1) return <g key={index} />
                return (
                  <g key={index}>
                    <circle cx={cx} cy={cy} r={6} fill="var(--teal)" />
                    <text x={cx} y={cy + 28} textAnchor="end" fill="var(--teal)" fontSize={13} fontWeight={600}>
                      Predicted 5.0
                    </text>
                  </g>
                )
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}