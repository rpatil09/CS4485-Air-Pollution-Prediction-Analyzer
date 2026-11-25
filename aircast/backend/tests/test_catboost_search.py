"""The broader search keeps bootstrap parameters valid and selects on validation."""
import math
from app.catboost_search import candidates, MAX_ITERATIONS, PATIENCE
from app.comparison import select_trial


def test_search_budget_and_bootstrap_compatibility():
    configs = candidates()
    assert len(configs) == 13 and PATIENCE == 75
    assert len({str(sorted(c.items())) for c in configs}) == len(configs)
    for c in configs:
        assert c["iterations"] == MAX_ITERATIONS
        assert all(math.isfinite(v) for v in c.values() if isinstance(v, (int, float)))
        if c["bootstrap_type"] == "Bayesian":
            assert "bagging_temperature" in c and "subsample" not in c
        elif c["bootstrap_type"] == "Bernoulli":
            assert 0 < c["subsample"] <= 1 and "bagging_temperature" not in c
        else:
            assert c["bootstrap_type"] == "MVS" and "bagging_temperature" not in c


def test_prior_winner_is_retained_when_new_trials_are_worse():
    original = {"parameters": {"depth": 8}, "validation": {"rmse": 3.0}, "test": {"rmse": 6.0}}
    new = {"parameters": {"depth": 4}, "validation": {"rmse": 4.0}, "test": {"rmse": 1.0}}
    assert select_trial([original, new]) is original
