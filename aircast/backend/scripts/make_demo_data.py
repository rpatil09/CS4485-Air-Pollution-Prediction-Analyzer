"""Build a SYNTHETIC combined CSV with the same columns as the real one, so the API can be tried and tested
before the real file is in place. Dallas rows come from merged_multiyear.csv if given; other cities are noisy
copies. Nothing here is real data for those cities.

Usage: python -m scripts.make_demo_data [merged_multiyear.csv] [out.csv]
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

src = Path(sys.argv[1]) if len(sys.argv) > 1 else None
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("data/demo_combined.csv")
rng = np.random.default_rng(7)

if src and src.exists():
    m = pd.read_csv(src, parse_dates=["date"])
    base = pd.DataFrame({"date": m["date"], "pm25": m["pm25"], "tmax_c": m["TMAX_C"], "tmin_c": m["TMIN_C"],
                         "prcp_mm": m["PRECIP_TOTAL_mm"], "awnd_ms": m["WIND_AVG_ms"]})
else:
    d = pd.date_range("2019-01-01", "2024-12-31")
    doy = d.dayofyear.to_numpy()
    base = pd.DataFrame({"date": d, "pm25": 9 + 2 * np.sin(doy / 58) + rng.gamma(2, 1.5, len(d)),
                         "tmax_c": 22 + 10 * np.sin((doy - 100) / 58), "tmin_c": 11 + 10 * np.sin((doy - 100) / 58),
                         "prcp_mm": rng.gamma(0.3, 4, len(d)), "awnd_ms": rng.gamma(6, 0.75, len(d))})

frames = []
for i, city in enumerate(["Dallas", "El Paso", "Odessa", "Lubbock", "Houston", "Austin"]):
    f = base.copy()
    if i:
        f["pm25"] = (f["pm25"].shift(i).bfill() * rng.uniform(0.8, 1.2) + rng.normal(0, 1.2, len(f))).clip(lower=0.5)
        f["tmax_c"] += rng.normal(0, 1.5, len(f))
        f = f.sample(frac=0.93, random_state=i).sort_values("date")       # some missing days
    f["wsf2_ms"] = f["awnd_ms"] * 1.9 + rng.normal(0, 0.5, len(f))
    f["smoke_level"] = rng.choice([0, 0, 0, 0, 1, 2], len(f))
    f["fog"] = rng.choice([0, 1], len(f), p=[0.92, 0.08])
    f.insert(0, "city", city)
    frames.append(f)
df = pd.concat(frames)
df = df.dropna(subset=["pm25"])
out.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(out, index=False)
print(f"wrote {len(df):,} rows to {out}  (SYNTHETIC)")
