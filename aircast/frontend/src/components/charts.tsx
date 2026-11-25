import { useState } from "react";
import { MONTH_NAMES, shortDate } from "../format";

const W = 780, H = 262, L = 44, R = 40, T = 16, B = 38;
export interface Pt { x: number; y: number }
export interface Series { name: string; points: Pt[]; dashed?: boolean; dashPattern?: string; color?: string; width?: number; dots?: boolean }


function niceMax(v: number) {
  const steps = [5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200];
  return steps.find((s) => s >= v) ?? Math.ceil(v / 50) * 50;
}

/** Line chart on a numeric x axis (timestamps). Optional vertical divider, reference line and highlighted point. */
export function LineChart(p: {
  series: Series[]; label: string; xTicks: { x: number; label: string }[]; refY?: number; divider?: { x: number; label: string };
  mark?: Pt & { text: string }; yMax?: number; xDomain?: [number, number]; height?: number; tooltip?: boolean;
  /** Shaded range drawn under the lines, e.g. a forecast range. */
  band?: { x: number; lo: number; hi: number }[]; bandColor?: string;
}) {
  const chartH = p.height ?? H;
  const [hovered, setHovered] = useState<Pt | null>(null);
  const xs = p.series.flatMap((s) => s.points.map((q) => q.x)).concat(p.mark ? [p.mark.x] : []);
  const [x0, x1] = p.xDomain ?? [Math.min(...xs), Math.max(...xs)];
  const ymax = p.yMax ?? niceMax(Math.max(...p.series.flatMap((s) => s.points.map((q) => q.y)), ...(p.band ?? []).map((b) => b.hi), p.mark?.y ?? 0, p.refY ?? 0) * 1.05);
  const X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R);
  const Y = (v: number) => chartH - B - (v / ymax) * (chartH - B - T);
  const ticks = [0, 1, 2, 3, 4].map((i) => (ymax / 4) * i);
  return (
    <svg viewBox={`0 0 ${W} ${chartH}`} width="100%" role="img" aria-label={p.label} style={{ display: "block", maxWidth: 820, margin: "0 auto" }}>
      <g stroke="#E6ECEA">{ticks.map((t) => <path key={t} d={`M${L} ${Y(t)}H${W - R}`} />)}</g>
      <g fontSize="13" fill="#566663" textAnchor="end">{ticks.map((t) => <text key={t} x={L - 8} y={Y(t) + 4}>{Math.round(t)}</text>)}</g>
      {p.band && p.band.length > 1 && (
        <polygon fill={p.bandColor ?? "#0E6B63"} fillOpacity="0.14"
          points={[...p.band.map((b) => `${X(b.x).toFixed(1)},${Y(b.hi).toFixed(1)}`), ...[...p.band].reverse().map((b) => `${X(b.x).toFixed(1)},${Y(b.lo).toFixed(1)}`)].join(" ")} />
      )}
      {p.refY != null && <path d={`M${L} ${Y(p.refY)}H${W - R}`} stroke="#2E9A58" strokeWidth="1.8" strokeDasharray="1 4" strokeLinecap="round" />}
      {p.divider && (<>
        <path d={`M${X(p.divider.x)} 8V${chartH - B}`} stroke="#566663" strokeWidth="1.6" />
        <text x={X(p.divider.x) - 8} y={22} fontSize="13" fontWeight="600" fill="#566663" textAnchor="end">{p.divider.label}</text>
      </>)}
      {p.series.map((s) => (
        <g key={s.name}>
          <polyline fill="none" stroke={s.color ?? "#10201E"} strokeWidth={s.width ?? 2.2} strokeLinejoin="round" strokeLinecap="round"
            strokeDasharray={s.dashPattern ?? (s.dashed ? "5 4" : undefined)} points={s.points.map((q) => `${X(q.x).toFixed(1)},${Y(q.y).toFixed(1)}`).join(" ")} />
          {s.dots && s.points.map((q, i) => <circle key={i} cx={X(q.x)} cy={Y(q.y)} r="3" fill={s.color ?? "#10201E"} />)}
          {p.tooltip && s.points.map((q, i) => (
            <circle
              key={`hover-${i}`}
              cx={X(q.x)}
              cy={Y(q.y)}
              r="5"
              fill="transparent"
              onMouseEnter={() => setHovered(q)}
              onMouseLeave={() => setHovered(null)}
            />
          ))}

        </g>
      ))}
      {p.mark && (<>
        <circle cx={X(p.mark.x)} cy={Y(p.mark.y)} r="6.5" fill="#0E6B63" stroke="#fff" strokeWidth="2" />
        <text x={X(p.mark.x) - 12} y={Y(p.mark.y) - 8} fontSize="14" fontWeight="600" fill="#0E6B63" textAnchor="end">{p.mark.text}</text>
      </>)}
      <g fontSize="13" fill="#566663" textAnchor="middle">{p.xTicks.map((t) => <text key={t.label + t.x} x={X(t.x)} y={chartH - 12}>{t.label}</text>)}</g>

        {p.tooltip && hovered && (
          <g>
            <rect x={Math.min(X(hovered.x) + 12, W - 195)} y={20} width={185} height={78} rx={8} fill="#fff" stroke="#DCE4E2" />
            <text x={Math.min(X(hovered.x) + 22, W - 185)} y={40} fontSize={13} fontWeight={600} fill="#10201E">
              {new Date(hovered.x).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
            </text>
            {["Actual", "Predicted"].filter((name) => p.series.some((s) => s.name.startsWith(name))).map((name, i) => {
              const match = p.series.find((s) => s.name.startsWith(name) && s.points.some((q) => q.x === hovered.x));
              const point = match?.points.find((q) => q.x === hovered.x);
              return <text key={name} x={Math.min(X(hovered.x) + 22, W - 185)} y={60 + i * 19} fontSize={13} fill={match?.color ?? "#10201E"}>
                {name}: {point?.y.toFixed(1) ?? "N/A"} µg/m³
              </text>;
            })}
          </g>
        )}
        
    </svg>
  );
}

export function dateTicks(x0: number, x1: number, n = 5) {
  return Array.from({ length: n }, (_, i) => { const x = x0 + ((x1 - x0) / (n - 1)) * i; return { x, label: shortDate(x) }; });
}
export function monthTicks(points: Pt[], monthsKeys: string[]) {
  // one label per year at January
  return monthsKeys.map((k, i) => ({ k, i })).filter(({ k }) => k.endsWith("-01")).map(({ k, i }) => ({ x: points[i].x, label: k.slice(0, 4) }));
}

export function Scatter({ points, label, max }: { points: Pt[]; label: string; max?: number }) {
  const m = max ?? niceMax(Math.max(...points.flatMap((q) => [q.x, q.y]), 10));
  const S = 300, O = 40;
  const px = (v: number) => O + (Math.min(v, m) / m) * S, py = (v: number) => S - (Math.min(v, m) / m) * S;
  const ticks = [0, 1, 2, 3, 4].map((i) => (m / 4) * i);
  return (
    <svg viewBox="0 -8 360 350" width="100%" role="img" aria-label={label} style={{ display: "block", maxWidth: 380, margin: "0 auto" }}>
      <g stroke="#E6ECEA">{ticks.map((t) => <g key={t}><path d={`M${O} ${py(t)}H${O + S}`} /><path d={`M${px(t)} 0V${S}`} /></g>)}</g>
      <g fontSize="13" fill="#566663" textAnchor="end">{ticks.map((t) => <text key={t} x={O - 8} y={py(t) + 4}>{Math.round(t)}</text>)}</g>
      <g fontSize="13" fill="#566663" textAnchor="middle">{ticks.map((t) => <text key={t} x={px(t)} y={S + 20}>{Math.round(t)}</text>)}</g>
      <path d={`M${O} ${S}L${O + S} 0`} stroke="#566663" strokeWidth="1.4" strokeDasharray="4 4" fill="none" />
      <g fill="#0E6B63" fillOpacity="0.4">{points.map((q, i) => <circle key={i} cx={px(q.x)} cy={py(q.y)} r="3" />)}</g>
      <text x={O + S / 2} y={S + 40} fontSize="13" fill="#566663" textAnchor="middle">Actual (µg/m³)</text>
      <text x={-S / 2} y="12" fontSize="13" fill="#566663" textAnchor="middle" transform="rotate(-90)">Predicted (µg/m³)</text>
    </svg>
  );
}

const BINS = [
  { min: 12, bg: "#0B5A53", fg: "#fff" }, { min: 10, bg: "#2F7770", fg: "#fff" }, { min: 8, bg: "#8FB9B4", fg: "#10201E" },
  { min: 6.5, bg: "#C3DAD6", fg: "#10201E" }, { min: -1, bg: "#E8F3F1", fg: "#10201E" },
];
export function Heatmap({ data }: { data: Record<string, (number | null)[]> }) {
  const years = Object.keys(data).sort();
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ minWidth: 520 }}>
        <div style={{ display: "grid", gridTemplateColumns: "44px repeat(12,1fr)", gap: 4, fontSize: 13, color: "#566663", marginBottom: 4 }}>
          <span />{MONTH_NAMES.map((m) => <span key={m} style={{ textAlign: "center" }}>{m}</span>)}
        </div>
        {years.map((y) => (
          <div key={y} style={{ display: "grid", gridTemplateColumns: "44px repeat(12,1fr)", gap: 4, marginBottom: 4 }}>
            <span style={{ fontSize: 13, color: "#566663", alignSelf: "center" }}>{y}</span>
            {data[y].map((v, i) => {
              const b = v == null ? null : BINS.find((x) => v >= x.min)!;
              return <span key={i} title={v == null ? "no data" : `${y}-${String(i + 1).padStart(2, "0")}: ${v.toFixed(1)} µg/m³`}
                style={{ height: 34, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--mono)", fontSize: 12.5,
                  background: b?.bg ?? "transparent", color: b?.fg ?? "#566663", border: v == null ? "1px dashed #7C8D8A" : "none" }}>{v == null ? "" : v.toFixed(1)}</span>;
            })}
          </div>
        ))}
        <div className="legend" style={{ marginTop: 10 }}>
          {[["under 6.5", "#E8F3F1"], ["6.5–8", "#C3DAD6"], ["8–10", "#8FB9B4"], ["10–12", "#2F7770"], ["12 and above", "#0B5A53"]].map(([l, c]) => (
            <span key={l}><i style={{ width: 14, height: 14, borderRadius: 3, background: c, display: "inline-block", border: "1px solid #C9D3D1" }} />{l}</span>))}
        </div>
      </div>
    </div>
  );
}

export function Diverging({ rows }: { rows: { label: string; value: number }[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {rows.map((r) => (
        <div key={r.label} className="barrow">
          <span className="name" style={{ flexBasis: 190 }}>{r.label}</span>
          <div className="bar" style={{ position: "relative", background: "#F3F6F5" }}>
            <i style={{ position: "absolute", top: 0, width: `${Math.abs(r.value) * 50}%`, left: r.value >= 0 ? "50%" : `${50 - Math.abs(r.value) * 50}%`, background: r.value >= 0 ? "#0E6B63" : "#5B8DB8" }} />
            <span style={{ position: "absolute", left: "50%", top: -2, bottom: -2, width: 1, background: "#7C8D8A" }} />
          </div>
          <span className="val" style={{ flexBasis: 56 }}>{r.value >= 0 ? "+" : "−"}{Math.abs(r.value).toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

export function StackedYears({ data }: { data: Record<string, { good: number; moderate: number; unhealthy: number }> }) {
  const years = Object.keys(data).sort();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="legend">
        <span><i style={{ width: 12, height: 12, borderRadius: 3, background: "#3DB46D", display: "inline-block" }} />Good (up to 9.0)</span>
        <span><i style={{ width: 12, height: 12, borderRadius: 3, background: "#F2D13B", display: "inline-block" }} />Moderate (9.1 to 35.4)</span>
        <span><i style={{ width: 12, height: 12, borderRadius: 3, background: "#F2923A", display: "inline-block" }} />Above 35.4</span>
      </div>
      {years.map((y) => {
        const d = data[y], t = d.good + d.moderate + d.unhealthy || 1;
        return (
          <div key={y} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14 }}>
            <span style={{ width: 40, color: "#566663" }}>{y}</span>
            <div style={{ flex: 1, display: "flex", height: 24, borderRadius: 6, overflow: "hidden" }} title={`${d.good} good, ${d.moderate} moderate, ${d.unhealthy} above 35.4`}>
              <span style={{ width: `${(d.good / t) * 100}%`, background: "#3DB46D", paddingLeft: 6, lineHeight: "24px", fontFamily: "var(--mono)", fontSize: 13 }}>{d.good}</span>
              <span style={{ width: `${(d.moderate / t) * 100}%`, background: "#F2D13B", paddingLeft: 6, lineHeight: "24px", fontFamily: "var(--mono)", fontSize: 13 }}>{d.moderate}</span>
              <span style={{ width: `${(d.unhealthy / t) * 100}%`, background: "#F2923A" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ColumnBars({ items, unit, highlight }: { items: { label: string; value: number }[]; unit?: string; highlight?: number }) {
  const m = Math.max(...items.map((i) => i.value), 0.0001) * 1.15, h = 130;
  const n = items.length, w = 440, bw = Math.min(52, (w - 20) / n - 14);
  return (
    <svg viewBox={`0 0 ${w} ${h + 40}`} width="100%" role="img" aria-label={items.map((i) => `${i.label} ${i.value.toFixed(1)}`).join(", ") + (unit ? ` ${unit}` : "")} style={{ display: "block" }}>
      <path d={`M10 ${h}H${w - 10}`} stroke="#DCE4E2" />
      {items.map((it, i) => {
        const x = 20 + i * ((w - 40) / n) + ((w - 40) / n - bw) / 2, bh = (it.value / m) * (h - 10);
        const hl = highlight === i;
        return (
          <g key={it.label}>
            <rect x={x} y={h - bh} width={bw} height={bh} rx="5" fill={hl ? "#0E6B63" : "#B7D9D3"} />
            <text x={x + bw / 2} y={h - bh - 6} fontSize="13" fontWeight="600" fill="#10201E" textAnchor="middle">{it.value.toFixed(1)}</text>
            <text x={x + bw / 2} y={h + 20} fontSize="13" fill="#566663" textAnchor="middle">{it.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

