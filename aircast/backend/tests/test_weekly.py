"""Weekly aggregation and predictions. Synthetic data only."""
import numpy as np
import pandas as pd

from app.weekly import MIN_DAYS, PRCP_DAY_CAP, build_weekly_features, weekly_periods, weekly_table


def _days(city, start, n, **over):
    d = pd.DataFrame({"city": city, "date": pd.date_range(start, periods=n), "pm25": 8.0, "tmax_c": 30.0, "tmin_c": 20.0,
                      "prcp_mm": 0.0, "awnd_ms": 4.0, "wsf2_ms": 8.0, "smoke_level": 0, "fog": 0})
    for k, v in over.items():
        d[k] = v
    return d


def test_outlier_day_does_not_move_weekly_median_or_wind():
    d = _days("A", "2024-01-01", 7)                    # Monday to Sunday
    d.loc[2, ["pm25", "awnd_ms", "prcp_mm"]] = [200.0, 40.0, 300.0]
    w = weekly_table(d).iloc[0]
    assert w["pm25_med"] == 8.0 and w["awnd_med"] == 4.0          # a plain mean would be 35.4 and 9.1
    assert w["prcp_total"] == PRCP_DAY_CAP and w["rain_days"] == 1  # a storm day is capped, not 300 mm


def test_weeks_with_too_few_days_dropped():
    d = pd.concat([_days("A", "2024-01-01", MIN_DAYS), _days("A", "2024-01-08", MIN_DAYS - 1)])
    assert len(weekly_table(d)) == 1


def test_target_is_exactly_next_calendar_week():
    d = pd.concat([_days("A", "2024-01-01", 7, pm25=1.0), _days("A", "2024-01-08", 7, pm25=2.0),
                   _days("A", "2024-01-22", 7, pm25=4.0)])           # Jan 15 week is missing
    f, feats, _ = build_weekly_features(d)
    f = f[f["city"] == "A"].set_index("week")
    assert f.loc["2024-01-01", "target"] == 2.0
    assert pd.isna(f.loc["2024-01-08", "target"])                    # next week missing: no target, not week-after
    assert "target" not in feats


def test_no_test_week_is_a_training_target():
    d = pd.concat([_days("A", s, 7) for s in pd.date_range("2022-10-03", "2024-02-26", freq="7D")])
    f, _, _ = build_weekly_features(d)
    f = f[f["target"].notna() & f["pm25_med"].notna()]
    tr, va, te = weekly_periods(f)
    assert (tr["week"] + pd.Timedelta(days=14) <= pd.Timestamp("2023-01-01")).all()
    assert (va["week"] + pd.Timedelta(days=14) <= pd.Timestamp("2024-01-01")).all()
    assert (te["week"] >= pd.Timestamp("2024-01-01")).all()
