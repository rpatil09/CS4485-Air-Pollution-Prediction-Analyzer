import { useState } from "react";
import type { ReactNode } from "react";
import { ApiError } from "../api";
import { useLocation2 } from "../hooks";
import type { AsyncState } from "../hooks";

export const Chip = ({ kind, children }: { kind: "primary" | "real" | "demo" | "wait"; children: ReactNode }) => <span className={`chip ${kind}`}>{children}</span>;

export function Tile({ label, value, unit, note, hl, chip }: { label: string; value: ReactNode; unit?: string; note?: ReactNode; hl?: boolean; chip?: ReactNode }) {
  return (
    <div className={`tile${hl ? " hl" : ""}`}>
      <div className="t"><span>{label}</span>{chip}</div>
      <div className="v"><b>{value}</b>{unit && <span>{unit}</span>}</div>
      {note && <div className="n">{note}</div>}
    </div>
  );
}

export function Card({ title, hint, how, chip, children, flex, id }: { title?: string; hint?: ReactNode; how?: ReactNode; chip?: ReactNode; children: ReactNode; flex?: string; id?: string }) {
  return (
    <section className="card" style={flex ? { flex } : undefined} aria-labelledby={id}>
      {title && (
        <div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 12px" }}><h2 id={id}>{title}</h2>{chip}</div>
          {hint && <p className="hint">{hint}</p>}
        </div>
      )}
      {how && <p className="how"><b>How to read it:</b> {how}</p>}
      {children}
    </section>
  );
}

/** A closed-by-default section: a one-line header the reader can open to see the detail underneath. */
export function Fold({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span><span className="ft">{title}</span>{hint && <span className="fh">{hint}</span>}</span>
        <span className="fa">{open ? "Hide" : "Show"}</span>
      </button>
      {open && <div className="foldbody">{children}</div>}
    </>
  );
}

export const TitleBlock = ({ title, sub, right }: { title: string; sub: ReactNode; right?: ReactNode }) => (
  <div className="titleblock"><div><h1>{title}</h1><p className="sub">{sub}</p></div>{right}</div>
);

/** Dropdown for how many days ahead (1 = tomorrow). */
export function HorizonSelect({ value, onChange, max = 7, id = "horizon", label = "Days ahead" }: { value: number; onChange: (h: number) => void; max?: number; id?: string; label?: string }) {
  return (
    <div className="field" style={{ flex: "1 1 180px" }}>
      <label className="lbl" htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: max }, (_, i) => i + 1).map((h) => <option key={h} value={h}>{h === 1 ? "Day 1 (tomorrow)" : `Day ${h}`}</option>)}
      </select>
    </div>
  );
}

export function Legend({ items }: { items: { kind: "obs" | "pred" | "good" | "div" | "band"; label: string }[] }) {
  return (
    <div className="legend">
      {items.map((i) => (
        <span key={i.label}>
          <svg width="24" height="12" aria-hidden="true">
            {i.kind === "obs" && <path d="M0 6h24" stroke="#10201E" strokeWidth="2.4" />}
            {i.kind === "pred" && <path d="M0 6h24" stroke="#0E6B63" strokeWidth="2.4" strokeDasharray="5 3" />}
            {i.kind === "good" && <path d="M0 6h24" stroke="#2E9A58" strokeWidth="1.8" strokeDasharray="1 4" strokeLinecap="round" />}
            {i.kind === "div" && <path d="M12 0v12" stroke="#566663" strokeWidth="1.6" />}
            {i.kind === "band" && <rect x="0" y="1" width="24" height="10" rx="2" fill="#0E6B63" fillOpacity="0.18" />}
          </svg>
          {i.label}
        </span>
      ))}
    </div>
  );
}

const STATE_COPY: Record<string, { title: string; tone: "info" | "warn" | "err" | "wait" }> = {
  no_data: { title: "No data", tone: "wait" },
  missing_weather: { title: "Missing weather data", tone: "warn" },
  model_not_trained: { title: "Model not trained", tone: "wait" },
  forecast_unavailable: { title: "Forecast unavailable", tone: "warn" },
  api_failure: { title: "API failure", tone: "err" },
  bad_request: { title: "Request problem", tone: "err" },
};
const TONE_STYLE = {
  info: { background: "#EEF3F8", color: "#2D4F6E" }, warn: { background: "#FFF8E1", color: "#5C4300" },
  err: { background: "#FBEAEA", color: "#8A1F1F" }, wait: { background: "#F3F6F5", color: "#566663" },
};

export function ErrorPanel({ error }: { error: ApiError }) {
  const c = STATE_COPY[error.code] ?? STATE_COPY.api_failure;
  return (
    <div className="state" role="alert" style={TONE_STYLE[c.tone]}>
      <b>{c.title}</b>
      <p>{error.message}</p>
    </div>
  );
}
export const LoadingPanel = ({ label = "Loading…" }: { label?: string }) => (
  <div className="state" role="status" style={TONE_STYLE.info}>
    <b>{label}</b>
    <div style={{ marginTop: 12, height: 8, borderRadius: 4, background: "#C5D5E4" }}><div style={{ width: "40%", height: 8, borderRadius: 4, background: "#2D4F6E" }} /></div>
  </div>
);

/** Renders loading, error, or the data. */
export function Async<T>({ state, children, label }: { state: AsyncState<T>; children: (d: T) => ReactNode; label?: string }) {
  if (state.error) return <ErrorPanel error={state.error} />;
  if (!state.data) return <LoadingPanel label={label} />;
  return <>{children(state.data)}</>;
}

export function LocationSelect() {
  const { locations, locId, setLocId } = useLocation2();
  return (
    <div className="field" style={{ flex: "2 1 280px" }}>
      <label className="lbl" htmlFor="loc">Location</label>
      <select id="loc" value={locId} onChange={(e) => setLocId(e.target.value)}>
        {locations.map((l) => <option key={l.id} value={l.id}>{l.name}{l.primary ? " — Primary Case Study" : ""}</option>)}
      </select>
    </div>
  );
}

export function PollutantSeg() {
  return (
    <div className="field auto">
      <span className="lbl" id="pol-l">Pollutant</span>
      <div className="seg" role="group" aria-labelledby="pol-l">
        <button type="button" aria-pressed="true">PM2.5</button>
        <button type="button" aria-pressed="false" disabled>NO₂ (planned)</button>
      </div>
    </div>
  );
}

export const Foot = ({ left, right = "This is an academic research estimate, not an official health advisory." }: { left: string; right?: string }) => (
  <footer className="foot"><span>{left}</span><span>{right}</span></footer>
);

export function BarRows({ rows, max, unit = "%" }: { rows: { name: string; value: number; color?: string }[]; max?: number; unit?: string }) {
  const m = max ?? Math.max(...rows.map((r) => r.value), 0.0001);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {rows.map((r) => (
        <div className="barrow" key={r.name}>
          <span className="name">{r.name}</span>
          <div className="bar"><i style={{ width: `${(r.value / m) * 100}%`, background: r.color }} /></div>
          <span className="val">{unit === "%" ? `${Math.round(r.value * 100)}%` : r.value.toFixed(1)}</span>
        </div>
      ))}
    </div>
  );
}
