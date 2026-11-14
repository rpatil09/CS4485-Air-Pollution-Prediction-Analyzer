"""Settings. Every path and split date can be overridden with an environment variable."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DATA_CSV = Path(os.getenv("AIRCAST_DATA_CSV", ROOT / "data" / "combined_epa_noaa_2015_2025_clean.csv"))
ARTIFACT_DIR = Path(os.getenv("AIRCAST_ARTIFACT_DIR", ROOT / "artifacts"))
# Optional file with lat/lon and EPA/NOAA station ids per city (see data/stations.example.json)
STATIONS_JSON = Path(os.getenv("AIRCAST_STATIONS_JSON", ROOT / "data" / "stations.json"))

PRIMARY_CITY = os.getenv("AIRCAST_PRIMARY_CITY", "Dallas")

# Chronological split, exactly as in baseline_catboost.py
TRAIN_END = os.getenv("AIRCAST_TRAIN_END", "2023-01-01")   # train: date < TRAIN_END
VAL_END = os.getenv("AIRCAST_VAL_END", "2024-01-01")       # val: TRAIN_END <= date < VAL_END; test: date >= VAL_END

# CatBoost settings from the baseline (iterations chosen by early stopping on the 2023 validation year)
CATBOOST_PARAMS = dict(
    iterations=int(os.getenv("AIRCAST_ITERATIONS", 418)),
    depth=8,
    learning_rate=0.03,
    loss_function="RMSE",
    random_seed=42,
    verbose=0,
    thread_count=-1,
    allow_writing_files=False,   # no catboost_info folder
)

# Forecast horizons: one model per day ahead (1 = tomorrow ... HORIZONS = a week out).
HORIZONS = int(os.getenv("AIRCAST_HORIZONS", 7))
# Day 1 keeps the tuned iteration count above. Days 2+ pick theirs by early stopping on the 2023 validation year,
# capped here.
MAX_ITERATIONS = int(os.getenv("AIRCAST_MAX_ITERATIONS", 1500))
EARLY_STOPPING_ROUNDS = 50
# Central share of outcomes the forecast range should cover (0.8 = 10th to 90th percentile of validation misses)
INTERVAL_LEVEL = 0.8

# A city's forecast is "unavailable" if its newest row is older than this many days
# behind the newest date in the whole dataset.
STALE_DAYS = int(os.getenv("AIRCAST_STALE_DAYS", 7))

CORS_ORIGINS = [o for o in os.getenv("AIRCAST_CORS_ORIGINS", "*").split(",") if o]

MODEL_NAME = "CatBoost"
