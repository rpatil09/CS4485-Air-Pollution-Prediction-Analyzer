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

## Trained model comparison
The daily Model Evaluation page compares **Linear Regression (trained baseline), Random Forest,
XGBoost, and CatBoost** in distinct colors. Choose test MAE or RMSE; exact validation/test
scores and R² remain available beneath the chart. The comparison is across all locations,
for the selected forecast horizon. It uses the same feature table, eligible rows, and date
boundaries for every method. Each method is fitted on training years for validation scores,
then refitted on training + validation for test scores. XGBoost uses fixed settings;
Random Forest retains the original project's settings. These are controlled reruns, not
scores copied from earlier experiments with different inputs or splits.

`python run.py` evaluates missing comparisons in a background process so the app can open
immediately. Keep it running while evaluation finishes (several minutes on the first run).
Completed results are cached per horizon and reused until data or split boundaries change.
The chart updates every 10 seconds while waiting; missing scores are never displayed as zero.
To evaluate explicitly, from `backend` run `python -m scripts.compare_models` (all horizons)
or `python -m scripts.compare_models --horizon 1` (one horizon). Install the updated
requirements first; they now include XGBoost. Existing forecasting models are not overwritten.

The earlier same-as-today, usual-level and blend baselines are **forecasting rules**, not
separately trained ML regressors. Persistence repeats today; climatology uses a training-years
city/month average; the blend is 55% today + 45% climatology. Their definitions remain in
the comparison's expandable explanation. Weekly evaluations retain their separate rule-based
comparison because predicting a weekly median is a different target from daily PM2.5.

Daily and weekly actual-vs-predicted charts use solid blue for Actual and dashed orange for
Predicted, with Both / Actual only / Predicted only buttons. The y-axis stays fixed while
switching series. The weekly prediction band hides with the predicted series.


## macOS: XGBoost / OpenMP setup
If XGBoost reports that `libomp.dylib` could not be loaded, install the native runtime:

    brew install libomp

Then restart `python run.py`. The pip update notice is unrelated.
Comparison training loads XGBoost only when needed; missing OpenMP no longer prevents
AirCast's API and existing CatBoost forecasts from starting. Cached comparison results
also remain readable without importing XGBoost. The comparison process prints the
setup command when its native runtime is unavailable.
