"""Usage:  python -m scripts.train [path/to/combined_epa_noaa_2015_2025_clean.csv]   (run from the backend folder)"""
import sys
from pathlib import Path

from app import config
from app.training import train

if __name__ == "__main__":
    csv = Path(sys.argv[1]) if len(sys.argv) > 1 else config.DATA_CSV
    train(csv)
