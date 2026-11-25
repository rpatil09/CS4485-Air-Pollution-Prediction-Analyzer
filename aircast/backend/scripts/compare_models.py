"""Run from backend: python -m scripts.compare_models [--horizon 1]."""
import argparse
import sys
from app import config
from app.comparison import evaluate

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate Linear Regression, Random Forest, XGBoost and CatBoost.")
    parser.add_argument("--horizon", type=int, choices=range(1, config.HORIZONS + 1), default=None)
    parser.add_argument("--daily-only", action="store_true", help="Skip the separate weekly-median comparison")
    args = parser.parse_args()
    try:
        evaluate([args.horizon] if args.horizon else None, include_weekly=not args.daily_only)
    except RuntimeError as exc:
        print(f"Model comparison unavailable: {exc}", file=sys.stderr)
        sys.exit(1)
