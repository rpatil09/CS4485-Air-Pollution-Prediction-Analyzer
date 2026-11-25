"""Rebuild the metrics report and CSV from completed, validation-selected results."""
import csv
import importlib.metadata
import json
import platform
from pathlib import Path
from app import config
from app.comparison import fingerprint, read_comparison, select_trial

NAMES = {"linear": "Linear regression (baseline)", "randomForest": "Random Forest", "xgboost": "XGBoost",
         "catboost": "CatBoost · tuned", "catboostCurrent": "CatBoost · current"}


def report():
    tasks = [(h, "daily") for h in range(1, config.HORIZONS + 1)] + [(1, "weekly")]
    results = [read_comparison(h, fingerprint(), agg) for h, agg in tasks]
    for result in results:
        if not result["available"] or not result.get("catboost_extended_search"):
            raise ValueError("Wait for all broader CatBoost searches to finish before rebuilding the report.")
        for row in result["models"]:
            assert row["test"]["n"] == result["test_rows"]
            assert row["validation"]["n"] == result["validation_rows"]
            assert select_trial(row["trials"])["parameters"] == row["parameters"]
            assert sum(r["n"] for r in row["by_location"].values()) == result["test_rows"]
    lines = ["# AirCast measured model evaluation", "",
             "Measured from the bundled EPA/NOAA dataset across all 23 locations. Forecasts continue to use the existing CatBoost models; tuned rows are evaluation candidates.", "",
             f"Dataset SHA-256: `{fingerprint()}`.", "",
             "## Method", "",
             "Training: 2015–2022; validation: 2023; test: 2024–2025. Each model uses identical eligible rows, features and chronological boundaries within a target. Linear scaling is fitted on training rows inside its pipeline. Features use current/past observations only.", "",
             "Linear regression, Random Forest and XGBoost each retain three validation candidates. CatBoost considers the original three plus 13 additional configurations (16 total per target). The broader search varies depth 4–10, learning rate, L2 regularization, split randomness, feature sampling and compatible Bayesian/Bernoulli/MVS sampling settings. New trials allow up to 2,000 trees with early stopping after 75 non-improving validation rounds.", "",
             "Validation RMSE selects both configuration and tree count. The winner is refitted on training + validation, with that fixed tree count, then scored on the test period. The previous validation winner remains a candidate. No test score selects a configuration or replaces the current forecaster.", "",
             "This is a bounded search, not a global optimum guarantee. It reuses previously reported test years and is not a new independent holdout study. CatBoost has a larger search budget than the other methods. Compare models within their forecast target: next week's median is a different target from a daily concentration.", "",
             "## CatBoost before and after the broader search", "",
             "Before means the prior three-candidate winner, not necessarily the current forecasting model.", "",
             "| Target | Before val RMSE | After val RMSE | Before test RMSE | After test RMSE | Current forecast test RMSE |",
             "|---|---:|---:|---:|---:|---:|"]
    for result in results:
        old = result["catboost_before_extended_search"]
        new = next(r for r in result["models"] if r["id"] == "catboost")
        target = "Weekly median" if result["aggregation"] == "weekly" else f"Day {result['horizon']}"
        lines.append(f"| {target} | {old['validation']['rmse']:.5f} | {new['validation']['rmse']:.5f} | {old['test']['rmse']:.5f} | {new['test']['rmse']:.5f} | {result['current_catboost']['test']['rmse']:.5f} |")
    lines += ["", "Lower MAE/RMSE is better; higher R² is better. Error units are µg/m³. A lower validation error does not guarantee a lower test error.", "",
              "## Environment", "", "| Dependency | Version |", "|---|---|", f"| Python | {platform.python_version()} |"]
    for package in ("numpy", "pandas", "scikit-learn", "xgboost", "catboost"):
        lines.append(f"| {package} | {importlib.metadata.version(package)} |")
    lines += ["", "Tree model seed: 42; at most four threads per estimator. All trials and effective best tree counts are retained in the comparison JSONs.", ""]
    records = []
    for result in results:
        h, agg = result["horizon"], result["aggregation"]
        target = "Next week's median PM2.5" if agg == "weekly" else f"Daily PM2.5 · {h} day(s) ahead"
        lines += [f"## {target}", "", f"Training rows: {result['train_rows']:,}; validation rows: {result['validation_rows']:,}; test rows: {result['test_rows']:,}; inputs: {len(result['features'])}.", "",
                  "| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |", "|---|---:|---:|---:|---:|---:|"]
        for row in result["models"] + [result["current_catboost"]]:
            v, t = row["validation"], row["test"]
            count = len(row.get("trials", [])) or "saved model"
            lines.append(f"| {NAMES[row['id']]} | {count} | {v['rmse']:.5f} | {t['mae']:.5f} | {t['rmse']:.5f} | {t['r2']:.5f} |")
            records.append(dict(target=agg, horizon=h, model=row["id"], candidates=count, validation_rmse=v["rmse"], test_mae=t["mae"], test_rmse=t["rmse"], test_r2=t["r2"], test_rows=t["n"], parameters=json.dumps(row["parameters"])))
        lines += ["", "Selected configurations:", ""]
        for row in result["models"]:
            lines.append(f"- **{NAMES[row['id']]}**: `" + ", ".join(f"{k}={v}" for k, v in row["parameters"].items()) + "`.")
        filename = "comparison_weekly.json" if agg == "weekly" else f"comparison_h{h}.json"
        lines += ["", f"All validation trials and per-city scores: `backend/artifacts/{filename}`.", ""]
    lines += ["## Reproduce", "", "From `backend`:", "", "```bash", "python -m scripts.tune_catboost", "python -m scripts.report_comparison", "```", "",
              "Searches resume checkpointed trials and skip completed targets. Forecast weights, intervals, saved forecasting metrics and prediction lines are preserved. Expanded searches and their reused test period should be reported alongside the original results.", ""]
    root = Path(__file__).resolve().parents[2]
    (root / "MODEL_EVALUATION.md").write_text("\n".join(lines))
    with (config.ARTIFACT_DIR / "model_comparison_summary.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(records[0]))
        writer.writeheader()
        writer.writerows(records)
    print(f"Validated {len(results)} comparisons and wrote the report + {len(records)}-row CSV.")


if __name__ == "__main__":
    report()
