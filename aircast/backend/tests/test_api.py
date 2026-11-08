"""End-to-end test on SYNTHETIC data: train, load, and hit every endpoint."""
import subprocess
import sys
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("aircast")
    csv, art = tmp / "demo.csv", tmp / "artifacts"
    subprocess.run([sys.executable, "-m", "scripts.make_demo_data", "/mnt/user-data/outputs/merged_multiyear.csv", str(csv)],
                   cwd=ROOT, check=True, capture_output=True)
    # make the last Odessa day have missing weather, to exercise the error state
    df = pd.read_csv(csv, parse_dates=["date"])
    i = df[df["city"] == "Odessa"].index[-1]
    df.loc[i, "tmax_c"] = None
    df.to_csv(csv, index=False)

    from app import config
    from app.store import store
    from app.training import train
    config.CATBOOST_PARAMS["iterations"] = 60          # fast for tests
    train(csv, art, log=lambda *_: None)
    store.load(csv, art)
    from app.main import app
    return TestClient(app)


def test_health_meta(client):
    assert client.get("/api/health").json()["modelLoaded"] is True
    m = client.get("/api/meta").json()
    assert m["locationCount"] == 6 and m["primaryLocation"] == "dallas" and m["model"] == "CatBoost"


def test_locations(client):
    locs = client.get("/api/locations").json()
    assert locs[0]["id"] == "dallas" and locs[0]["primary"] is True
    assert all(l["mae"] is not None for l in locs) and all(0 < l["coveragePct"] <= 100 for l in locs)


def test_forecast(client):
    r = client.get("/api/locations/dallas/forecast")
    assert r.status_code == 200
    f = r.json()
    assert f["value"] >= 0 and f["interval"] is None and f["model"] == "CatBoost"
    assert f["predictionDate"] > f["lastObservation"]
    assert 0 <= f["aqi"] <= 500 and f["latest"]["pm25"] > 0


def test_forecast_states(client):
    assert client.get("/api/locations/atlantis/forecast").json()["error"]["code"] == "no_data"
    assert client.get("/api/locations/odessa/forecast").json()["error"]["code"] == "missing_weather"


def test_history(client):
    d = client.get("/api/locations/dallas/history?start=2024-12-01&end=2024-12-31").json()
    assert len(d) > 20 and {"date", "pm25"} <= set(d[0])
    mo = client.get("/api/locations/dallas/history?freq=monthly").json()
    assert len(mo) >= 60 and {"month", "avgPm25", "days"} <= set(mo[0])
    assert client.get("/api/locations/dallas/history?start=2031-01-01").status_code == 404


def test_model_endpoints(client):
    m = client.get("/api/model/metrics").json()
    assert {"catboost", "persistence", "blend"} <= set(m["overall"]["test"])
    assert len(m["perLocation"]) == 6 and len(m["bySeason"]) == 4
    md = client.get("/api/model/metrics?location=dallas").json()
    assert md["scope"] == "Dallas" and "testLocation" in md["overall"]
    imp = client.get("/api/model/feature-importance").json()
    assert imp and not any(i["feature"].startswith("city_") for i in imp)
    p = client.get("/api/locations/dallas/predictions?last=30").json()
    assert len(p) == 30 and {"targetDate", "actual", "predicted", "persistence"} <= set(p[0])


def test_data_quality(client):
    q = client.get("/api/locations/dallas/data-quality").json()
    assert q["matchedDays"] == q["daysAvailable"] and q["duplicateRecords"] == 0


def test_aqi():
    from app.aqi import pm25_to_aqi
    assert pm25_to_aqi(9.0) == (50, "Good") and pm25_to_aqi(4.95)[0] == 27
    assert pm25_to_aqi(35.4) == (100, "Moderate") and pm25_to_aqi(35.5)[1].startswith("Unhealthy for")
