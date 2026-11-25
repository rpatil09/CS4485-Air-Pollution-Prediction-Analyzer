"""Guard parameter selection and partial/cached comparison results."""
import json
from unittest.mock import patch
from app import comparison, config


def test_selection_uses_validation_not_test():
    trials = [{"validation": {"rmse": 2.0}, "test": {"rmse": 1.0}},
              {"validation": {"rmse": 1.0}, "test": {"rmse": 9.0}}]
    assert comparison.select_trial(trials) is trials[1]


def test_partial_scores_survive_reader_and_json_is_finite(tmp_path):
    result = {"version": comparison.VERSION, "data_hash": "test", "available": False,
              "horizon": 1, "aggregation": "daily", "train_end": config.TRAIN_END, "val_end": config.VAL_END,
              "models": [{"id": "linear", "test": {"rmse": 3.0}}]}
    with patch.object(config, "ARTIFACT_DIR", tmp_path):
        comparison.write_result(result)
        assert comparison.read_comparison(1, "test") == result
        assert not comparison.read_comparison(1, "other-data")["available"]
        assert comparison.read_comparison(1, "test", "weekly")["current_catboost"] is None
        assert not list(tmp_path.glob('*.tmp'))
        assert json.loads((tmp_path / 'comparison_h1.json').read_text()) == result


def test_comparison_api_supports_both_targets_and_rejects_bad_filters(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    from app.store import store
    import app.main as main
    monkeypatch.setattr(config, "ARTIFACT_DIR", tmp_path)
    monkeypatch.setattr(store, "load", lambda: None)
    monkeypatch.setattr(main, "fingerprint", lambda: "dataset")
    with TestClient(app) as client:
        for aggregation in ("daily", "weekly"):
            response = client.get(f"/api/model/comparison?aggregation={aggregation}")
            assert response.status_code == 200
            body = response.json()
            assert body["aggregation"] == aggregation
            assert not body["available"] and len(body["models"]) == 4
            assert all(row["test"] is None for row in body["models"])
        assert client.get("/api/model/comparison?aggregation=monthly").status_code == 422
        assert client.get("/api/model/comparison?horizon=0").status_code == 422
