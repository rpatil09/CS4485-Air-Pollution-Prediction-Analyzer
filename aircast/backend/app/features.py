"""Feature engineering, ported from baseline_catboost.py.

The same function builds features for training and for live forecasts, so the two can never drift apart.
Differences from the baseline script (none change the model inputs):
  * exact duplicate (city, date) rows are dropped and counted instead of silently kept
  * the latest day of each city is kept as a "forecast row" even though its target is unknown
"""
from __future__ import annotations

import numpy as np
import pandas as pd

REQUIRED_COLUMNS = ["city", "date", "pm25", "tmax_c", "tmin_c", "prcp_mm", "awnd_ms",
                    "wsf2_ms", "smoke_level", "fog"]
WEST_CITIES = ["El Paso", "Odessa", "Lubbock"]

NON_CITY_FEATURES = (
    ["pm25_lag1", "tmax_c", "tmin_c", "prcp_mm", "awnd_ms"]
    + ["pm25_yesterday", "pm25_avg3", "pm25_avg7"]
    + ["wsf2_ms", "season_sin", "season_cos", "smoke_level", "fog"]
    + ["tx_mean_others", "tx_max_today", "west_mean_today"]
)

# Friendly names for the UI. pm25_lag1 is today's PM2.5 (the value the next-day target is shifted from).
FEATURE_LABELS = {
    "pm25_lag1": "Current-day PM2.5",
    "pm25_yesterday": "PM2.5 yesterday",
    "pm25_avg3": "3-day average PM2.5",
    "pm25_avg7": "7-day average PM2.5",
    "tmax_c": "Max temperature",
    "tmin_c": "Min temperature",
    "prcp_mm": "Rainfall",
    "awnd_ms": "Average wind speed",
    "wsf2_ms": "Fastest 2-minute wind",
    "season_sin": "Season (sine)",
    "season_cos": "Season (cosine)",
    "smoke_level": "Wildfire smoke level",
    "fog": "Fog",
    "tx_mean_others": "Texas average (other cities)",
    "tx_max_today": "Texas maximum today",
    "west_mean_today": "West Texas average",
}
WEATHER_COLUMNS = ["tmax_c", "tmin_c", "prcp_mm", "awnd_ms", "wsf2_ms"]


def slug(city: str) -> str:
    return city.lower().replace(" ", "-")


def load_clean(path) -> tuple[pd.DataFrame, dict]:
    df = pd.read_csv(path)
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"CSV is missing required columns: {missing}")
    df["date"] = pd.to_datetime(df["date"])
    dup_mask = df.duplicated(subset=["city", "date"])
    n_dup = int(dup_mask.sum())
    dups_by_city = df[dup_mask].groupby("city").size().to_dict()
    df = df.drop_duplicates(subset=["city", "date"], keep="first")
    df = df.sort_values(["city", "date"]).reset_index(drop=True)
    return df, {"duplicate_rows_dropped": n_dup, "duplicates_by_city": {k: int(v) for k, v in dups_by_city.items()}}


def _rolling_mean(df: pd.DataFrame, window: str) -> np.ndarray:
    # df is sorted by (city, date), so the grouped result lines up row for row
    out = df.set_index("date").groupby("city")["pm25"].rolling(window, min_periods=1).mean()
    return out.to_numpy()


def target(h: int) -> str:
    """Column holding the PM2.5 measured h calendar days after the row's date (NaN when that day is missing)."""
    return f"pm25_h{h}"


def build_features(df: pd.DataFrame, city_columns: list[str] | None = None, horizons: int = 7):
    """Return (frame_with_features, feature_list, city_columns).

    Pass city_columns (saved at training time) when building features for inference, so the one-hot
    city columns match what the model saw. Also adds one target column per forecast horizon (1..horizons days ahead),
    looked up by exact calendar date so a gap in the record never shifts a target onto the wrong day.
    """
    df = df.sort_values(["city", "date"]).reset_index(drop=True).copy()
    g = df.groupby("city")

    by_day = df.set_index(["city", "date"])["pm25"]
    by_day = by_day[~by_day.index.duplicated()]
    for h in range(1, horizons + 1):
        ahead = pd.MultiIndex.from_arrays([df["city"], df["date"] + pd.Timedelta(days=h)])
        df[target(h)] = by_day.reindex(ahead).to_numpy()

    df["pm25_tomorrow"] = g["pm25"].shift(-1)
    df["pm25_lag1"] = df["pm25"]
    df["date_diff"] = g["date"].diff(-1).dt.days.abs()      # gap to the next row, must be 1 for a valid target

    doy = df["date"].dt.dayofyear
    df["season_sin"] = np.sin(2 * np.pi * doy / 365.25)
    df["season_cos"] = np.cos(2 * np.pi * doy / 365.25)

    dummies = pd.get_dummies(df["city"], prefix="city", drop_first=True, dtype=int)
    if city_columns is None:
        city_columns = list(dummies.columns)
    else:
        dummies = dummies.reindex(columns=city_columns, fill_value=0)
    df = pd.concat([df, dummies], axis=1)

    g = df.groupby("city")
    df["prev_gap"] = g["date"].diff().dt.days
    df["pm25_yesterday"] = g["pm25"].shift(1).where(df["prev_gap"] == 1)
    df["pm25_yesterday"] = df["pm25_yesterday"].fillna(df["pm25"])
    df["pm25_avg3"] = _rolling_mean(df, "3D")
    df["pm25_avg7"] = _rolling_mean(df, "7D")

    daily = df.groupby("date")["pm25"].agg(reg_sum="sum", reg_count="count", reg_max="max")
    df = df.join(daily, on="date")
    df["tx_mean_others"] = (df["reg_sum"] - df["pm25"]) / (df["reg_count"] - 1)
    df["tx_mean_others"] = df["tx_mean_others"].replace([np.inf, -np.inf], np.nan).fillna(df["pm25"])
    df["tx_max_today"] = df["reg_max"]

    west = (df[df["city"].isin(WEST_CITIES)].groupby("date")["pm25"].mean().rename("west_mean_today"))
    df = df.join(west, on="date")
    df["west_mean_today"] = df["west_mean_today"].fillna(df["pm25"])

    # exact feature order of the baseline script: base, history, wind/season/smoke/fog, cities, regional
    features = (["pm25_lag1", "tmax_c", "tmin_c", "prcp_mm", "awnd_ms"]
                + ["pm25_yesterday", "pm25_avg3", "pm25_avg7"]
                + ["wsf2_ms", "season_sin", "season_cos", "smoke_level", "fog"]
                + list(city_columns)
                + ["tx_mean_others", "tx_max_today", "west_mean_today"])
    return df, features, city_columns
