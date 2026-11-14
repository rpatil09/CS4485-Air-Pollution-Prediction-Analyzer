# AirCast backend (FastAPI + CatBoost)

Serves next-day PM2.5 forecasts, history, model scores and data-quality info for the AirCast frontend.
The model and features are ported from `baseline_catboost.py`. A test confirms the feature table is
identical to the baseline script's on the same data.

## Run it (VS Code terminal, from this folder)

```
python -m venv .venv
.venv\Scripts\activate          # Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

1. `data/combined_epa_noaa_2015_2025_clean.csv` is already here (or set `AIRCAST_DATA_CSV`). `artifacts/` holds a model trained on it, so you can skip step 2 until the data changes.
   Required columns: `city, date, pm25, tmax_c, tmin_c, prcp_mm, awnd_ms, wsf2_ms, smoke_level, fog`.
2. Train (about a minute): `python -m scripts.train`  → writes `artifacts/`
3. Start the API: `uvicorn app.main:app --reload`
4. Open http://127.0.0.1:8000/docs to try every endpoint.

No real CSV yet? `python -m scripts.make_demo_data` builds a **synthetic** file at `data/demo_combined.csv`
(set `AIRCAST_DATA_CSV` to it). Its numbers mean nothing. Test with `python -m pytest -q tests`.

## Endpoints

| Endpoint | Frontend use |
|---|---|
| `GET /api/meta` | period, location count, model, split |
| `GET /api/locations` | Texas Overview map and coverage table (id, lat/lon, matchedDays, usableObs, avgPm25, coveragePct, mae) |
| `GET /api/locations/{id}/forecast` | "Predicted PM2.5 for Tomorrow" card plus Latest Available Observation tiles |
| `GET /api/locations/{id}/history?start&end&freq=daily\|monthly` | Historical Trends charts |
| `GET /api/locations/{id}/predictions?last=30` | actual vs predicted charts |
| `GET /api/locations/{id}/data-quality` | Data Quality panel |
| `GET /api/model/metrics?location=dallas` | Model Evaluation: validation and test scores, per location, by season, by PM2.5 level |
| `GET /api/model/feature-importance` | Model Feature Importance (city columns hidden) |
| `GET /api/health` | liveness |

Fields are camelCase and match `aircast-data.js`. `{id}` is the lowercase city name with dashes (`el-paso`).

## Error states

Every error is `{"error": {"code", "message"}}`, so the UI can show the matching state:
`no_data` (404), `missing_weather` (422), `forecast_unavailable` (422), `model_not_trained` (503), `api_failure` (500).
Loading is a client state.

## Things to know

- **1 to 7 days ahead.** Training writes one model per day ahead (`model_h1.cbm` … `model_h7.cbm`). Each one reads the
  same inputs (today's data only) and predicts its own day directly, so no model uses another's output and no weather
  forecast is needed. Day 1 keeps the tuned 418 trees. Days 2+ pick their tree count by early stopping on 2023.
  `?horizon=1..7` selects the day on `/predictions`, `/model/metrics` and `/model/feature-importance`. The forecast
  returns all 7 days plus their average (`days`, `weekly`). `/model/metrics` also returns `horizons`, the error by day ahead.
- **Likely range.** Each day has an 80% range taken from that model's 2023 misses, set separately for low, middle and
  high predicted levels. Test coverage is reported per day (about 78–81% on the real data).
- **Baselines.** Same as today (persistence), the usual level (the 2015–2022 city average for the target month), and a blend of the two.
- **Pressure is not in the new CSV.** The forecast `latest` object has temperature, wind, rain and the 7-day average
  PM2.5, but no sea-level pressure. Drop that tile or add the column.
- **Split text for the UI.** Training is 2015–2022, validation 2023, test 2024 onward (`AIRCAST_TRAIN_END`, `AIRCAST_VAL_END`).
  The 418 iterations, depth 8 and learning rate 0.03 were tuned on 2023, as in the baseline.
- **Station details and map coordinates** come from the CSV (`epa_site`, `noaa_station_id`, `epa_latitude/longitude`).
  `data/stations.json` (see `stations.example.json`) can add names, POC, NOAA coordinates and distance.
- **Regional features** (`tx_mean_others`, `tx_max_today`, `west_mean_today`) use other cities' PM2.5 for the same day,
  so a forecast needs every city's latest data to be current. A city whose newest row is more than 7 days behind the
  dataset gets `forecast_unavailable`.
- Duplicate (city, date) rows are dropped and counted. The baseline script kept them.
