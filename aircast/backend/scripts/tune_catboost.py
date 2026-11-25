"""Run a broader, resumable validation-only CatBoost parameter search."""
import argparse
from app import config
from app.catboost_search import run

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", choices=("all", "daily", "weekly"), default="all")
    parser.add_argument("--horizons", type=int, nargs="+", choices=range(1, config.HORIZONS + 1))
    args = parser.parse_args()
    tasks = [(h, "daily") for h in (args.horizons or range(1, config.HORIZONS + 1))] if args.target != "weekly" else []
    if args.target != "daily":
        tasks.append((1, "weekly"))
    run(tasks)
