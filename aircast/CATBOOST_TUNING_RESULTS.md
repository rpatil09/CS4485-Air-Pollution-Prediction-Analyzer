# Broader CatBoost tuning: measured results

The broader search completed 13 additional configurations for each of seven daily targets and one weekly target: 104 additional fits. Including the original three candidates, each target considered 16 CatBoost configurations. Parameters and effective tree counts were selected exclusively by 2023 validation RMSE, before refitting on training + validation and measuring 2024–2025 test error.

The search varied depth 4–10, learning rate, L2 regularization, split randomness, feature sampling, and compatible Bayesian/Bernoulli/MVS sampling settings. New trials allowed up to 2,000 trees with early stopping after 75 non-improving validation rounds. All four model comparisons use the same dataset and eligible rows within each target. Random seed: 42.

## Before and after

Before means the prior three-candidate CatBoost winner. These values are measured run-log summaries, rounded to five decimal places. Error units are µg/m³; lower is better.

| Target | Before val RMSE | After val RMSE | Before test RMSE | After test RMSE |
|---|---:|---:|---:|---:|
| Day 1 | 3.78822 | 3.78794 | 5.49240 | 5.51285 |
| Day 2 | 4.40053 | 4.40053 | 6.12388 | 6.12388 |
| Day 3 | 4.58887 | 4.57977 | 6.33983 | 6.34132 |
| Day 4 | 4.68621 | 4.67665 | 6.71324 | 6.73350 |
| Day 5 | 4.77803 | 4.77803 | 6.52319 | 6.52319 |
| Day 6 | 4.83514 | 4.83489 | 6.55949 | 6.58841 |
| Day 7 | 4.89730 | 4.87433 | 6.85421 | 6.86615 |
| Weekly median | 3.57412 | 3.44731 | 4.63080 | 4.64965 |

The broader search improved validation RMSE in six targets and tied the previous winner in two. None of the eight selected models improved test RMSE over its prior three-candidate winner. The current next-day forecasting model remains the best next-day model among the measured comparisons: test RMSE 5.49240 versus 5.51285 for the broader-search validation winner. The current forecasting model's validation RMSE is 3.78822.

For weekly predictions, the broader-search winner has lower test error than the current forecasting model (4.64965 vs 4.70502), but slightly higher test error than the prior three-candidate winner (4.63080). Linear regression remains stronger on the weekly test target (4.267, rounded).

This is evidence that a more extensive parameter search does not guarantee better test accuracy. It is not a global optimality result. This expanded experiment reuses the previously reported test years, so it is not a new independent holdout study. Test scores did not select configurations or promote a forecasting model. The other methods retained their three-candidate budgets.

## Selected configurations visible in the completed run

- Next-day expanded winner: depth 9, learning rate 0.03, L2 regularization 30, random strength 1, Bernoulli bootstrap, subsample 0.8, feature sampling (rsm) 0.8; 605 trees selected by validation.
- Weekly expanded winner: depth 6, learning rate 0.08, L2 regularization 30, random strength 2, Bayesian bootstrap, bagging temperature 1; 71 trees selected by validation.
- Current next-day forecaster: 418 trees, depth 8, learning rate 0.03. Its forecast artifacts were preserved.

## Detailed-file sync status

The local workspace disconnected after all fits completed and before the full updated JSONs could be retrieved for publishing. The table above preserves the measured RMSE summaries from the completed logs. The repository's comparison JSONs and MODEL_EVALUATION.md still contain the earlier three-candidate results; they have not been replaced with incomplete or reconstructed MAE/R² values.

The broader search implementation, report generator, tested configurations, and UI trial-count label are saved in this commit. Nine targeted regression tests and TypeScript checking passed. To regenerate the complete updated JSONs and report from the repository, activate the project environment and run from `aircast/backend`:

```bash
python -m scripts.tune_catboost
python -m scripts.report_comparison
```

Completed searches and individual trials are checkpointed. If the disconnected workspace is restored, its already-completed comparison files can be synced instead of rerunning.
