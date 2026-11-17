"""Response shapes. They mirror the frontend data layer (aircast-data.js), in camelCase."""
from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class Api(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class ErrorBody(Api):
    code: str       # no_data | missing_weather | model_not_trained | forecast_unavailable | api_failure | bad_request
    message: str


class ErrorResponse(Api):
    error: ErrorBody


class Location(Api):
    id: str
    name: str
    lat: Optional[float] = None
    lon: Optional[float] = None
    primary: bool
    source: str = "api"
    matched_days: int
    usable_obs: int
    avg_pm25: float
    coverage_pct: float
    mae: Optional[float] = None          # test-period MAE; null until the model has been scored
    epa_site_id: Optional[str] = None
    noaa_id: Optional[str] = None
    first_date: str
    last_date: str


class Meta(Api):
    period_start: str
    period_end: str
    period_days: int
    primary_location: str
    location_count: int
    model: Optional[str] = None
    trained_at: Optional[str] = None
    split: Optional[dict] = None


class Station(Api):
    epa_site_id: Optional[str] = None
    epa_name: Optional[str] = None
    epa_poc: Optional[int] = None
    epa_lat: Optional[float] = None
    epa_lon: Optional[float] = None
    noaa_id: Optional[str] = None
    noaa_name: Optional[str] = None
    noaa_lat: Optional[float] = None
    noaa_lon: Optional[float] = None
    distance_km: Optional[float] = None


class LatestObservation(Api):
    date: str
    pm25: float
    tavg_c: Optional[float] = None
    tmax_c: Optional[float] = None
    tmin_c: Optional[float] = None
    wind_ms: Optional[float] = None
    precip_mm: Optional[float] = None
    avg7_pm25: Optional[float] = None
    source: str = "EPA AQS (PM2.5), NOAA (weather). Historical record, not a live reading."


class ForecastDay(Api):
    horizon: int                         # days after the last observation
    date: str
    value: float
    low: float                           # forecast range: 80% of validation-year misses fell inside it
    high: float
    aqi: int
    category: str


class WeeklyOutlook(Api):
    start: str
    end: str
    value: float                         # average of the daily forecasts
    aqi: int
    category: str


class Forecast(Api):
    location: str
    value: float                         # day 1 (tomorrow), kept at the top level for simple clients
    aqi: int
    category: str
    prediction_date: str
    last_observation: str
    model: str
    trained_at: Optional[str] = None
    interval: Optional[dict] = None      # day-1 range: {low, high, level}
    days: list[ForecastDay] = []
    weekly: Optional[WeeklyOutlook] = None
    latest: LatestObservation


class HistoryPoint(Api):
    date: str
    pm25: float
    tmax_c: Optional[float] = None
    tmin_c: Optional[float] = None
    prcp_mm: Optional[float] = None
    awnd_ms: Optional[float] = None


class MonthlyPoint(Api):
    month: str
    avg_pm25: float
    days: int


class PredictionPoint(Api):
    horizon: int = 1
    target_date: str
    actual: float
    predicted: float
    low: Optional[float] = None
    high: Optional[float] = None
    persistence: float


class WeeklyPredictionPoint(Api):
    week_start: str                      # Monday of the week the model read
    target_week_start: str               # the week being predicted (Monday)
    target_week_end: str                 # and its Sunday
    actual: float                        # that week's actual median PM2.5
    predicted: float
    low: float
    high: float
    persistence: float                   # same-as-this-week baseline


class DataQuality(Api):
    location: str
    station: Station
    days_available: int
    period_days: int
    matched_days: int
    coverage_pct: float
    missing_values: dict[str, int]
    missing_value_count: int
    duplicate_records: int


class FeatureImportance(Api):
    feature: str
    label: str
    importance: float
