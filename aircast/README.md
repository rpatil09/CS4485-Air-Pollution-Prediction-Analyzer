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
finishes. **CatBoost · tuned** and the other three rows are controlled evaluation results;
they do not silently replace the forecast models or prediction lines.

## Reproducible tuning and measured results
The repository includes completed comparison JSONs for all seven daily horizons and the
weekly median target. See [the measured results report](MODEL_EVALUATION.md) for metrics,
selected parameters, validation search budgets, dataset hash and environment versions.

For each target, Linear Regression (OLS/Ridge), Random Forest, XGBoost, and CatBoost use the
same feature table and exact eligible rows from the bundled EPA/NOAA CSV. Each method tests
three explicit configurations using training years 2015–2022 and validation year 2023.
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
