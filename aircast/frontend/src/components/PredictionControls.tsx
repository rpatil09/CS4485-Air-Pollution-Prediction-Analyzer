export const ACTUAL_COLOR = "#0072B2";
export const PREDICTED_COLOR = "#D55E00";
export type PredictionView = "both" | "actual" | "predicted";

export function PredictionControls({ value, onChange, weekly = false }: {
  value: PredictionView; onChange: (value: PredictionView) => void; weekly?: boolean;
}) {
  return <>
    <div className="seg" role="group" aria-label="Visible prediction series">
      {([["both", "Both"], ["actual", "Actual only"], ["predicted", "Predicted only"]] as const).map(([key, label]) =>
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{label}</button>)}
    </div>
    <div className="legend" aria-label="Visible chart legend">
      {value !== "predicted" && <span><svg width="28" height="12" aria-hidden="true"><path d="M0 6h28" stroke={ACTUAL_COLOR} strokeWidth="3" /></svg>Actual{weekly ? " weekly median" : ""}</span>}
      {value !== "actual" && <span><svg width="28" height="12" aria-hidden="true"><path d="M0 6h28" stroke={PREDICTED_COLOR} strokeWidth="3" strokeDasharray="7 4" /></svg>Predicted (CatBoost)</span>}
      {weekly && value !== "actual" && <span><svg width="28" height="12" aria-hidden="true"><rect width="28" height="12" fill={PREDICTED_COLOR} fillOpacity="0.14" /></svg>Likely range</span>}
    </div>
  </>;
}
