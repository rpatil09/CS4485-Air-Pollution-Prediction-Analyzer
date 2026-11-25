"""Evaluate trained regressors on identical features and target dates.

These scores are a new controlled comparison, not numbers copied from earlier
experiments with different features/splits. Test data is never used for fitting
or choosing settings. Existing CatBoost forecast artifacts are left untouched.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from . import config

MODEL_IDS = ("linear", "randomForest", "xgboost", "catboost")
VERSION = 1


def fingerprint(data_csv=None) -> str:
    return hashlib.sha256(Path(data_csv or config.DATA_CSV).read_bytes()).hexdigest()


def read_comparison(horizon: int, data_hash: str) -> dict:
    path = config.ARTIFACT_DIR / f"comparison_h{horizon}.json"
    if path.exists():
        result = json.loads(path.read_text())
        if (result.get("version") == VERSION and result.get("data_hash") == data_hash
                and result.get("train_end") == config.TRAIN_END and result.get("val_end") == config.VAL_END
                and result.get("horizon") == horizon):
            return result
    return {"available": False, "horizon": horizon, "train_end": config.TRAIN_END,
            "val_end": config.VAL_END, "test_rows": 0,
            "models": [{"id": key, "validation": None, "test": None} for key in MODEL_IDS]}


def xgboost_regressor():
    """Import the native runtime only when evaluating, never while serving the API."""
    try:
        from xgboost import XGBRegressor
    except Exception as exc:
        raise RuntimeError(
            "XGBoost could not load. On macOS run: brew install libomp. "
            "Then restart python run.py. On other systems install the OpenMP "
            "runtime required by XGBoost. AirCast can still serve forecasts."
        ) from exc
    return XGBRegressor


def evaluate(horizons=None, log=print) -> None:
    horizons = list(horizons or range(1, config.HORIZONS + 1))
    digest = fingerprint()
    pending = [h for h in horizons if not read_comparison(h, digest)["available"]]
    if not pending:
        return
    # Keep model training dependencies out of the API import path.
    XGBRegressor = xgboost_regressor()
    import pandas as pd
    from sklearn.ensemble import RandomForestRegressor
    from sklearn.linear_model import LinearRegression
    from .features import build_features, load_clean, target
    from .training import make_model, periods, scores

    raw, _ = load_clean(config.DATA_CSV)
    frame, features, _ = build_features(raw, horizons=config.HORIZONS)
    frame = frame[frame[features].notna().all(axis=1)].copy()
    meta_path = config.ARTIFACT_DIR / "meta.json"
    meta = json.loads(meta_path.read_text()) if meta_path.exists() else {}
    for h in pending:
        train, validation, test = periods(frame[frame[target(h)].notna()].copy(), h)
        if min(len(train), len(validation), len(test)) == 0:
            raise ValueError("Comparison needs nonempty training, validation and test periods.")
        y_col = target(h)
        iterations = int(meta.get("iterations_by_horizon", {}).get(str(h), config.CATBOOST_PARAMS["iterations"]))
        # RF uses the original project settings. XGBoost uses fixed settings;
        # neither method searches or tunes against the test period.
        factories = {
            "linear": lambda: LinearRegression(),
            "randomForest": lambda: RandomForestRegressor(n_estimators=200, min_samples_leaf=5,
                                                           max_features=0.33, n_jobs=-1, random_state=42),
            "xgboost": lambda: XGBRegressor(n_estimators=418, max_depth=6, learning_rate=0.03,
                                           objective="reg:squarederror", tree_method="hist", n_jobs=-1, random_state=42),
            "catboost": lambda: make_model(iterations=iterations),
        }
        rows = []
        fit = pd.concat([train, validation])
        for key, factory in factories.items():
            log(f"Comparing day {h}: {key}", flush=True)
            model = factory()
            model.fit(train[features], train[y_col])
            val_score = scores(validation[y_col], model.predict(validation[features]))
            model = factory()
            model.fit(fit[features], fit[y_col])
            test_score = scores(test[y_col], model.predict(test[features]))
            rows.append({"id": key, "validation": val_score, "test": test_score,
                         "parameters": {k: v for k, v in model.get_params().items()
                                        if isinstance(v, (str, int, float, bool, type(None)))}})
        result = {"available": True, "version": VERSION, "horizon": h, "data_hash": digest,
                  "train_end": config.TRAIN_END, "val_end": config.VAL_END,
                  "test_rows": len(test), "features": features, "models": rows,
                  "generated_at": datetime.now(timezone.utc).isoformat()}
        config.ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
        path = config.ARTIFACT_DIR / f"comparison_h{h}.json"
        temporary = path.with_suffix(".json.tmp")
        temporary.write_text(json.dumps(result, indent=2, allow_nan=False))
        temporary.replace(path)
        log(f"Comparison ready for day {h}", flush=True)
