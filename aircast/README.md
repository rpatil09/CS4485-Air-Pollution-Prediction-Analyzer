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
