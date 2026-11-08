import type { Location } from "../types";

const TX: [number, number][] = [[-103.04,36.50],[-100.00,36.50],[-100.00,34.56],[-99.20,34.20],[-98.10,34.10],[-97.10,33.75],[-96.60,33.85],[-95.50,33.90],[-94.50,33.65],[-94.04,33.55],[-94.04,31.99],[-93.70,31.00],[-93.52,31.00],[-93.80,30.00],[-93.85,29.70],[-94.70,29.35],[-95.30,28.90],[-96.40,28.30],[-97.20,27.70],[-97.40,26.90],[-97.15,25.95],[-98.20,26.05],[-99.10,26.40],[-99.50,27.50],[-100.30,28.30],[-101.00,29.40],[-102.40,29.80],[-102.70,29.70],[-103.20,29.00],[-104.50,29.65],[-104.90,30.60],[-106.50,31.75],[-106.65,32.00],[-103.06,32.00]];
const W = 640, H = 580;
const proj = (lon: number, lat: number): [number, number] => [(lon + 106.9) * 0.857 * 54, (36.75 - lat) * 54];
const PATH = "M" + TX.map(([lo, la]) => proj(lo, la).map((v) => v.toFixed(1)).join(" ")).join(" L") + " Z";

export function TexasMap({ locations, selected, onPick }: { locations: Location[]; selected?: string; onPick: (id: string) => void }) {
  const pts = locations.filter((l) => l.lat != null && l.lon != null);
  // draw the primary and selected markers last so they sit on top
  const ordered = [...pts].sort((a, b) => Number(a.primary || a.id === selected) - Number(b.primary || b.id === selected));
  return (
    <div className="maparea">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" role="img" aria-label={`Outline map of Texas with markers for ${pts.length} monitoring locations. Dallas is highlighted as the primary case study.`}>
        <path d={PATH} fill="#E8F3F1" stroke="#9FC4BE" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      {ordered.map((l) => {
        const [x, y] = proj(l.lon!, l.lat!);
        const big = l.primary, sel = l.id === selected;
        return (
          <button key={l.id} className="marker" style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, zIndex: big ? 5 : sel ? 4 : 1 }}
            title={`${l.name}: open forecast`} aria-label={`${l.name}, open forecast`} onClick={() => onPick(l.id)}>
            <i style={{ width: big ? 20 : 14, height: big ? 20 : 14, background: big ? "#0A3F3A" : "#7FA8C9", boxShadow: `0 0 0 ${big || sel ? 2 : 1}px ${big ? "#0E6B63" : sel ? "#0A3F3A" : "#2D4F6E"}` }} />
            {big && <span className="lab">{l.name} · Primary Case Study</span>}
          </button>
        );
      })}
    </div>
  );
}
