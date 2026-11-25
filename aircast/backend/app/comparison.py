"""Validation-only model selection; test scores use identical untouched rows."""
from __future__ import annotations
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from . import config

MODEL_IDS = ("linear", "randomForest", "xgboost", "catboost")
VERSION = 2


def fingerprint(data_csv=None):
    return hashlib.sha256(Path(data_csv or config.DATA_CSV).read_bytes()).hexdigest()


def artifact_path(horizon=1, aggregation="daily"):
    return config.ARTIFACT_DIR / ("comparison_weekly.json" if aggregation == "weekly" else f"comparison_h{horizon}.json")


def current_catboost(horizon=1, aggregation="daily"):
    name = "weekly_metrics.json" if aggregation == "weekly" else "metrics.json"
    path = config.ARTIFACT_DIR / name
    if not path.exists():
        return None
    saved = json.loads(path.read_text())
    saved = saved["metrics"] if aggregation == "weekly" else saved.get("by_horizon", {}).get(str(horizon), saved if horizon == 1 else {})
    if not saved.get("test"):
        return None
    return {"id": "catboostCurrent", "validation": saved["validation"]["catboost"],
            "test": saved["test"]["catboost"], "parameters": {}, "source": "existing forecast artifacts"}


def read_comparison(horizon, data_hash, aggregation="daily"):
    path = artifact_path(horizon, aggregation)
    if path.exists():
        result = json.loads(path.read_text())
        if (result.get("version") == VERSION and result.get("data_hash") == data_hash
                and result.get("train_end") == config.TRAIN_END and result.get("val_end") == config.VAL_END
                and result.get("horizon") == horizon and result.get("aggregation", "daily") == aggregation):
            return result
    return {"available": False, "horizon": horizon, "aggregation": aggregation, "train_end": config.TRAIN_END,
            "val_end": config.VAL_END, "test_rows": 0, "current_catboost": current_catboost(horizon, aggregation),
            "models": [{"id": key, "validation": None, "test": None} for key in MODEL_IDS]}


def xgboost_regressor():
    try:
        from xgboost import XGBRegressor
    except Exception as exc:
        raise RuntimeError("XGBoost could not load. On macOS run: brew install libomp. Then restart python run.py. AirCast can still serve forecasts.") from exc
    return XGBRegressor


def select_trial(trials):
    """Parameter selection never consults test scores."""
    return min(trials, key=lambda trial: trial["validation"]["rmse"])


def write_result(result):
    config.ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    path = artifact_path(result["horizon"], result["aggregation"])
    temp = path.with_suffix(".json.tmp")
    temp.write_text(json.dumps(result, indent=2, allow_nan=False))
    temp.replace(path)


def evaluate(horizons=None, log=print, include_weekly=True):
    horizons = list(horizons or range(1, config.HORIZONS + 1))
    digest = fingerprint()
    tasks = [(h, "daily") for h in horizons]
    if include_weekly:
        tasks.append((1, "weekly"))
    tasks = [(h, agg) for h, agg in tasks if not read_comparison(h, digest, agg)["available"]]
    if not tasks:
        return
    XGBRegressor = xgboost_regressor()
    import pandas as pd
    from sklearn.ensemble import RandomForestRegressor
    from sklearn.linear_model import LinearRegression, Ridge
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    from .features import build_features, load_clean, target
    from .training import make_model, periods, scores
    from .weekly import build_weekly_features, weekly_periods

    raw, _ = load_clean(config.DATA_CSV)
    daily, daily_features, _ = build_features(raw, horizons=config.HORIZONS)
    daily = daily[daily[daily_features].notna().all(axis=1)].copy()
    meta_path = config.ARTIFACT_DIR / "meta.json"
    meta = json.loads(meta_path.read_text()) if meta_path.exists() else {}
    for h, agg in tasks:
        if agg == "weekly":
            frame, features, _ = build_weekly_features(raw)
            frame = frame[frame[features].notna().all(axis=1) & frame["target"].notna()].copy()
            train, val, test = weekly_periods(frame)
            y_col = "target"
            iterations = config.CATBOOST_PARAMS["iterations"]
        else:
            features, y_col = daily_features, target(h)
            train, val, test = periods(daily[daily[y_col].notna()].copy(), h)
            iterations = int(meta.get("iterations_by_horizon", {}).get(str(h), config.CATBOOST_PARAMS["iterations"]))
        if min(len(train), len(val), len(test)) == 0:
            raise ValueError("Comparison requires nonempty training, validation and test periods.")
        # Small, explicit search budgets. All selection uses validation RMSE only.
        candidates = {
            "linear": [{"method": "OLS"}, {"method": "Ridge", "alpha": 1.0}, {"method": "Ridge", "alpha": 100.0}],
            "randomForest": [
                {"n_estimators": 200, "min_samples_leaf": 5, "max_features": 0.33},
                {"n_estimators": 200, "min_samples_leaf": 10, "max_features": 0.7},
                {"n_estimators": 300, "min_samples_leaf": 3, "max_features": 0.5}],
            "xgboost": [
                {"n_estimators": 418, "max_depth": 6, "learning_rate": 0.03},
                {"n_estimators": 500, "max_depth": 3, "learning_rate": 0.03, "reg_lambda": 5.0},
                {"n_estimators": 500, "max_depth": 4, "learning_rate": 0.05, "min_child_weight": 5, "reg_lambda": 10.0}],
            "catboost": [
                {"iterations": iterations, "depth": 8, "learning_rate": 0.03},
                {"iterations": 500, "depth": 5, "learning_rate": 0.03, "l2_leaf_reg": 5.0},
                {"iterations": 600, "depth": 6, "learning_rate": 0.03, "l2_leaf_reg": 10.0}],
        }

        def create(key, params):
            if key == "linear":
                # Scaling is fitted inside the pipeline using training rows only.
                return make_pipeline(StandardScaler(), LinearRegression() if params["method"] == "OLS" else Ridge(alpha=params["alpha"]))
            if key == "randomForest":
                return RandomForestRegressor(**params, n_jobs=4, random_state=42)
            if key == "xgboost":
                return XGBRegressor(**params, objective="reg:squarederror", tree_method="hist", n_jobs=4, random_state=42)
            return make_model(**params, thread_count=4)

        fit = pd.concat([train, val])
        result = read_comparison(h, digest, agg)
        result.update({"version": VERSION, "data_hash": digest, "aggregation": agg,
                       "test_rows": len(test), "train_rows": len(train), "validation_rows": len(val),
                       "features": features, "location_count": int(raw["city"].nunique()),
                       "generated_at": datetime.now(timezone.utc).isoformat(),
                       "selection": "Lowest validation RMSE among 3 candidates per model; test rows are never used for parameter selection."})
        reference = result.get("current_catboost")
        if reference and reference["test"]["n"] != len(test):
            raise ValueError("Saved CatBoost scores use different test rows; regenerate forecast artifacts first.")
        for key in MODEL_IDS:
            if next((r for r in result["models"] if r["id"] == key), {}).get("test"):
                continue
            trials = []
            for params in candidates[key]:
                log(f"Tuning {agg} {h}: {key} {params}", flush=True)
                model = create(key, params)
                model.fit(train[features], train[y_col])
                trials.append({"parameters": params, "validation": scores(val[y_col], model.predict(val[features]))})
            chosen = select_trial(trials)
            model = create(key, chosen["parameters"])
            model.fit(fit[features], fit[y_col])
            predictions = model.predict(test[features])
            test_score = scores(test[y_col], predictions)
            by_location = {}
            for city in sorted(test["city"].unique()):
                mask = test["city"].to_numpy() == city
                by_location[city] = scores(test[y_col].to_numpy()[mask], predictions[mask])
            row = {"id": key, "validation": chosen["validation"], "test": test_score,
                   "parameters": chosen["parameters"], "trials": trials, "by_location": by_location}
            result["models"] = [row if r["id"] == key else r for r in result["models"]]
            result["available"] = all(r.get("test") is not None for r in result["models"])
            write_result(result)
            log(f"READY {agg} {h} {key}: MAE={test_score['mae']:.4f} RMSE={test_score['rmse']:.4f} R2={test_score['r2']:.4f}", flush=True)
