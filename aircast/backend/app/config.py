#Settings with environment variable overrides.
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DATA_CSV = Path(os.getenv("AIRCAST_DATA_CSV", ROOT / "data" / "combined_epa_noaa_2015_2025_clean.csv"))
ARTIFACT_DIR = Path(os.getenv("AIRCAST_ARTIFACT_DIR", ROOT / "artifacts"))
# Optional city coordinates and station IDs
STATIONS_JSON = Path(os.getenv("AIRCAST_STATIONS_JSON", ROOT / "data" / "stations.json"))

PRIMARY_CITY = os.getenv("AIRCAST_PRIMARY_CITY", "Dallas")

# Date splits from baseline_catboost.py
TRAIN_END = os.getenv("AIRCAST_TRAIN_END", "2023-01-01")   # train: date < TRAIN_END
VAL_END = os.getenv("AIRCAST_VAL_END", "2024-01-01")       # val: TRAIN_END <= date < VAL_END; test: date >= VAL_END

# Baseline CatBoost settings with iterations tuned on 2023 validation data
CATBOOST_PARAMS = dict(
    iterations=int(os.getenv("AIRCAST_ITERATIONS", 418)),
    depth=8,
    learning_rate=0.03,
    loss_function="RMSE",
    random_seed=42,
    verbose=0,
    thread_count=-1,
    allow_writing_files=False,   #prevents catboost_info folder
)

#One model for each forecast day
HORIZONS = int(os.getenv("AIRCAST_HORIZONS", 7))
# Day 1 uses tuned iterations; later days use early stopping on 2023 validation data
MAX_ITERATIONS = int(os.getenv("AIRCAST_MAX_ITERATIONS", 1500))
EARLY_STOPPING_ROUNDS = 50
# Forecast range based on the middle 80% of validation errors
INTERVAL_LEVEL = 0.8

# Mark forecasts unavailable if city data is too far behind the latest dataset date
STALE_DAYS = int(os.getenv("AIRCAST_STALE_DAYS", 7))

CORS_ORIGINS = [o for o in os.getenv("AIRCAST_CORS_ORIGINS", "*").split(",") if o]

MODEL_NAME = "CatBoost"
