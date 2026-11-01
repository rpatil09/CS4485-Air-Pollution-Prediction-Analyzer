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
import { monthNames, monthlySeries, yearlyAverages } from '../../data/historicalData'

export default function MonthlyTrendChart() {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2 className="card-title">Monthly average PM2.5</h2>
          <p className="card-sub">Each point is one month's average of daily readings</p>
        </div>
        <div className="legend legend-tight">
          <span><i className="lg-solid" /> Monthly average</span>
          <span><i className="lg-dotted lg-green" /> Good-air limit (9.0 µg/m³)</span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={340}>
        <LineChart data={monthlySeries} margin={{ top: 20, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="x"
            type="number"
            domain={[2019, 2024 + 11 / 12]}
            ticks={[2019.2, 2020.2, 2021.2, 2022.2, 2023.2, 2024.2]}
            tickFormatter={(x: number) => String(Math.floor(x))}
            tickLine={false}
            tickMargin={10}
            axisLine={{ stroke: 'var(--grid)' }}
            tick={{ fill: 'var(--text-soft)', fontSize: 15 }}
          />
          <YAxis
            domain={[0, 16]}
            ticks={[0, 4, 8, 12, 16]}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tick={{ fill: 'var(--text-soft)', fontSize: 15 }}
          />
          <Tooltip
            labelFormatter={(x) => {
              const numericX = Number(x)
              if (!Number.isFinite(numericX)) return ''

              const year = Math.floor(numericX)
              const month = Math.round((numericX - year) * 12)
              return `${monthNames[month] ?? monthNames[0]} ${year}`
            }}
            formatter={(v) => `${v} µg/m³`}
          />

          {[2020, 2021, 2022, 2023, 2024].map((year) => (
            <ReferenceLine key={year} x={year} stroke="var(--grid)" />
          ))}
          <ReferenceLine y={9} stroke="var(--good)" strokeDasharray="3 4" strokeWidth={1.5} />

          <Line
            type="linear"
            dataKey="value"
            stroke="var(--text)"
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>

      <div className="yearly-row">
        <span className="yearly-label">Yearly average</span>
        {yearlyAverages.map((y) => (
          <span key={y.year} className="yearly-item">
            {y.year}{' '}
            <b className={y.value >= 10 ? 'yearly-high' : ''}>{y.value.toFixed(1)}</b>
          </span>
        ))}
      </div>
    </section>
  )
}