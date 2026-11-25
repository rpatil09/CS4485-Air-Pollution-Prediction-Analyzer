# AirCast – Texas next-day PM2.5 forecast

## Run everything (frontend + API + CatBoost model + dataset)
    pip install -r backend/requirements.txt
    python run.py
Opens http://127.0.0.1:8000. First run trains the model (~1 min) from `backend/data/combined_epa_noaa_2015_2025_clean.csv`.

## Develop the frontend
    cd frontend && npm install
    npm run dev          # http://localhost:5173, proxies /api to :8000
    npm run build        # writes ../backend/static (served by FastAPI)

## Tests
    cd backend && python -m pytest -q
API docs: http://127.0.0.1:8000/docs

## Unified model evaluation
Use the shared **Location**, **Forecast target**, and **Days ahead** filters. The same page
has **Predictions**, **Model comparison**, and **Details & diagnostics** views.
The target dropdown switches between daily concentrations and next week's median; the latter
is a separately trained weekly model, not the mean of seven daily predictions. The current
location, view and daily horizon stay selected when switching targets.

The comparison uses a compact table with validation RMSE, test MAE/RMSE/R², and percentage
RMSE improvement over the trained linear baseline. **CatBoost · current** is highlighted:
its scores come from the existing forecast artifacts and remain visible even before tuning
finishes. The comparison displays only the current CatBoost model alongside Linear Regression,
Random Forest, and XGBoost. Broader CatBoost experiments remain in the evaluation report.

## Reproducible tuning and measured results
The repository includes completed comparison JSONs for all seven daily horizons and the
weekly median target. See [the measured results report](MODEL_EVALUATION.md) for metrics,
selected parameters, validation search budgets, dataset hash and environment versions.

For each target, Linear Regression (OLS/Ridge), Random Forest, XGBoost, and CatBoost use the
same feature table and exact eligible rows from the bundled EPA/NOAA CSV. The initial search tests
three configurations per method using training years 2015–2022 and validation year 2023;
the broader CatBoost search below expands its budget to 16 candidates.
**Only validation RMSE selects parameters.** Scaling for the linear models is fitted inside
the training pipeline. The selected estimator is then refitted on training + validation and
scored on 2024–2025. This is a bounded search, not a claim of globally optimal parameters.
Daily and weekly scores must be compared within their own targets, because their units of
observation and PM2.5 targets differ. Test metrics are reporting only; they never choose a
candidate or automatically promote a model to forecasting.

`python run.py` reuses bundled results when the dataset hash, split, target and comparison
version match. Missing evaluations run in the background, and the table updates every ten
seconds. Results save after each model, so interrupted evaluation can resume. No missing
score is shown as zero. The native ML libraries are imported only when evaluation is needed.

From `backend`, run `python -m scripts.compare_models` for all horizons plus weekly, or
`python -m scripts.compare_models --horizon 1 --daily-only` for the next-day comparison.
To intentionally rerun an existing evaluation, move its `artifacts/comparison_hN.json`
(or `comparison_weekly.json`) aside first. The current forecast artifacts are not overwritten.

Actual-vs-predicted graphs retain solid blue **Actual**, dashed orange **Predicted**, and
**Both / Actual only / Predicted only** controls. Their y-scale stays fixed when hiding a
series. The weekly range hides with the predicted series.

## macOS OpenMP runtime
If XGBoost reports a missing `libomp.dylib`, run `brew install libomp`, then restart
`python run.py`. The pip update notice is unrelated. Missing XGBoost dependencies do not
prevent the API or existing CatBoost forecasts from starting.

## Broader CatBoost search
Run `python -m scripts.tune_catboost` from `backend` to extend the initial three
CatBoost trials with 13 fixed configurations per target. The search varies depth
(4–10), learning rate, L2 regularization, split randomness, feature sampling, and
Bayesian/Bernoulli/MVS bootstrapping. Each new trial allows up to 2,000 trees and
stops after 75 validation rounds without improvement. Its best validation iteration
becomes the fixed tree count when refitting on training + validation.

Selection considers all 16 CatBoost candidates, including the original three, and
uses validation RMSE exclusively. The other models retain their three-candidate
search budgets; the table displays each budget. This expanded experiment reuses
the previously reported test period, so it is not a new independent holdout study.
No test score chooses a configuration or replaces the current forecasting model.

Use `--target daily --horizons 1` for next-day only, `--target weekly` for weekly
only, or no options for all seven daily targets plus weekly. Trials checkpoint
after each fit and completed searches are reused. The comparison artifacts include
before/after scores, all validation trials, selected parameters, and the search budget.

Regenerate the results report after a completed broader search with
`python -m scripts.report_comparison` from `backend`.

See [the broader CatBoost tuning results](CATBOOST_TUNING_RESULTS.md) for measured before/after RMSE and the detailed-file sync status. The completed run's full comparison JSONs, validation trials, per-city scores and CSV are bundled in the repository. Cached results load without rerunning the search.

From `backend`, regenerate the report after the broader search completes with `python -m scripts.report_comparison`.

## Model comparison display
Switch between **Table** and **Bar chart** in Model Comparison. The chart uses a distinct color for Linear Regression, Random Forest, XGBoost, and the current CatBoost forecaster. Choose test RMSE, test MAE, validation RMSE, or test R². Display and metric selections persist while changing forecast horizon or switching daily/weekly targets. Error bars start at zero; R² supports negative values. Missing scores are labeled rather than drawn as zero.
