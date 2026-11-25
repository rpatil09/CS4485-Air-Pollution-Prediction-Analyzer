# AirCast measured model evaluation

Measured from the bundled EPA/NOAA dataset across all 23 locations. Forecasts continue to use the existing CatBoost models; tuned rows are evaluation candidates.

Dataset SHA-256: `94b6b351c6ee29c8385b61fa5ede515f40fa5f7f0c4272b85722ab9b5ac0bf6a`.

## Method

Training: 2015–2022; validation: 2023; test: 2024–2025. Each model uses identical eligible rows, features and chronological boundaries within a target. Linear scaling is fitted on training rows inside its pipeline. Features use current/past observations only.

Linear regression, Random Forest and XGBoost each retain three validation candidates. CatBoost considers the original three plus 13 additional configurations (16 total per target). The broader search varies depth 4–10, learning rate, L2 regularization, split randomness, feature sampling and compatible Bayesian/Bernoulli/MVS sampling settings. New trials allow up to 2,000 trees with early stopping after 75 non-improving validation rounds.

Validation RMSE selects both configuration and tree count. The winner is refitted on training + validation, with that fixed tree count, then scored on the test period. The previous validation winner remains a candidate. No test score selects a configuration or replaces the current forecaster.

This is a bounded search, not a global optimum guarantee. It reuses previously reported test years and is not a new independent holdout study. CatBoost has a larger search budget than the other methods. Compare models within their forecast target: next week's median is a different target from a daily concentration.

## CatBoost before and after the broader search

Before means the prior three-candidate winner, not necessarily the current forecasting model.

| Target | Before val RMSE | After val RMSE | Before test RMSE | After test RMSE | Current forecast test RMSE |
|---|---:|---:|---:|---:|---:|
| Day 1 | 3.78822 | 3.78794 | 5.49240 | 5.51285 | 5.49240 |
| Day 2 | 4.40053 | 4.40053 | 6.12388 | 6.12388 | 6.13490 |
| Day 3 | 4.58887 | 4.57977 | 6.33983 | 6.34132 | 6.35699 |
| Day 4 | 4.68621 | 4.67665 | 6.71324 | 6.73350 | 6.71324 |
| Day 5 | 4.77803 | 4.77803 | 6.52319 | 6.52319 | 6.52319 |
| Day 6 | 4.83514 | 4.83489 | 6.55949 | 6.58841 | 6.60141 |
| Day 7 | 4.89730 | 4.87433 | 6.85421 | 6.86615 | 6.88456 |
| Weekly median | 3.57412 | 3.44731 | 4.63080 | 4.64965 | 4.70502 |

Lower MAE/RMSE is better; higher R² is better. Error units are µg/m³. A lower validation error does not guarantee a lower test error.

## Environment

| Dependency | Version |
|---|---|
| Python | 3.14.0 |
| numpy | 2.5.5 |
| pandas | 3.1.1 |
| scikit-learn | 1.9.1 |
| xgboost | 3.4.1 |
| catboost | 1.2.10 |

Tree model seed: 42; at most four threads per estimator. All trials and effective best tree counts are retained in the comparison JSONs.

## Daily PM2.5 · 1 day(s) ahead

Training rows: 31,823; validation rows: 7,494; test rows: 14,967; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 3.87082 | 2.92704 | 5.60299 | 0.39518 |
| Random Forest | 3 | 3.81832 | 2.88903 | 5.52011 | 0.41294 |
| XGBoost | 3 | 3.81629 | 2.86693 | 5.49860 | 0.41751 |
| CatBoost · tuned | 16 | 3.78794 | 2.84385 | 5.51285 | 0.41448 |
| CatBoost · current | saved model | 3.78822 | 2.84189 | 5.49240 | 0.41882 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=4, learning_rate=0.05, min_child_weight=5, reg_lambda=10.0`.
- **CatBoost · tuned**: `iterations=605, depth=9, learning_rate=0.03, l2_leaf_reg=30.0, random_strength=1.0, bootstrap_type=Bernoulli, subsample=0.8, rsm=0.8`.

All validation trials and per-city scores: `backend/artifacts/comparison_h1.json`.

## Daily PM2.5 · 2 day(s) ahead

Training rows: 31,490; validation rows: 7,413; test rows: 14,796; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 4.47508 | 3.49867 | 6.04953 | 0.25155 |
| Random Forest | 3 | 4.45875 | 3.54392 | 6.11559 | 0.23511 |
| XGBoost | 3 | 4.48772 | 3.54917 | 6.17051 | 0.22131 |
| CatBoost · tuned | 16 | 4.40053 | 3.48804 | 6.12388 | 0.23304 |
| CatBoost · current | saved model | 4.43703 | 3.49009 | 6.13490 | 0.23028 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=4, learning_rate=0.05, min_child_weight=5, reg_lambda=10.0`.
- **CatBoost · tuned**: `iterations=600, depth=6, learning_rate=0.03, l2_leaf_reg=10.0`.

All validation trials and per-city scores: `backend/artifacts/comparison_h2.json`.

## Daily PM2.5 · 3 day(s) ahead

Training rows: 33,297; validation rows: 7,348; test rows: 14,718; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 4.64823 | 3.61140 | 6.20429 | 0.21547 |
| Random Forest | 3 | 4.64269 | 3.72973 | 6.37313 | 0.17219 |
| XGBoost | 3 | 4.63368 | 3.68680 | 6.35090 | 0.17796 |
| CatBoost · tuned | 16 | 4.57977 | 3.67257 | 6.34132 | 0.18043 |
| CatBoost · current | saved model | 4.60431 | 3.68467 | 6.35699 | 0.17638 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=647, depth=6, learning_rate=0.02, l2_leaf_reg=3.0, random_strength=0.0, bootstrap_type=Bernoulli, subsample=0.8, rsm=0.8`.

All validation trials and per-city scores: `backend/artifacts/comparison_h3.json`.

## Daily PM2.5 · 4 day(s) ahead

Training rows: 31,116; validation rows: 7,290; test rows: 14,575; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 4.75107 | 3.65351 | 6.54766 | 0.18475 |
| Random Forest | 3 | 4.78014 | 3.81208 | 6.75486 | 0.13234 |
| XGBoost | 3 | 4.77302 | 3.73884 | 6.72365 | 0.14034 |
| CatBoost · tuned | 16 | 4.67665 | 3.73596 | 6.73350 | 0.13782 |
| CatBoost · current | saved model | 4.68621 | 3.73239 | 6.71324 | 0.14300 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=296, depth=6, learning_rate=0.05, l2_leaf_reg=10.0, random_strength=0.5, bootstrap_type=Bernoulli, subsample=0.8, rsm=0.8`.

All validation trials and per-city scores: `backend/artifacts/comparison_h4.json`.

## Daily PM2.5 · 5 day(s) ahead

Training rows: 31,018; validation rows: 7,249; test rows: 14,492; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 4.82759 | 3.64717 | 6.33005 | 0.18748 |
| Random Forest | 3 | 4.82921 | 3.78659 | 6.54969 | 0.13012 |
| XGBoost | 3 | 4.84495 | 3.74902 | 6.56668 | 0.12560 |
| CatBoost · tuned | 16 | 4.77803 | 3.72924 | 6.52319 | 0.13715 |
| CatBoost · current | saved model | 4.77803 | 3.72924 | 6.52319 | 0.13715 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=263, depth=8, learning_rate=0.03`.

All validation trials and per-city scores: `backend/artifacts/comparison_h5.json`.

## Daily PM2.5 · 6 day(s) ahead

Training rows: 34,059; validation rows: 7,202; test rows: 14,470; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 4.87972 | 3.66909 | 6.35169 | 0.18786 |
| Random Forest | 3 | 4.89408 | 3.80092 | 6.61795 | 0.11834 |
| XGBoost | 3 | 4.88354 | 3.73776 | 6.56155 | 0.13330 |
| CatBoost · tuned | 16 | 4.83489 | 3.74877 | 6.58841 | 0.12620 |
| CatBoost · current | saved model | 4.84361 | 3.76066 | 6.60141 | 0.12275 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=156, depth=5, learning_rate=0.05, l2_leaf_reg=30.0, random_strength=0.5, bootstrap_type=Bayesian, bagging_temperature=0.25`.

All validation trials and per-city scores: `backend/artifacts/comparison_h6.json`.

## Daily PM2.5 · 7 day(s) ahead

Training rows: 30,895; validation rows: 7,163; test rows: 14,370; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 4.92449 | 3.68357 | 6.58274 | 0.18121 |
| Random Forest | 3 | 4.94699 | 3.83302 | 6.91829 | 0.09561 |
| XGBoost | 3 | 4.93393 | 3.78651 | 6.85185 | 0.11290 |
| CatBoost · tuned | 16 | 4.87433 | 3.79423 | 6.86615 | 0.10919 |
| CatBoost · current | saved model | 4.90560 | 3.79566 | 6.88456 | 0.10441 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=221, depth=6, learning_rate=0.05, l2_leaf_reg=10.0, random_strength=0.5, bootstrap_type=Bernoulli, subsample=0.8, rsm=0.8`.

All validation trials and per-city scores: `backend/artifacts/comparison_h7.json`.

## Next week's median PM2.5

Training rows: 4,605; validation rows: 1,056; test rows: 2,136; inputs: 38.

| Model | Candidates | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|---:|
| Linear regression (baseline) | 3 | 3.46882 | 2.38354 | 4.26660 | 0.36193 |
| Random Forest | 3 | 3.57180 | 2.51218 | 4.65152 | 0.24161 |
| XGBoost | 3 | 3.54869 | 2.57683 | 4.66697 | 0.23656 |
| CatBoost · tuned | 16 | 3.44731 | 2.51054 | 4.64965 | 0.24222 |
| CatBoost · current | saved model | 3.57573 | 2.54458 | 4.70502 | 0.22406 |

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=300, min_samples_leaf=3, max_features=0.5`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=71, depth=6, learning_rate=0.08, l2_leaf_reg=30.0, random_strength=2.0, bootstrap_type=Bayesian, bagging_temperature=1.0`.

All validation trials and per-city scores: `backend/artifacts/comparison_weekly.json`.

## Reproduce

From `backend`:

```bash
python -m scripts.tune_catboost
python -m scripts.report_comparison
```

Searches resume checkpointed trials and skip completed targets. Forecast weights, intervals, saved forecasting metrics and prediction lines are preserved. Expanded searches and their reused test period should be reported alongside the original results.
