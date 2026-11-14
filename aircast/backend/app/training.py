"""Train one CatBoost model per forecast horizon (1..HORIZONS days ahead) and write everything the API serves.

Every horizon is a "direct" model: it reads the same inputs (today's data only) and predicts the PM2.5 measured
h calendar days later. No model uses another model's output, so errors do not compound and no future weather is needed.

Per horizon, following baseline_catboost.py:
  * fit on the training years, score the 2023 validation year
      - day 1 keeps the tuned 418 iterations, days 2+ choose their iteration count by early stopping on 2023
  * learn the forecast range from the validation misses (see fit_interval)
  * refit on train + validation with the same settings, then score the test period (2024 onward) once
Rows are assigned to a period by both ends: a training row's target day must fall before validation starts,
and a validation row's target before test starts, so no test-period value is ever used as a training target.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from . import config
from .features import FEATURE_LABELS, build_features, load_clean, target

SEASONS = {12: "Winter", 1: "Winter", 2: "Winter", 3: "Spring", 4: "Spring", 5: "Spring",
           6: "Summer", 7: "Summer", 8: "Summer", 9: "Autumn", 10: "Autumn", 11: "Autumn"}
BASELINES = ("persistence", "climatology", "blend")


def scores(y, p) -> dict:
    y, p = np.asarray(y), np.asarray(p)
    out = {"mae": float(mean_absolute_error(y, p)), "rmse": float(np.sqrt(mean_squared_error(y, p))), "n": int(len(y))}
    out["r2"] = float(r2_score(y, p)) if len(y) > 1 else None
    return out


def make_model(**overrides) -> CatBoostRegressor:
    return CatBoostRegressor(**{**config.CATBOOST_PARAMS, **overrides})


def fit_interval(pred, actual, level: float = config.INTERVAL_LEVEL) -> dict:
    """Forecast range from validation misses, split into low / middle / high predicted levels.

    Misses grow with the pollution level, so one fixed +/- band would be too wide on clean days and too narrow
    on dirty ones. For each third of the predicted values, keep the 10th and 90th percentile of (actual - predicted).
    """
    pred, resid = np.asarray(pred), np.asarray(actual) - np.asarray(pred)
    edges = np.quantile(pred, [1 / 3, 2 / 3])
    b = np.searchsorted(edges, pred, side="right")
    q = (1 - level) / 2
    lo = [float(np.quantile(resid[b == i], q)) for i in range(3)]
    hi = [float(np.quantile(resid[b == i], 1 - q)) for i in range(3)]
    return {"level": level, "edges": [float(e) for e in edges], "lo": lo, "hi": hi}


def apply_interval(pred, iv: dict) -> tuple[np.ndarray, np.ndarray]:
    pred = np.asarray(pred, dtype=float)
    b = np.searchsorted(iv["edges"], pred, side="right")
    low = np.maximum(pred + np.asarray(iv["lo"])[b], 0.0)
    high = np.maximum(pred + np.asarray(iv["hi"])[b], low)
    return low, high


def periods(m: pd.DataFrame, h: int):
    tgt = m["date"] + pd.Timedelta(days=h)
    train_end, val_end = pd.Timestamp(config.TRAIN_END), pd.Timestamp(config.VAL_END)
    return (m[tgt <= train_end],
            m[(m["date"] >= train_end) & (tgt <= val_end)],
            m[m["date"] >= val_end])


def baseline_scores(frame: pd.DataFrame, y) -> dict:
    return {"persistence": scores(y, frame["pm25_lag1"]),
            "climatology": scores(y, frame["clim"]),
            "blend": scores(y, frame["blend"])}


def train(data_csv=None, out_dir=None, log=print) -> dict:
    data_csv = data_csv or config.DATA_CSV
    out_dir = out_dir or config.ARTIFACT_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    horizons = list(range(1, config.HORIZONS + 1))

    raw, load_info = load_clean(data_csv)
    df, features, city_columns = build_features(raw, horizons=config.HORIZONS)
    base = df[df[features].notna().all(axis=1)].copy()

    # "Usual level" baseline: the training-years average for that city and calendar month of the target day
    day1_train = periods(base[base[target(1)].notna()], 1)[0]
    clim = day1_train.groupby(["city", day1_train["date"].dt.month])["pm25"].mean()
    clim_default = float(day1_train["pm25"].mean())

    by_horizon, importance, pred_frames, split_by_h = {}, {}, [], {}
    for h in horizons:
        y_col = target(h)
        m = base[base[y_col].notna()].copy()
        m["target_date"] = m["date"] + pd.Timedelta(days=h)
        m["clim"] = [clim.get((c, mo), clim_default) for c, mo in zip(m["city"], m["target_date"].dt.month)]
        m["blend"] = 0.55 * m["pm25_lag1"] + 0.45 * m["clim"]
        train_m, val_m, test_m = periods(m, h)
        if min(len(train_m), len(val_m), len(test_m)) == 0:
            raise ValueError("Train, validation and test periods must each contain rows. Check the split dates.")

        if h == 1:
            iterations = config.CATBOOST_PARAMS["iterations"]
            model = make_model()
            model.fit(train_m[features], train_m[y_col])
        else:
            model = make_model(iterations=config.MAX_ITERATIONS)
            model.fit(train_m[features], train_m[y_col], eval_set=(val_m[features], val_m[y_col]),
                      early_stopping_rounds=config.EARLY_STOPPING_ROUNDS, use_best_model=True)
            iterations = int(model.get_best_iteration()) + 1
        val_pred = model.predict(val_m[features])
        interval = fit_interval(val_pred, val_m[y_col])
        val_scores = {"catboost": scores(val_m[y_col], val_pred), **baseline_scores(val_m, val_m[y_col])}

        # Settings are now fixed: refit on train + validation, then the single test run
        model = make_model(iterations=iterations)
        model.fit(pd.concat([train_m[features], val_m[features]]), pd.concat([train_m[y_col], val_m[y_col]]))
        test_pred = model.predict(test_m[features])
        low, high = apply_interval(test_pred, interval)
        y = test_m[y_col].to_numpy()
        test_scores = {"catboost": scores(y, test_pred), **baseline_scores(test_m, y)}
        ref = test_scores["persistence"]
        for k in ("catboost", "climatology", "blend"):
            test_scores[k]["rmse_improvement_pct"] = 100 * (ref["rmse"] - test_scores[k]["rmse"]) / ref["rmse"]
            test_scores[k]["mae_improvement_pct"] = 100 * (ref["mae"] - test_scores[k]["mae"]) / ref["mae"]
        interval["test_coverage"] = float(np.mean((y >= low) & (y <= high)))
        interval["test_mean_width"] = float(np.mean(high - low))

        by_horizon[str(h)] = {"horizon": h, "iterations": iterations, "validation": val_scores,
                              "test": test_scores, "interval": interval}
        split_by_h[str(h)] = {"train_rows": len(train_m), "val_rows": len(val_m), "test_rows": len(test_m)}
        log(f"day {h}: {iterations} trees, test MAE {test_scores['catboost']['mae']:.3f} "
            f"(same-as-today {ref['mae']:.3f}, usual level {test_scores['climatology']['mae']:.3f}), "
            f"{interval['test_coverage']:.0%} of test days inside the range")

        pred_frames.append(pd.DataFrame({
            "horizon": h, "city": test_m["city"].to_numpy(), "date": test_m["date"].to_numpy(),
            "target_date": test_m["target_date"].to_numpy(), "pm25_today": test_m["pm25_lag1"].to_numpy(),
            "actual": y, "predicted": test_pred, "low": low, "high": high,
            "clim": test_m["clim"].to_numpy(), "blend": test_m["blend"].to_numpy(),
        }))

        imp = pd.DataFrame({"feature": features, "importance": model.get_feature_importance() / 100})
        imp = imp[~imp["feature"].str.startswith("city_")].sort_values("importance", ascending=False)
        importance[str(h)] = [{"feature": r.feature, "label": FEATURE_LABELS.get(r.feature, r.feature),
                               "importance": round(float(r.importance), 5)} for r in imp.itertuples()]
        model.save_model(str(out_dir / f"model_h{h}.cbm"))

    pd.concat(pred_frames).to_csv(out_dir / "test_predictions.csv", index=False)
    old = out_dir / "model.cbm"            # single next-day model from before multi-day forecasts
    if old.exists():
        old.unlink()

    day1 = periods(base[base[target(1)].notna()], 1)
    meta = {
        "model": config.MODEL_NAME,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "horizons": horizons,
        "features": features,
        "city_columns": city_columns,
        "cities": sorted(raw["city"].unique().tolist()),
        "catboost_params": {k: v for k, v in config.CATBOOST_PARAMS.items() if k != "verbose"},
        "iterations_by_horizon": {k: v["iterations"] for k, v in by_horizon.items()},
        "split": {"train_end": config.TRAIN_END, "val_end": config.VAL_END,
                  "train_rows": len(day1[0]), "val_rows": len(day1[1]), "test_rows": len(day1[2]),
                  "train_start": str(day1[0]["date"].min().date()), "test_end": str(day1[2]["date"].max().date())},
        "split_by_horizon": split_by_h,
        "load_info": load_info,
    }
    # Top-level validation/test stay the day-1 scores, so older readers of metrics.json keep working
    metrics = {"validation": by_horizon["1"]["validation"], "test": by_horizon["1"]["test"], "by_horizon": by_horizon}
    for name, obj in (("meta", meta), ("metrics", metrics), ("feature_importance", importance)):
        (out_dir / f"{name}.json").write_text(json.dumps(obj, indent=2))
    log(f"artifacts written to {out_dir}")
    return {"meta": meta, "metrics": metrics}
