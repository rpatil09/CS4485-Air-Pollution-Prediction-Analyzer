"""Usage:  python -m scripts.train_weekly [path/to/combined_epa_noaa_2015_2025_clean.csv]   (run from the backend folder)

Trains the weekly CatBoost model and writes weekly_* files into artifacts/. The daily models are not touched.
"""
import sys
from pathlib import Path

from app import config
from app.weekly import train_weekly

if __name__ == "__main__":
    csv = Path(sys.argv[1]) if len(sys.argv) > 1 else config.DATA_CSV
    train_weekly(csv)
