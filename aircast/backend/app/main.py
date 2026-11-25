"""AirCast API.  Run from the backend folder:  uvicorn app.main:app --reload   (docs at /docs)"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import date
from typing import Literal, Optional

from fastapi import FastAPI, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic.alias_generators import to_camel

from . import config, schemas as S
from .store import AircastError, store
from .comparison import fingerprint, read_comparison

from pathlib import Path
from fastapi.staticfiles import StaticFiles

log = logging.getLogger("aircast")
ERRORS = {400: {"model": S.ErrorResponse}, 404: {"model": S.ErrorResponse}, 422: {"model": S.ErrorResponse},
          503: {"model": S.ErrorResponse}}


@asynccontextmanager
async def lifespan(app: FastAPI):
    store.load()
    app.state.comparison_data_hash = fingerprint()
    yield


app = FastAPI(title="AirCast API", version="1.0.0", lifespan=lifespan,
              description="Next-day PM2.5 forecasts for Texas locations (EPA + NOAA data, CatBoost model). "
                          "Academic and research use. Not an official health advisory.")
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["GET"], allow_headers=["*"])


def _camel(x):
    if isinstance(x, dict):
        return {to_camel(k): _camel(v) for k, v in x.items()}
    if isinstance(x, list):
        return [_camel(v) for v in x]
    return x


def _err(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


@app.exception_handler(AircastError)
async def aircast_error(_: Request, e: AircastError):
    return _err(e.status, e.code, e.message)


@app.exception_handler(Exception)
async def unexpected(_: Request, e: Exception):
    log.exception("Unhandled error")
    return _err(500, "api_failure", "The service hit an unexpected error. Try again.")


@app.get("/api/health", tags=["system"])
def health():
    return {"status": "ok", "dataLoaded": store.df is not None, "modelLoaded": store.model is not None}


@app.get("/api/meta", response_model=S.Meta, tags=["system"])
def meta():
    return store.meta_info()


@app.get("/api/locations", response_model=list[S.Location], tags=["locations"])
def locations():
    """All locations with coverage and (when scored) test MAE. Primary case study first."""
    return store.locations()


@app.get("/api/locations/{loc_id}/forecast", response_model=S.Forecast, responses=ERRORS, tags=["forecast"])
def forecast(loc_id: str):
    """Next-day average PM2.5 from the latest available observation. This is the validated output."""
    return store.forecast(loc_id)


@app.get("/api/locations/{loc_id}/history", responses=ERRORS, tags=["history"],
         response_model=list[S.HistoryPoint] | list[S.MonthlyPoint])
def history(loc_id: str, start: Optional[date] = None, end: Optional[date] = None,
            freq: Literal["daily", "monthly"] = "daily", limit: int = Query(5000, ge=1, le=20000)):
    return store.history(loc_id, start, end, freq, limit)


@app.get("/api/locations/{loc_id}/trends", responses=ERRORS, tags=["history"])
def trends(loc_id: str):
    """Summary statistics for the Historical Trends charts."""
    return _camel(store.trends(loc_id))


HORIZON = Query(1, ge=1, le=14, description="Days ahead: 1 = tomorrow, 7 = a week out")


@app.get("/api/locations/{loc_id}/predictions", response_model=list[S.PredictionPoint], responses=ERRORS, tags=["model"])
def predictions(loc_id: str, last: int = Query(30, ge=1, le=1000), horizon: int = HORIZON):
    """Actual vs predicted on the held-out test period, for the actual-vs-predicted charts."""
    return store.predictions(loc_id, last, horizon)


@app.get("/api/locations/{loc_id}/weekly-predictions", response_model=list[S.WeeklyPredictionPoint], responses=ERRORS,
         tags=["model"])
def weekly_predictions(loc_id: str, last: int = Query(26, ge=1, le=300)):
    """Weekly test-period predictions: next week's median PM2.5, from outlier-resistant weekly aggregates."""
    return store.weekly_predictions(loc_id, last)


@app.get("/api/model/weekly-metrics", responses=ERRORS, tags=["model"])
def weekly_metrics(location: Optional[str] = None):
    """Weekly model scores (validation, test, by season and location), the aggregation used and skew before/after."""
    return _camel(store.weekly_metrics(location))


@app.get("/api/locations/{loc_id}/data-quality", response_model=S.DataQuality, responses=ERRORS, tags=["data"])
def data_quality(loc_id: str):
    return store.data_quality(loc_id)


@app.get("/api/model/metrics", responses=ERRORS, tags=["model"])
def model_metrics(location: Optional[str] = None, horizon: int = HORIZON):
    """Scores for one horizon (validation, test, per location, by season, by PM2.5 level), plus error by days ahead."""
    return _camel(store.model_metrics(location, horizon))


@app.get("/api/model/feature-importance", response_model=list[S.FeatureImportance], responses=ERRORS, tags=["model"])
def feature_importance(horizon: int = HORIZON):
    """Overall model feature importance (city columns hidden). Describes what the model used, not what causes pollution."""
    return store.feature_importance(horizon)


@app.get("/api/model/comparison", responses=ERRORS, tags=["model"])
def model_comparison(request: Request, horizon: int = Query(1, ge=1, le=config.HORIZONS),
                     aggregation: Literal["daily", "weekly"] = "daily"):
    """Four trained regressors, evaluated on identical test rows across all locations."""
    return _camel(read_comparison(horizon, request.app.state.comparison_data_hash, aggregation))


# The built frontend (frontend/ -> static/) is served from the same process, so one command runs everything.
_STATIC = Path(__file__).resolve().parent.parent / "static"
if _STATIC.exists():
    app.mount("/", StaticFiles(directory=_STATIC, html=True), name="frontend")

