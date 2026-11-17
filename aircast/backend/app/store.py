"""In-memory store: loads the data CSV and trained artifacts once at startup and answers every query."""
from __future__ import annotations

import json
import logging
from pathlib import Path

import numpy as np
import pandas as pd
from catboost import CatBoostRegressor

from . import config
from .aqi import pm25_to_aqi
from .features import WEATHER_COLUMNS, build_features, load_clean, slug
from .training import SEASONS, apply_interval, scores

log = logging.getLogger("aircast")


class AircastError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


def _f(x):
    return None if x is None or pd.isna(x) else float(x)


class Store:
    def __init__(self):
        self.df: pd.DataFrame | None = None
        self.feat: pd.DataFrame | None = None
        self.features: list[str] = []
        self.model: CatBoostRegressor | None = None
        self.meta: dict = {}
        self.metrics: dict = {}
        self.importance: list[dict] = []
        self.preds: pd.DataFrame | None = None
        self.weekly_preds: pd.DataFrame | None = None     # weekly test predictions (optional, from scripts.train_weekly)
        self.weekly: dict = {}
        self.stations: dict = {}
        self.load_info: dict = {}
        self.city_by_slug: dict[str, str] = {}

    # ---------- loading ----------
    def load(self, data_csv: Path | None = None, artifact_dir: Path | None = None):
        data_csv = data_csv or config.DATA_CSV
        art = artifact_dir or config.ARTIFACT_DIR
        if not Path(data_csv).exists():
            raise FileNotFoundError(f"Data file not found: {data_csv}. Put the combined EPA+NOAA CSV there or set AIRCAST_DATA_CSV.")
        self.df, self.load_info = load_clean(data_csv)
        self.city_by_slug = {slug(c): c for c in sorted(self.df["city"].unique())}

        self.models, self.horizons, self.model = {}, [], None
        if (art / "model_h1.cbm").exists() and (art / "meta.json").exists():
            self.meta = json.loads((art / "meta.json").read_text())
            self.metrics = json.loads((art / "metrics.json").read_text())
            self.importance = json.loads((art / "feature_importance.json").read_text())
            self.horizons = self.meta.get("horizons", [1])
            for h in self.horizons:
                m = CatBoostRegressor()
                m.load_model(str(art / f"model_h{h}.cbm"))
                self.models[h] = m
            self.model = self.models[1]
            self.feat, self.features, _ = build_features(self.df, self.meta["city_columns"], horizons=max(self.horizons))
            if (art / "test_predictions.csv").exists():
                self.preds = pd.read_csv(art / "test_predictions.csv", parse_dates=["date", "target_date"])
        else:
            if (art / "model.cbm").exists():
                log.warning("Found an old single next-day model. Retrain for multi-day forecasts: python -m scripts.train")
            log.warning("No trained model in %s. History endpoints work; forecast and metrics return model_not_trained.", art)
            self.feat, self.features, _ = build_features(self.df)

        # Weekly predictions are optional: the daily API works without them
        self.weekly_preds, self.weekly = None, {}
        if (art / "weekly_test_predictions.csv").exists() and (art / "weekly_metrics.json").exists():
            self.weekly_preds = pd.read_csv(art / "weekly_test_predictions.csv", parse_dates=["week", "target_week"])
            self.weekly = json.loads((art / "weekly_metrics.json").read_text())

        # Station info straight from the CSV when it has the columns; stations.json can add or override fields
        self.stations = {}
        if {"epa_site", "noaa_station_id"} <= set(self.df.columns):
            for c, g in self.df.groupby("city"):
                r = g.iloc[-1]
                st = {"epa_site_id": str(r["epa_site"]), "noaa_id": str(r["noaa_station_id"])}
                if "epa_latitude" in g.columns:
                    st.update(lat=float(r["epa_latitude"]), lon=float(r["epa_longitude"]),
                              epa_lat=float(r["epa_latitude"]), epa_lon=float(r["epa_longitude"]))
                self.stations[slug(c)] = st
        if config.STATIONS_JSON.exists():
            for k, v in json.loads(config.STATIONS_JSON.read_text()).items():
                self.stations.setdefault(k, {}).update(v)
        return self

    # ---------- helpers ----------
    def city(self, loc_id: str) -> str:
        c = self.city_by_slug.get(loc_id.lower())
        if c is None:
            raise AircastError(404, "no_data", f"Unknown location '{loc_id}'.")
        return c

    @property
    def period(self):
        return self.df["date"].min(), self.df["date"].max()

    @property
    def period_days(self) -> int:
        a, b = self.period
        return int((b - a).days) + 1

    def _require_model(self):
        if self.model is None:
            raise AircastError(503, "model_not_trained", "No trained model found. Run: python -m scripts.train")

    def _horizon(self, h: int) -> int:
        self._require_model()
        if h not in self.models:
            raise AircastError(400, "bad_request", f"No model for {h} days ahead. Available: 1 to {max(self.horizons)}.")
        return h

    def _preds(self, h: int) -> pd.DataFrame:
        return self.preds[self.preds["horizon"] == h]

    def feature_importance(self, horizon: int = 1) -> list[dict]:
        return self.importance[str(self._horizon(horizon))]

    # ---------- queries ----------
    def meta_info(self) -> dict:
        a, b = self.period
        return dict(period_start=str(a.date()), period_end=str(b.date()), period_days=self.period_days,
                    primary_location=slug(config.PRIMARY_CITY), location_count=len(self.city_by_slug),
                    model=self.meta.get("model"), trained_at=self.meta.get("trained_at"), split=self.meta.get("split"))

    def per_city_test_scores(self, horizon: int = 1) -> dict[str, dict]:
        if self.preds is None:
            return {}
        return {c: scores(g["actual"], g["predicted"]) for c, g in self._preds(horizon).groupby("city")}

    def locations(self) -> list[dict]:
        test = self.per_city_test_scores()
        usable = {}
        if self.model is not None:
            ok = (self.feat["date_diff"] == 1) & self.feat["pm25_tomorrow"].notna() & self.feat[self.features].notna().all(axis=1)
            usable = self.feat[ok].groupby("city").size().to_dict()
        out = []
        for sl, c in self.city_by_slug.items():
            g = self.df[self.df["city"] == c]
            st = self.stations.get(sl, {})
            out.append(dict(id=sl, name=c, lat=st.get("lat"), lon=st.get("lon"), primary=(c == config.PRIMARY_CITY),
                            matched_days=int(len(g)), usable_obs=int(usable.get(c, 0)), avg_pm25=round(float(g["pm25"].mean()), 2),
                            coverage_pct=round(100 * len(g) / self.period_days, 1),
                            mae=round(test[c]["mae"], 3) if c in test else None,
                            epa_site_id=st.get("epa_site_id"), noaa_id=st.get("noaa_id"),
                            first_date=str(g["date"].min().date()), last_date=str(g["date"].max().date())))
        out.sort(key=lambda d: (not d["primary"], d["name"]))
        return out

    def forecast(self, loc_id: str) -> dict:
        c = self.city(loc_id)
        self._require_model()
        rows = self.feat[self.feat["city"] == c]
        if rows.empty:
            raise AircastError(404, "no_data", f"No data for {c}.")
        last = rows.iloc[-1]
        newest = self.period[1]
        if last["date"] < newest - pd.Timedelta(days=config.STALE_DAYS):
            raise AircastError(422, "forecast_unavailable",
                               f"The latest {c} record is {last['date'].date()}, more than {config.STALE_DAYS} days behind the dataset ({newest.date()}).")
        if last[WEATHER_COLUMNS].isna().any():
            gone = [w for w in WEATHER_COLUMNS if pd.isna(last[w])]
            raise AircastError(422, "missing_weather", f"Weather values missing for {last['date'].date()}: {', '.join(gone)}.")
        if last[self.features].isna().any():
            raise AircastError(422, "forecast_unavailable", f"Inputs missing for {last['date'].date()}, so no forecast can be made.")
        x = last[self.features].to_frame().T.astype(float)
        days = []
        for h in self.horizons:       # every model reads the same day's data and jumps straight to its own day
            v = max(float(self.models[h].predict(x)[0]), 0.0)
            iv = self.metrics["by_horizon"][str(h)]["interval"]
            lo, hi = apply_interval([v], iv)
            aqi, cat = pm25_to_aqi(v)
            days.append(dict(horizon=h, date=str((last["date"] + pd.Timedelta(days=h)).date()), value=round(v, 2),
                             low=round(float(lo[0]), 2), high=round(float(hi[0]), 2), aqi=aqi, category=cat))
        d1 = days[0]
        avg = sum(d["value"] for d in days) / len(days)
        w_aqi, w_cat = pm25_to_aqi(avg)
        tmax, tmin = _f(last["tmax_c"]), _f(last["tmin_c"])
        tavg = _f(last["tavg_c"]) if "tavg_c" in last.index else None
        return dict(location=c, value=d1["value"], aqi=d1["aqi"], category=d1["category"],
                    prediction_date=d1["date"],
                    last_observation=str(last["date"].date()), model=self.meta.get("model", config.MODEL_NAME),
                    trained_at=self.meta.get("trained_at"),
                    interval=dict(low=d1["low"], high=d1["high"], level=self.metrics["by_horizon"]["1"]["interval"]["level"]),
                    days=days,
                    weekly=dict(start=days[0]["date"], end=days[-1]["date"], value=round(avg, 2), aqi=w_aqi, category=w_cat),
                    latest=dict(date=str(last["date"].date()), pm25=float(last["pm25"]),
                                tavg_c=tavg if tavg is not None else (None if tmax is None or tmin is None else round((tmax + tmin) / 2, 2)),
                                tmax_c=tmax, tmin_c=tmin, wind_ms=_f(last["awnd_ms"]), precip_mm=_f(last["prcp_mm"]),
                                avg7_pm25=round(float(last["pm25_avg7"]), 2)))

    def history(self, loc_id: str, start=None, end=None, freq="daily", limit=5000):
        c = self.city(loc_id)
        g = self.df[self.df["city"] == c]
        if start is not None:
            g = g[g["date"] >= pd.Timestamp(start)]
        if end is not None:
            g = g[g["date"] <= pd.Timestamp(end)]
        if g.empty:
            raise AircastError(404, "no_data", f"No records for {c} in that date range.")
        if freq == "monthly":
            m = g.groupby(g["date"].dt.to_period("M"))["pm25"].agg(["mean", "count"])
            return [dict(month=str(p), avg_pm25=round(float(r["mean"]), 3), days=int(r["count"])) for p, r in m.iterrows()]
        g = g.tail(limit)
        return [dict(date=str(r.date.date()), pm25=float(r.pm25), tmax_c=_f(r.tmax_c), tmin_c=_f(r.tmin_c),
                     prcp_mm=_f(r.prcp_mm), awnd_ms=_f(r.awnd_ms)) for r in g.itertuples()]

    def trends(self, loc_id: str) -> dict:
        c = self.city(loc_id)
        g = self.df[self.df["city"] == c]
        if g.empty:
            raise AircastError(404, "no_data", f"No data for {c}.")
        pm = g["pm25"]
        peak = g.loc[pm.idxmax()]
        monthly = g.groupby(g["date"].dt.to_period("M"))["pm25"].agg(["mean", "count"])
        heat = {}
        for p, r in monthly.iterrows():
            heat.setdefault(str(p.year), [None] * 12)[p.month - 1] = round(float(r["mean"]), 2)
        yearly = {str(y): round(float(v), 2) for y, v in g.groupby(g["date"].dt.year)["pm25"].mean().items()}
        cats = {}
        for y, gy in g.groupby(g["date"].dt.year):
            cats[str(y)] = dict(good=int((gy["pm25"] <= 9.0).sum()),
                                moderate=int(((gy["pm25"] > 9.0) & (gy["pm25"] <= 35.4)).sum()),
                                unhealthy=int((gy["pm25"] > 35.4).sum()))
        wk = g.groupby(g["date"].dt.dayofweek)["pm25"].mean()
        f = self.feat[(self.feat["city"] == c) & (self.feat["date_diff"] == 1) & self.feat["pm25_tomorrow"].notna()]
        corr = []
        for col, label in [("pm25", "Today's PM2.5"), ("tavg_c", "Average temperature"), ("awnd_ms", "Wind speed"),
                           ("wsf2_ms", "Fastest 2-minute wind"), ("prcp_mm", "Rainfall"), ("smoke_level", "Wildfire smoke level")]:
            if col in f.columns and f[col].nunique() > 1:
                corr.append(dict(label=label, value=round(float(f[col].corr(f["pm25_tomorrow"])), 3)))
        return dict(location=c, days=int(len(g)), first_date=str(g["date"].min().date()), last_date=str(g["date"].max().date()),
                    avg=round(float(pm.mean()), 2), median=round(float(pm.median()), 2),
                    pct_above_good=round(100 * float((pm > 9.0).mean()), 1), days_above_good=int((pm > 9.0).sum()),
                    peak=dict(value=float(peak["pm25"]), date=str(peak["date"].date())),
                    days_aqi_over_100=int((pm > 35.4).sum()),
                    monthly=[dict(month=str(p), avg=round(float(r["mean"]), 2), days=int(r["count"])) for p, r in monthly.iterrows()],
                    heatmap=heat, yearly=yearly, categories=cats,
                    weekday=[round(float(wk.get(i, float("nan"))), 2) for i in range(7)], correlations=corr)

    def predictions(self, loc_id: str, last: int = 30, horizon: int = 1):
        c = self.city(loc_id)
        h = self._horizon(horizon)
        if self.preds is None:
            raise AircastError(503, "model_not_trained", "No test predictions saved. Re-run training.")
        p = self._preds(h)
        g = p[p["city"] == c].sort_values("target_date").tail(last)
        if g.empty:
            raise AircastError(404, "no_data", f"No test-period predictions for {c}.")
        return [dict(horizon=h, target_date=str(r.target_date.date()), actual=float(r.actual),
                     predicted=round(float(r.predicted), 3), low=round(float(r.low), 3), high=round(float(r.high), 3),
                     persistence=float(r.pm25_today)) for r in g.itertuples()]

    def _require_weekly(self):
        if self.weekly_preds is None:
            raise AircastError(503, "model_not_trained", "No weekly model found. Run: python -m scripts.train_weekly")

    def weekly_predictions(self, loc_id: str, last: int = 26):
        """Weekly test-period predictions: each row is the week starting `week_start`, predicting the next week's median PM2.5."""
        c = self.city(loc_id)
        self._require_weekly()
        g = self.weekly_preds[self.weekly_preds["city"] == c].sort_values("target_week").tail(last)
        if g.empty:
            raise AircastError(404, "no_data", f"No weekly test predictions for {c}.")
        return [dict(week_start=str(r.week.date()), target_week_start=str(r.target_week.date()),
                     target_week_end=str((r.target_week + pd.Timedelta(days=6)).date()),
                     actual=float(r.actual), predicted=round(float(r.predicted), 3),
                     low=round(float(r.low), 3), high=round(float(r.high), 3),
                     persistence=float(r.pm25_this_week)) for r in g.itertuples()]

    def _weekly_per_location(self) -> list[dict]:
        out = []
        for c, sc in self.weekly["metrics"]["by_city"].items():
            g = self.weekly_preds[self.weekly_preds["city"] == c]
            out.append(dict(id=slug(c), name=c, persistence_mae=float(np.abs(g["actual"] - g["pm25_this_week"]).mean()), **sc))
        return sorted(out, key=lambda d: d["mae"])

    def weekly_metrics(self, loc_id: str | None = None) -> dict:
        self._require_weekly()
        w = self.weekly
        out = dict(model=w["meta"]["model"], trained_at=w["meta"]["trained_at"], target=w["meta"]["target"],
                   split=w["meta"]["split"], aggregation=w["meta"]["aggregation"],
                   skew_before_after=w["meta"]["skew_before_after"], interval=w["metrics"]["interval"],
                   overall={"validation": w["metrics"]["validation"], "test": w["metrics"]["test"]},
                   by_season=[dict(season=k, **v) for k, v in w["metrics"]["by_season"].items()],
                   per_location=self._weekly_per_location(),
                   feature_importance=w["feature_importance"], scope="all locations")
        if loc_id:
            c = self.city(loc_id)
            out["scope"] = c
            out["overall"]["test_location"] = w["metrics"]["by_city"].get(c)
        return out

    def data_quality(self, loc_id: str) -> dict:
        c = self.city(loc_id)
        g = self.df[self.df["city"] == c]
        cols = [x for x in ["pm25"] + WEATHER_COLUMNS + ["smoke_level", "fog"] if x in g.columns]
        miss = {k: int(g[k].isna().sum()) for k in cols}
        st = self.stations.get(loc_id.lower(), {})
        return dict(location=c,
                    station={k: st.get(k) for k in ("epa_site_id", "epa_name", "epa_poc", "epa_lat", "epa_lon", "noaa_id",
                                                    "noaa_name", "noaa_lat", "noaa_lon", "distance_km")},
                    days_available=int(len(g)), period_days=self.period_days, matched_days=int(len(g)),
                    coverage_pct=round(100 * len(g) / self.period_days, 1), missing_values=miss,
                    missing_value_count=int(sum(miss.values())),
                    duplicate_records=int(self.load_info.get("duplicates_by_city", {}).get(c, 0)))

    def model_metrics(self, loc_id: str | None = None, horizon: int = 1) -> dict:
        h = self._horizon(horizon)
        hm = self.metrics["by_horizon"][str(h)]
        out = dict(model=self.meta["model"], trained_at=self.meta["trained_at"], split=self.meta["split"], horizon=h,
                   iterations=hm["iterations"], interval=hm["interval"],
                   overall={"validation": hm["validation"], "test": hm["test"]},
                   horizons=[], per_location=[], by_season=[], by_level=[])
        out["scope"] = "all locations"
        if self.preds is None:
            return out
        p_h = self._preds(h)
        for c, s in self.per_city_test_scores(h).items():
            g = p_h[p_h["city"] == c]
            s["persistence_mae"] = float(np.abs(g["actual"] - g["pm25_today"]).mean())
            out["per_location"].append(dict(id=slug(c), name=c, **s))
        out["per_location"].sort(key=lambda d: d["mae"])
        every = self.preds
        if loc_id:
            c = self.city(loc_id)
            every = every[every["city"] == c]
            out["scope"] = c
            if every.empty:
                raise AircastError(404, "no_data", f"No test-period predictions for {c}.")
        # How the error grows with days ahead, for this scope (one location, or all of them)
        for k in self.horizons:
            g = every[every["horizon"] == k]
            if len(g):
                out["horizons"].append(dict(horizon=k, n=int(len(g)), catboost=scores(g["actual"], g["predicted"]),
                                            persistence=scores(g["actual"], g["pm25_today"]),
                                            climatology=scores(g["actual"], g["clim"]),
                                            coverage=float(((g["actual"] >= g["low"]) & (g["actual"] <= g["high"])).mean())))
        p = every[every["horizon"] == h]
        if loc_id:
            if p.empty:
                raise AircastError(404, "no_data", f"No test-period predictions for {c}, {h} days ahead.")
            out["overall"]["test_location"] = {"catboost": scores(p["actual"], p["predicted"]),
                                               "persistence": scores(p["actual"], p["pm25_today"]),
                                               "climatology": scores(p["actual"], p["clim"])}
        p = p.assign(err=(p["predicted"] - p["actual"]).abs(), season=p["target_date"].dt.month.map(SEASONS))
        for s in ["Winter", "Spring", "Summer", "Autumn"]:
            g = p[p["season"] == s]
            if len(g):
                out["by_season"].append(dict(season=s, mae=round(float(g["err"].mean()), 3), n=int(len(g))))
        for name, lo, hi in [("Good (up to 9.0)", -1, 9.0), ("Moderate (9.0 to 15)", 9.0, 15.0), ("High (above 15)", 15.0, 1e9)]:
            g = p[(p["actual"] > lo) & (p["actual"] <= hi)]
            if len(g):
                out["by_level"].append(dict(level=name, share=round(len(g) / len(p), 3), n=int(len(g)),
                                            actual_mean=round(float(g["actual"].mean()), 2),
                                            predicted_mean=round(float(g["predicted"].mean()), 2),
                                            mae=round(float(g["err"].mean()), 3)))
        return out


store = Store()
