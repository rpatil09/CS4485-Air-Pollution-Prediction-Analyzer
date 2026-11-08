"""Train the CatBoost model and write everything the API serves into the artifact directory.

Follows baseline_catboost.py: fit on train (<2023), report validation (2023), refit on train+val with the same
settings, then score the test period (2024 onward) once.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from . import config
from .features import FEATURE_LABELS, build_features, load_clean, slug

SEASONS = {12: "Winter", 1: "Winter", 2: "Winter", 3: "Spring", 4: "Spring", 5: "Spring",
           6: "Summer", 7: "Summer", 8: "Summer", 9: "Autumn", 10: "Autumn", 11: "Autumn"}


def scores(y, p) -> dict:
    y, p = np.asarray(y), np.asarray(p)
    out = {"mae": float(mean_absolute_error(y, p)), "rmse": float(np.sqrt(mean_squared_error(y, p))), "n": int(len(y))}
    out["r2"] = float(r2_score(y, p)) if len(y) > 1 else None
    return out


def make_model() -> CatBoostRegressor:
    return CatBoostRegressor(**config.CATBOOST_PARAMS)


def training_frame(df: pd.DataFrame, features: list[str]) -> pd.DataFrame:
    ok = (df["date_diff"] == 1) & df["pm25_tomorrow"].notna() & df[features].notna().all(axis=1)
    m = df[ok].copy()
    m["month"] = m["date"].dt.month
    return m


def train(data_csv=None, out_dir=None, log=print) -> dict:
    data_csv = data_csv or config.DATA_CSV
    out_dir = out_dir or config.ARTIFACT_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    raw, load_info = load_clean(data_csv)
    df, features, city_columns = build_features(raw)
    m = training_frame(df, features)
    log(f"model-ready rows: {len(m):,} across {m['city'].nunique()} cities")

    train_m = m[m["date"] < config.TRAIN_END]
    val_m = m[(m["date"] >= config.TRAIN_END) & (m["date"] < config.VAL_END)]
    test_m = m[m["date"] >= config.VAL_END]
    if min(len(train_m), len(val_m), len(test_m)) == 0:
        raise ValueError("Train, validation and test periods must each contain rows. Check the split dates.")

    # Baselines: persistence, and a blend of today's value with the train-years city/month average
    clim = train_m.groupby(["city", "month"])["pm25"].mean().rename("clim")
    m = m.join(clim, on=["city", "month"])
    m["clim"] = m["clim"].fillna(train_m["pm25"].mean())
    m["blend"] = 0.55 * m["pm25_lag1"] + 0.45 * m["clim"]
    train_m, val_m, test_m = (m.loc[x.index] for x in (train_m, val_m, test_m))

    model = make_model()
    model.fit(train_m[features], train_m["pm25_tomorrow"])
    val_pred = model.predict(val_m[features])
    val_scores = {
        "catboost": scores(val_m["pm25_tomorrow"], val_pred),
        "persistence": scores(val_m["pm25_tomorrow"], val_m["pm25_lag1"]),
        "blend": scores(val_m["pm25_tomorrow"], val_m["blend"]),
    }
    log(f"validation RMSE {val_scores['catboost']['rmse']:.3f} vs persistence {val_scores['persistence']['rmse']:.3f}")

    # Settings are fixed, so refit on train + validation before the single test run
    model.fit(pd.concat([train_m[features], val_m[features]]),
              pd.concat([train_m["pm25_tomorrow"], val_m["pm25_tomorrow"]]))
    test_pred = model.predict(test_m[features])
    test_scores = {
        "catboost": scores(test_m["pm25_tomorrow"], test_pred),
        "persistence": scores(test_m["pm25_tomorrow"], test_m["pm25_lag1"]),
        "blend": scores(test_m["pm25_tomorrow"], test_m["blend"]),
    }
    base = test_scores["persistence"]
    for k in ("catboost", "blend"):
        test_scores[k]["rmse_improvement_pct"] = 100 * (base["rmse"] - test_scores[k]["rmse"]) / base["rmse"]
        test_scores[k]["mae_improvement_pct"] = 100 * (base["mae"] - test_scores[k]["mae"]) / base["mae"]
    log(f"test RMSE {test_scores['catboost']['rmse']:.3f} vs persistence {base['rmse']:.3f}")

    # Per-row test predictions, so the API can draw charts and slice errors by city, season and level
    preds = pd.DataFrame({
        "city": test_m["city"].to_numpy(),
        "date": test_m["date"].to_numpy(),
        "target_date": (test_m["date"] + pd.Timedelta(days=1)).to_numpy(),
        "pm25_today": test_m["pm25_lag1"].to_numpy(),
        "actual": test_m["pm25_tomorrow"].to_numpy(),
        "predicted": test_pred,
        "blend": test_m["blend"].to_numpy(),
    })
    preds.to_csv(out_dir / "test_predictions.csv", index=False)

    imp = pd.DataFrame({"feature": features, "importance": model.get_feature_importance() / 100})
    imp = imp[~imp["feature"].str.startswith("city_")].sort_values("importance", ascending=False)
    importance = [{"feature": r.feature, "label": FEATURE_LABELS.get(r.feature, r.feature),
                   "importance": round(float(r.importance), 5)} for r in imp.itertuples()]

    model.save_model(str(out_dir / "model.cbm"))
    meta = {
        "model": config.MODEL_NAME,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "features": features,
        "city_columns": city_columns,
        "cities": sorted(raw["city"].unique().tolist()),
        "catboost_params": {k: v for k, v in config.CATBOOST_PARAMS.items() if k != "verbose"},
        "split": {"train_end": config.TRAIN_END, "val_end": config.VAL_END,
                  "train_rows": len(train_m), "val_rows": len(val_m), "test_rows": len(test_m),
                  "train_start": str(train_m["date"].min().date()), "test_end": str(test_m["date"].max().date())},
        "load_info": load_info,
    }
    metrics = {"validation": val_scores, "test": test_scores}
    for name, obj in (("meta", meta), ("metrics", metrics), ("feature_importance", importance)):
        (out_dir / f"{name}.json").write_text(json.dumps(obj, indent=2))
    log(f"artifacts written to {out_dir}")
    return {"meta": meta, "metrics": metrics}
