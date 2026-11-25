# AirCast measured model evaluation

**Initial three-candidate comparison.** The broader 16-candidate CatBoost search has completed; see [its measured RMSE summary and sync status](CATBOOST_TUNING_RESULTS.md). The full new JSONs could not be retrieved after the local workspace disconnected, so the detailed metrics below remain the initial results.

All results below were measured from the bundled EPA/NOAA dataset, not estimated. Forecasting continues to use the existing CatBoost artifacts. Tuned estimators are evaluation candidates.

Dataset: `backend/data/combined_epa_noaa_2015_2025_clean.csv`. SHA-256: `94b6b351c6ee29c8385b61fa5ede515f40fa5f7f0c4272b85722ab9b5ac0bf6a`. Git blob: `a4289c820036efa0f6cfc006607b44c7a02aac20`. All 23 locations.

Training: 2015–2022. Parameter selection: lowest 2023 validation RMSE among three explicit candidates for each model. Selected estimators are refitted on training + validation, then evaluated on 2024–2025 test rows. The same eligible rows and feature columns are used for every model within each target. Features never include the future target. Linear scaling is fitted on the training rows inside a pipeline.

Each daily horizon is a separate target. Weekly results predict next calendar week’s median PM2.5, not a seven-day daily-forecast average. Do not compare raw errors between different targets as though they measure the same task. This bounded validation search does not establish globally optimal parameters. Test metrics are reported, not used to select parameters or promote a forecasting model.

## Environment

| Dependency | Version |
|---|---|
| Python | 3.14.0 |
| pandas | 3.1.1 |
| NumPy | 2.5.5 |
| scikit-learn | 1.9.1 |
| XGBoost | 3.4.1 |
| CatBoost | 1.2.10 |

Random seeds: 42 for tree models. Tree training uses at most four threads per estimator. OLS/Ridge are deterministic.

## Daily PM2.5 · 1 day(s) ahead

Train rows: 31,823; validation rows: 7,494; test rows: 14,967; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 3.8708 | 2.9270 | 5.6030 | 0.3952 |
| Random Forest | 3.8183 | 2.8890 | 5.5201 | 0.4129 |
| XGBoost | 3.8163 | 2.8669 | 5.4986 | 0.4175 |
| CatBoost · tuned | 3.7882 | 2.8419 | 5.4924 | 0.4188 |
| CatBoost · current | 3.7882 | 2.8419 | 5.4924 | 0.4188 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=4, learning_rate=0.05, min_child_weight=5, reg_lambda=10.0`.
- **CatBoost · tuned**: `iterations=418, depth=8, learning_rate=0.03`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_h1.json`.

## Daily PM2.5 · 2 day(s) ahead

Train rows: 31,490; validation rows: 7,413; test rows: 14,796; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 4.4751 | 3.4987 | 6.0495 | 0.2516 |
| Random Forest | 4.4588 | 3.5439 | 6.1156 | 0.2351 |
| XGBoost | 4.4877 | 3.5492 | 6.1705 | 0.2213 |
| CatBoost · tuned | 4.4005 | 3.4880 | 6.1239 | 0.2330 |
| CatBoost · current | 4.4370 | 3.4901 | 6.1349 | 0.2303 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=4, learning_rate=0.05, min_child_weight=5, reg_lambda=10.0`.
- **CatBoost · tuned**: `iterations=600, depth=6, learning_rate=0.03, l2_leaf_reg=10.0`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_h2.json`.

## Daily PM2.5 · 3 day(s) ahead

Train rows: 33,297; validation rows: 7,348; test rows: 14,718; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 4.6482 | 3.6114 | 6.2043 | 0.2155 |
| Random Forest | 4.6427 | 3.7297 | 6.3731 | 0.1722 |
| XGBoost | 4.6337 | 3.6868 | 6.3509 | 0.1780 |
| CatBoost · tuned | 4.5889 | 3.6764 | 6.3398 | 0.1808 |
| CatBoost · current | 4.6043 | 3.6847 | 6.3570 | 0.1764 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=600, depth=6, learning_rate=0.03, l2_leaf_reg=10.0`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_h3.json`.

## Daily PM2.5 · 4 day(s) ahead

Train rows: 31,116; validation rows: 7,290; test rows: 14,575; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 4.7511 | 3.6535 | 6.5477 | 0.1848 |
| Random Forest | 4.7801 | 3.8121 | 6.7549 | 0.1323 |
| XGBoost | 4.7730 | 3.7388 | 6.7237 | 0.1403 |
| CatBoost · tuned | 4.6862 | 3.7324 | 6.7132 | 0.1430 |
| CatBoost · current | 4.6862 | 3.7324 | 6.7132 | 0.1430 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=341, depth=8, learning_rate=0.03`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_h4.json`.

## Daily PM2.5 · 5 day(s) ahead

Train rows: 31,018; validation rows: 7,249; test rows: 14,492; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 4.8276 | 3.6472 | 6.3301 | 0.1875 |
| Random Forest | 4.8292 | 3.7866 | 6.5497 | 0.1301 |
| XGBoost | 4.8449 | 3.7490 | 6.5667 | 0.1256 |
| CatBoost · tuned | 4.7780 | 3.7292 | 6.5232 | 0.1371 |
| CatBoost · current | 4.7780 | 3.7292 | 6.5232 | 0.1371 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=263, depth=8, learning_rate=0.03`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_h5.json`.

## Daily PM2.5 · 6 day(s) ahead

Train rows: 34,059; validation rows: 7,202; test rows: 14,470; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 4.8797 | 3.6691 | 6.3517 | 0.1879 |
| Random Forest | 4.8941 | 3.8009 | 6.6180 | 0.1183 |
| XGBoost | 4.8835 | 3.7378 | 6.5616 | 0.1333 |
| CatBoost · tuned | 4.8351 | 3.7353 | 6.5595 | 0.1338 |
| CatBoost · current | 4.8436 | 3.7607 | 6.6014 | 0.1227 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=500, depth=5, learning_rate=0.03, l2_leaf_reg=5.0`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_h6.json`.

## Daily PM2.5 · 7 day(s) ahead

Train rows: 30,895; validation rows: 7,163; test rows: 14,370; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 4.9245 | 3.6836 | 6.5827 | 0.1812 |
| Random Forest | 4.9470 | 3.8330 | 6.9183 | 0.0956 |
| XGBoost | 4.9339 | 3.7865 | 6.8518 | 0.1129 |
| CatBoost · tuned | 4.8973 | 3.7860 | 6.8542 | 0.1123 |
| CatBoost · current | 4.9056 | 3.7957 | 6.8846 | 0.1044 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=200, min_samples_leaf=5, max_features=0.33`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=500, depth=5, learning_rate=0.03, l2_leaf_reg=5.0`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_h7.json`.

## Next week's median PM2.5

Train rows: 4,605; validation rows: 1,056; test rows: 2,136; inputs: 38.

| Model | Validation RMSE | Test MAE | Test RMSE | Test R² |
|---|---:|---:|---:|---:|
| Linear regression (baseline) | 3.4688 | 2.3835 | 4.2666 | 0.3619 |
| Random Forest | 3.5718 | 2.5122 | 4.6515 | 0.2416 |
| XGBoost | 3.5487 | 2.5768 | 4.6670 | 0.2366 |
| CatBoost · tuned | 3.5741 | 2.5180 | 4.6308 | 0.2483 |
| CatBoost · current | 3.5757 | 2.5446 | 4.7050 | 0.2241 |

MAE and RMSE are in µg/m³. Lower error is better; higher R² is better.

Selected configurations:

- **Linear regression (baseline)**: `method=Ridge, alpha=100.0`.
- **Random Forest**: `n_estimators=300, min_samples_leaf=3, max_features=0.5`.
- **XGBoost**: `n_estimators=500, max_depth=3, learning_rate=0.03, reg_lambda=5.0`.
- **CatBoost · tuned**: `iterations=500, depth=5, learning_rate=0.03, l2_leaf_reg=5.0`.

All three trial configurations and their validation scores, plus per-city test scores, are in `backend/artifacts/comparison_weekly.json`.

## Interpretation

For next-day PM2.5, the existing CatBoost settings win the CatBoost validation search, so the tuned next-day CatBoost and current forecasting model have identical scores. CatBoost has the lowest next-day test error among the four selected estimators. Linear regression has lower test RMSE than the selected tree models for horizons 2–7 and the weekly median in this run. This is an observed comparison, not a reason to retune against test data.

## Validation

Backend suite: 19 tests passed, plus the additional comparison-target API test passed in the targeted three-test run (20 unique tests). TypeScript checking, frontend bundling, compact-table rendering, saved-CatBoost fallback and all six target/view combinations passed. All eight real-data comparison API responses were checked for matching row counts, selected validation winners, finite JSON and complete metrics.
