"""Weekly PM2.5 predictions (additive: the daily models, features and artifacts are not touched).

Daily rows are rolled up to one row per city and calendar week (Monday to Sunday). Daily PM2.5, rain, wind and smoke
are right-skewed (a few wildfire or storm days sit far above the rest), so a plain weekly mean would let one bad day
drag the whole week. Each metric therefore uses an aggregate that resists outliers:

  pm25_med / pm25_p90   weekly median (the target) and 90th percentile (keeps real spikes visible without driving the target)
  awnd_med, wsf2_med    median wind and median 2-minute gust
  tmax_med, tmin_med    median temperatures
  rain_days, prcp_total rainy days (>= 1 mm) and rain total with each day capped at PRCP_DAY_CAP
  smoke_days, fog_days  number of days with smoke / fog
  pm25_prev_med, pm25_med4   last week's median and the mean of the last 4 weekly medians

The target is next week's median PM2.5 for the same city. Model: the same CatBoost settings as the daily model
(config.CATBOOST_PARAMS, unchanged). Same chronological split and same procedure as training.py: fit on the training
years, learn the forecast range on the validation year, refit on train + validation, then score the test period once.
Predictions are made on the held-out test weeks only.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from catboost import CatBoostRegressor

from . import config
from .features import WEST_CITIES, load_clean
from .training import SEASONS, apply_interval, fit_interval, make_model, scores

MIN_DAYS = 4            # a week needs at least this many daily rows to count
PRCP_DAY_CAP = 50.0     # mm; one extreme storm day should not define a week's rain total
RAIN_DAY_MM = 1.0
WEEK_COLS = {"pm25_med": "Weekly median PM2.5", "pm25_p90": "Weekly 90th percentile PM2.5"}

NON_CITY_FEATURES = [
    "pm25_med", "pm25_p90", "pm25_prev_med", "pm25_med4",
    "tmax_med", "tmin_med", "awnd_med", "wsf2_med",
    "rain_days", "prcp_total", "smoke_days", "fog_days",
    "season_sin", "season_cos",
    "tx_med_others", "west_med",
]
FEATURE_LABELS = {
    "pm25_med": "This week's median PM2.5",
    "pm25_p90": "This week's 90th percentile PM2.5",
    "pm25_prev_med": "Last week's median PM2.5",
    "pm25_med4": "4-week average of weekly medians",
    "tmax_med": "Median max temperature",
    "tmin_med": "Median min temperature",
    "awnd_med": "Median wind speed",
    "wsf2_med": "Median 2-minute gust",
    "rain_days": "Rainy days",
    "prcp_total": "Rain total (days capped)",
    "smoke_days": "Smoke days",
    "fog_days": "Fog days",
    "season_sin": "Season (sine)",
    "season_cos": "Season (cosine)",
    "tx_med_others": "Texas median (other cities)",
    "west_med": "West Texas median",
}


def _p90(s: pd.Series) -> float:
    return float(np.nanpercentile(s, 90))


def weekly_table(raw: pd.DataFrame) -> pd.DataFrame:
    """One row per city and Monday-start week, using outlier-resistant aggregates. Weeks with too few days are dropped."""
    d = raw.copy()
    d["week"] = d["date"] - pd.to_timedelta(d["date"].dt.weekday, unit="D")
    d["prcp_capped"] = d["prcp_mm"].clip(upper=PRCP_DAY_CAP)
    d["rainy"] = (d["prcp_mm"] >= RAIN_DAY_MM).astype(float)
    d["smoky"] = (d["smoke_level"] > 0).astype(float)
    g = d.groupby(["city", "week"])
    w = g.agg(n_days=("pm25", "size"), pm25_med=("pm25", "median"), pm25_p90=("pm25", _p90),
              tmax_med=("tmax_c", "median"), tmin_med=("tmin_c", "median"),
              awnd_med=("awnd_ms", "median"), wsf2_med=("wsf2_ms", "median"),
              rain_days=("rainy", "sum"), prcp_total=("prcp_capped", "sum"),
              smoke_days=("smoky", "sum"), fog_days=("fog", "sum")).reset_index()
    return w[w["n_days"] >= MIN_DAYS].reset_index(drop=True)


def build_weekly_features(raw: pd.DataFrame, city_columns: list[str] | None = None):
    """Return (frame, feature_list, city_columns). `target` is next calendar week's median PM2.5 (NaN when unknown)."""
    w = weekly_table(raw)
    # put every city on the full weekly calendar so shifts always mean exactly one calendar week
    weeks = pd.date_range(w["week"].min(), w["week"].max(), freq="7D")
    parts = []
    for city, g in w.groupby("city"):
        g = g.set_index("week").reindex(weeks)
        g["city"] = city
        g.index.name = "week"
        g["pm25_prev_med"] = g["pm25_med"].shift(1)
        g["pm25_med4"] = g["pm25_med"].rolling(4, min_periods=1).mean()
        g["target"] = g["pm25_med"].shift(-1)
        parts.append(g.reset_index())
    df = pd.concat(parts, ignore_index=True)
    df["pm25_prev_med"] = df["pm25_prev_med"].fillna(df["pm25_med"])

    # regional context: median of the other cities that week, and of the West Texas cities
    piv = df.pivot(index="week", columns="city", values="pm25_med")
    others = {}
    for c in piv.columns:
        others[c] = piv.drop(columns=c).median(axis=1)
    df["tx_med_others"] = [others[c].get(wk, np.nan) for c, wk in zip(df["city"], df["week"])]
    west = piv[[c for c in WEST_CITIES if c in piv.columns]].median(axis=1).rename("west_med")
    df = df.join(west, on="week")
    df["tx_med_others"] = df["tx_med_others"].fillna(df["pm25_med"])
    df["west_med"] = df["west_med"].fillna(df["pm25_med"])

    doy = (df["week"] + pd.Timedelta(days=3)).dt.dayofyear          # mid-week day of year
    df["season_sin"] = np.sin(2 * np.pi * doy / 365.25)
    df["season_cos"] = np.cos(2 * np.pi * doy / 365.25)

    dummies = pd.get_dummies(df["city"], prefix="city", drop_first=True, dtype=int)
    if city_columns is None:
        city_columns = list(dummies.columns)
    else:
        dummies = dummies.reindex(columns=city_columns, fill_value=0)
    df = pd.concat([df, dummies], axis=1)
    features = NON_CITY_FEATURES[:14] + list(city_columns) + NON_CITY_FEATURES[14:]
    return df, features, city_columns


def weekly_periods(m: pd.DataFrame):
    """Train / validation / test rows. A row is the week starting `week`; its target week ends 13 days later.
    Both ends are checked so no validation or test value is ever a training target (same rule as training.py)."""
    train_end, val_end = pd.Timestamp(config.TRAIN_END), pd.Timestamp(config.VAL_END)
    target_end = m["week"] + pd.Timedelta(days=14)               # exclusive end of the target week
    return (m[target_end <= train_end],
            m[(m["week"] >= train_end) & (target_end <= val_end)],
            m[m["week"] >= val_end])


def skew_report(raw: pd.DataFrame, weekly: pd.DataFrame) -> dict:
    """Skewness before (daily values) and after (weekly aggregate), to show what the roll-up did to the outliers."""
    pairs = {"pm25": ("pm25", "pm25_med"), "wind": ("awnd_ms", "awnd_med"), "gust": ("wsf2_ms", "wsf2_med"),
             "rain": ("prcp_mm", "prcp_total"), "smoke": ("smoke_level", "smoke_days")}
    out = {}
    for name, (daily_col, week_col) in pairs.items():
        out[name] = {"daily_skew": round(float(raw[daily_col].skew()), 2),
                     "weekly_skew": round(float(weekly[week_col].skew()), 2),
                     "weekly_column": week_col}
    out["pm25_daily_max_vs_weekly_median_max"] = {"daily_max": float(raw["pm25"].max()),
                                                  "weekly_median_max": float(weekly["pm25_med"].max())}
    return out


def train_weekly(data_csv=None, out_dir=None, log=print) -> dict:
    data_csv = Path(data_csv or config.DATA_CSV)
    out_dir = Path(out_dir or config.ARTIFACT_DIR)
    out_dir.mkdir(parents=True, exist_ok=True)

    raw, load_info = load_clean(data_csv)
    df, features, city_columns = build_weekly_features(raw)
    base = df[df[features].notna().all(axis=1) & df["target"].notna()].copy()
    base["target_week"] = base["week"] + pd.Timedelta(days=7)

    train_m, val_m, test_m = weekly_periods(base)
    if min(len(train_m), len(val_m), len(test_m)) == 0:
        raise ValueError("Train, validation and test periods must each contain weeks. Check the split dates.")

    # "usual level" baseline: training-years median for that city and calendar month of the target week
    clim = train_m.groupby(["city", train_m["target_week"].dt.month])["target"].median()
    clim_default = float(train_m["target"].median())
    for part in (train_m, val_m, test_m):
        part["clim"] = [clim.get((c, mo), clim_default) for c, mo in zip(part["city"], part["target_week"].dt.month)]
        part["blend"] = 0.55 * part["pm25_med"] + 0.45 * part["clim"]

    def baselines(frame):
        return {"persistence": scores(frame["target"], frame["pm25_med"]),
                "climatology": scores(frame["target"], frame["clim"]),
                "blend": scores(frame["target"], frame["blend"])}

    # same CatBoost settings as the daily model, no changes
    model = make_model()
    model.fit(train_m[features], train_m["target"])
    val_pred = model.predict(val_m[features])
    interval = fit_interval(val_pred, val_m["target"])
    val_scores = {"catboost": scores(val_m["target"], val_pred), **baselines(val_m)}

    model = make_model()
    model.fit(pd.concat([train_m[features], val_m[features]]), pd.concat([train_m["target"], val_m["target"]]))
    test_pred = model.predict(test_m[features])
    low, high = apply_interval(test_pred, interval)
    y = test_m["target"].to_numpy()
    test_scores = {"catboost": scores(y, test_pred), **baselines(test_m)}
    ref = test_scores["persistence"]
    for k in ("catboost", "climatology", "blend"):
        test_scores[k]["rmse_improvement_pct"] = 100 * (ref["rmse"] - test_scores[k]["rmse"]) / ref["rmse"]
        test_scores[k]["mae_improvement_pct"] = 100 * (ref["mae"] - test_scores[k]["mae"]) / ref["mae"]
    interval["test_coverage"] = float(np.mean((y >= low) & (y <= high)))
    interval["test_mean_width"] = float(np.mean(high - low))

    by_season = {}
    for s in ("Winter", "Spring", "Summer", "Autumn"):
        mask = test_m["target_week"].dt.month.map(SEASONS).to_numpy() == s
        if mask.any():
            by_season[s] = scores(y[mask], test_pred[mask])
    by_city = {c: scores(y[(test_m["city"] == c).to_numpy()], test_pred[(test_m["city"] == c).to_numpy()])
               for c in sorted(test_m["city"].unique())}

    preds = pd.DataFrame({
        "city": test_m["city"].to_numpy(), "week": test_m["week"].to_numpy(),
        "target_week": test_m["target_week"].to_numpy(), "pm25_this_week": test_m["pm25_med"].to_numpy(),
        "actual": y, "predicted": test_pred, "low": low, "high": high,
        "clim": test_m["clim"].to_numpy(), "blend": test_m["blend"].to_numpy(),
    })
    preds.to_csv(out_dir / "weekly_test_predictions.csv", index=False)
    model.save_model(str(out_dir / "model_weekly.cbm"))

    imp = pd.DataFrame({"feature": features, "importance": model.get_feature_importance() / 100})
    imp = imp[~imp["feature"].str.startswith("city_")].sort_values("importance", ascending=False)
    importance = [{"feature": r.feature, "label": FEATURE_LABELS.get(r.feature, r.feature),
                   "importance": round(float(r.importance), 5)} for r in imp.itertuples()]

    wk_all = weekly_table(raw)
    meta = {
        "model": config.MODEL_NAME, "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "target": "next week's median PM2.5 (ug/m3), Monday to Sunday weeks",
        "features": features, "city_columns": city_columns,
        "catboost_params": {k: v for k, v in config.CATBOOST_PARAMS.items() if k != "verbose"},
        "aggregation": {"min_days_per_week": MIN_DAYS, "prcp_day_cap_mm": PRCP_DAY_CAP, "rain_day_mm": RAIN_DAY_MM,
                        "pm25": "median (+ 90th percentile as a feature)", "wind_gust_temp": "median",
                        "rain": "rainy-day count + capped total", "smoke_fog": "day counts"},
        "skew_before_after": skew_report(raw, wk_all),
        "split": {"train_end": config.TRAIN_END, "val_end": config.VAL_END, "train_rows": len(train_m),
                  "val_rows": len(val_m), "test_rows": len(test_m),
                  "test_first_week": str(test_m["week"].min().date()), "test_last_week": str(test_m["week"].max().date())},
        "weeks_dropped_for_missing_days": int(len(raw.assign(w=raw["date"] - pd.to_timedelta(raw["date"].dt.weekday, unit="D"))
                                                 .groupby(["city", "w"])) - len(wk_all)),
        "load_info": load_info,
    }
    result = {"meta": meta, "metrics": {"validation": val_scores, "test": test_scores, "interval": interval,
                                        "by_season": by_season, "by_city": by_city},
              "feature_importance": importance}
    (out_dir / "weekly_metrics.json").write_text(json.dumps(result, indent=2))
    t = test_scores
    log(f"weekly: test MAE {t['catboost']['mae']:.3f} (same-as-last-week {ref['mae']:.3f}, "
        f"usual level {t['climatology']['mae']:.3f}), RMSE {t['catboost']['rmse']:.3f}, R2 {t['catboost']['r2']:.3f}, "
        f"{interval['test_coverage']:.0%} of test weeks inside the range")
    log(f"weekly artifacts written to {out_dir}")
    return result
