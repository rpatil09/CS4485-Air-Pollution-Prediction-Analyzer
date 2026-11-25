import { fmt } from "../format";
import type { Scores } from "../types";

export type ComparisonMetric = "testRmse" | "testMae" | "validationRmse" | "testR2";
export interface ComparisonDisplay { view: "table" | "chart"; metric: ComparisonMetric }
export interface ComparisonChartRow {
  id: string; label: string; validation: Scores | null; test: Scores | null; active?: boolean;
}
export const COMPARISON_METRICS: Record<ComparisonMetric, { label: string; unit: string; direction: string }> = {
  testRmse: { label: "Test RMSE", unit: "µg/m³", direction: "Lower is better" },
  testMae: { label: "Test MAE", unit: "µg/m³", direction: "Lower is better" },
  validationRmse: { label: "Validation RMSE", unit: "µg/m³", direction: "Lower is better" },
  testR2: { label: "Test R²", unit: "", direction: "Higher is better" },
};
const COLORS: Record<string, string> = {
  linear: "#0072B2", randomForest: "#009E73", xgboost: "#D55E00", catboostCurrent: "#7C3AED",
};
export function comparisonValue(row: ComparisonChartRow, metric: ComparisonMetric): number | null {
  const value = metric === "testMae" ? row.test?.mae : metric === "validationRmse" ? row.validation?.rmse
    : metric === "testR2" ? row.test?.r2 : row.test?.rmse;
  return value != null && Number.isFinite(value) ? value : null;
}

export function ModelComparisonBars({ rows, metric }: { rows: ComparisonChartRow[]; metric: ComparisonMetric }) {
  const metadata = COMPARISON_METRICS[metric];
  const values = rows.map((r) => comparisonValue(r, metric));
  const finite = values.filter((v): v is number => v !== null);
  const min = Math.min(0, ...finite), max = metric === "testR2" ? Math.max(1, ...finite) : Math.max(1, ...finite) * 1.12;
  const width = 960, left = 270, right = 100, top = 30, rowHeight = 60, bottom = 40;
  const height = top + rows.length * rowHeight + bottom, axisY = height - bottom + 4;
  const X = (value: number) => left + ((value - min) / (max - min)) * (width - left - right);
  const ticks = Array.from({ length: 5 }, (_, i) => min + (max - min) * i / 4);
  return <figure style={{ margin: 0 }}>
    <figcaption className="hint" style={{ marginBottom: 12 }}><b>{metadata.label}{metadata.unit ? ` (${metadata.unit})` : ""}</b> · {metadata.direction}. {metric === "testR2" ? "Bars extend from zero; negative values are worse than predicting the test-set mean." : "Bars start at zero; shorter bars mean smaller errors."}</figcaption>
    <div style={{ overflowX: "auto" }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img"
        aria-label={`${metadata.label}. ${metadata.direction}. ${rows.map((row, i) => `${row.label}: ${values[i] == null ? "not evaluated" : fmt(values[i], 3)}`).join("; ")}`}
        style={{ display: "block", minWidth: 650 }}>
        {rows.map((row, i) => row.active && <rect key={row.id} x="0" y={top + i * rowHeight + 3} width={width} height={rowHeight - 6} rx="8" fill="#E3F1EE" />)}
        <g stroke="#DCE4E2">{ticks.map((tick) => <path key={tick} d={`M${X(tick)} ${top}V${axisY}`} />)}</g>
        <path d={`M${X(0)} ${top}V${axisY}`} stroke="#64748B" strokeWidth="1.5" />
        {rows.map((row, i) => {
          const value = values[i], y = top + i * rowHeight + rowHeight / 2, color = COLORS[row.id] ?? "#64748B";
          return <g key={row.id}>
            <rect x="14" y={y - 5} width="10" height="10" rx="2" fill={color} />
            <text x="34" y={y + 5} fontSize="15" fontWeight={row.active ? 600 : 500} fill="#10201E">{row.label}</text>
            {value != null && <rect x={Math.min(X(0), X(value))} y={y - 13} width={Math.abs(X(value) - X(0))} height="26" rx="4" fill={color}>
              <title>{`${row.label}: ${fmt(value, 3)} ${metadata.unit}`}</title>
            </rect>}
            <text x={width - 16} y={y + 5} textAnchor="end" fontSize="15" fontWeight={row.active ? 600 : 500} fill="#10201E">{value == null ? "Pending" : fmt(value, 3)}</text>
          </g>;
        })}
        <g fill="#566663" fontSize="13" textAnchor="middle">{ticks.map((tick) => <text key={tick} x={X(tick)} y={axisY + 23}>{fmt(tick, metric === "testR2" ? 2 : 1)}</text>)}</g>
      </svg>
    </div>
  </figure>;
}
