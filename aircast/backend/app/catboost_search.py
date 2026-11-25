"""Broader CatBoost search selected exclusively on validation RMSE.

Existing forecast artifacts are not replaced. Only the comparison row is updated.
"""
from __future__ import annotations
import json
from datetime import datetime, timezone
from . import config
from .comparison import fingerprint, read_comparison, select_trial, write_result

SEARCH_VERSION = 1
MAX_ITERATIONS = 2000
PATIENCE = 75


def candidates():
    # Fixed before evaluation. Bayesian and Bernoulli options are kept compatible.
    specs = [
        (8, .03, 3., 1., "MVS", 1.),
        (4, .03, 10., 1., "Bayesian", 1.),
        (4, .08, 3., .2, "Bernoulli", .8),
        (5, .05, 30., .5, "Bayesian", .25),
        (6, .02, 3., 0., "Bernoulli", .8),
        (6, .05, 10., .5, "Bernoulli", .8),
        (6, .08, 30., 2., "Bayesian", 1.),
        (7, .03, 10., 1., "Bernoulli", .9),
        (8, .02, 3., 0., "Bayesian", 0.),
        (8, .05, 10., .5, "Bayesian", .25),
        (8, .08, 30., 2., "Bernoulli", .8),
        (9, .03, 30., 1., "Bernoulli", .8),
        (10, .05, 30., 2., "Bayesian", 1.),
    ]
    out = []
    for depth, lr, l2, strength, bootstrap, sampling in specs:
        params = dict(iterations=MAX_ITERATIONS, depth=depth, learning_rate=lr,
                      l2_leaf_reg=l2, random_strength=strength, bootstrap_type=bootstrap)
        if bootstrap == "Bayesian":
            params["bagging_temperature"] = sampling
        elif bootstrap == "Bernoulli":
            params["subsample"] = sampling
            params["rsm"] = .8
        out.append(params)
    return out


def run(tasks, log=print):
    import pandas as pd
    from .features import build_features, load_clean, target
    from .training import make_model, periods, scores
    from .weekly import build_weekly_features, weekly_periods

    digest = fingerprint()
    raw, _ = load_clean(config.DATA_CSV)
    daily, daily_features, _ = build_features(raw, horizons=config.HORIZONS)
    daily = daily[daily[daily_features].notna().all(axis=1)].copy()
    for h, aggregation in tasks:
        result = read_comparison(h, digest, aggregation)
        if not result["available"]:
            raise ValueError("Run scripts.compare_models before the broader CatBoost search.")
        if result.get("catboost_extended_search", {}).get("version") == SEARCH_VERSION:
            log(f"Already complete: {aggregation} {h}", flush=True)
            continue
        if aggregation == "weekly":
            frame, features, _ = build_weekly_features(raw)
            frame = frame[frame[features].notna().all(axis=1) & frame["target"].notna()].copy()
            train, val, test = weekly_periods(frame)
            y_col = "target"
        else:
            features, y_col = daily_features, target(h)
            train, val, test = periods(daily[daily[y_col].notna()].copy(), h)
        assert features == result["features"]
        assert len(test) == result["test_rows"] and len(val) == result["validation_rows"]
        old = next(row for row in result["models"] if row["id"] == "catboost")
        checkpoint = config.ARTIFACT_DIR / f"catboost_search_{aggregation}_{h}.json"
        search = {"version": SEARCH_VERSION, "data_hash": digest, "train_end": config.TRAIN_END,
                  "val_end": config.VAL_END, "horizon": h, "aggregation": aggregation, "trials": []}
        if checkpoint.exists():
            saved = json.loads(checkpoint.read_text())
            if all(saved.get(k) == search[k] for k in ("version", "data_hash", "train_end", "val_end", "horizon", "aggregation")):
                search = saved
        configs = candidates()
        for i, params in enumerate(configs):
            if i < len(search["trials"]):
                continue
            log(f"SEARCH {aggregation} {h} trial {i+1}/{len(configs)}: {params}", flush=True)
            model = make_model(**params, thread_count=4)
            model.fit(train[features], train[y_col], eval_set=(val[features], val[y_col]),
                      use_best_model=True, early_stopping_rounds=PATIENCE)
            selected_params = {**params, "iterations": int(model.tree_count_)}
            trial = {"parameters": selected_params, "search_parameters": params,
                     "validation": scores(val[y_col], model.predict(val[features]))}
            search["trials"].append(trial)
            temporary = checkpoint.with_suffix(".json.tmp")
            temporary.write_text(json.dumps(search, indent=2, allow_nan=False))
            temporary.replace(checkpoint)
            log(f"VALIDATION {aggregation} {h} trial {i+1}: RMSE={trial['validation']['rmse']:.5f}, trees={model.tree_count_}", flush=True)
        all_trials = old["trials"] + search["trials"]
        winner = select_trial(all_trials)
        # Refit only the validation winner on training + validation; never pick by test results.
        model = make_model(**winner["parameters"], thread_count=4)
        fit = pd.concat([train, val])
        model.fit(fit[features], fit[y_col])
        pred = model.predict(test[features])
        test_scores = scores(test[y_col], pred)
        per_city = {}
        for city in sorted(test["city"].unique()):
            mask = test["city"].to_numpy() == city
            per_city[city] = scores(test[y_col].to_numpy()[mask], pred[mask])
        row = {"id": "catboost", "parameters": winner["parameters"], "validation": winner["validation"],
               "test": test_scores, "trials": all_trials, "by_location": per_city}
        result["catboost_before_extended_search"] = {k: old[k] for k in ("validation", "test", "parameters")}
        result["models"] = [row if r["id"] == "catboost" else r for r in result["models"]]
        result["catboost_extended_search"] = {"version": SEARCH_VERSION, "new_trials": len(configs),
            "total_trials": len(all_trials), "max_iterations": MAX_ITERATIONS, "early_stopping_rounds": PATIENCE,
            "selection_metric": "2023 validation RMSE", "completed_at": datetime.now(timezone.utc).isoformat()}
        result["selection"] = "Other models: 3 validation candidates each. CatBoost: 3 initial plus 13 additional early-stopped candidates. Selection uses validation RMSE only."
        result["generated_at"] = datetime.now(timezone.utc).isoformat()
        write_result(result)
        log(f"FINAL {aggregation} {h}: validation RMSE {old['validation']['rmse']:.5f} -> {row['validation']['rmse']:.5f}; test RMSE {old['test']['rmse']:.5f} -> {row['test']['rmse']:.5f}", flush=True)
