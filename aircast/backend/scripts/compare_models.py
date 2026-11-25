"""Run from backend: python -m scripts.compare_models [--horizon 1]."""
import argparse
from app import config
from app.comparison import evaluate

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate Linear Regression, Random Forest, XGBoost and CatBoost.")
    parser.add_argument("--horizon", type=int, choices=range(1, config.HORIZONS + 1), default=None)
    args = parser.parse_args()
    evaluate([args.horizon] if args.horizon else None)
