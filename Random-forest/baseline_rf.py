import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score


data_path = 'combined_epa_noaa_2015_2025_clean.csv'
df = pd.read_csv(data_path)
df['date'] = pd.to_datetime(df['date'])
df = df.sort_values(by=['city', 'date']).reset_index(drop=True)

df['pm25_tomorrow'] = df.groupby('city')['pm25'].shift(-1)
df['pm25_lag1'] = df['pm25']

df['date_diff'] = df.groupby('city')['date'].diff(-1).dt.days.abs()

# Season on a circle so Dec 31 sits next to Jan 1
doy = df['date'].dt.dayofyear
df['season_sin'] = np.sin(2 * np.pi * doy / 365.25)
df['season_cos'] = np.cos(2 * np.pi * doy / 365.25)

# One 0/1 column per city, so each city gets its own baseline level
city_cols = pd.get_dummies(df['city'], prefix='city', drop_first=True, dtype=int)
df = pd.concat([df, city_cols], axis=1)

# PM2.5 history for each city
df['prev_gap'] = df.groupby('city')['date'].diff().dt.days
df['pm25_yesterday'] = df.groupby('city')['pm25'].shift(1).where(df['prev_gap'] == 1)
df['pm25_yesterday'] = df['pm25_yesterday'].fillna(df['pm25'])


def recent_avg(window):
    return (df.groupby('city', group_keys=False)
              .apply(lambda g: g.set_index('date')['pm25'].rolling(window, min_periods=1).mean())
              .values)


df['pm25_avg3'] = recent_avg('3D')
df['pm25_avg7'] = recent_avg('7D')

# Regional signal: what the rest of Texas looks like today
daily = df.groupby('date')['pm25'].agg(['sum', 'count', 'max'])
df = df.join(daily, on='date')
df['tx_mean_others'] = (df['sum'] - df['pm25']) / (df['count'] - 1)
df['tx_mean_others'] = df['tx_mean_others'].fillna(df['pm25'])
df['tx_max_today'] = df['max']

west = (df[df['city'].isin(['El Paso', 'Odessa', 'Lubbock'])]
        .groupby('date')['pm25'].mean().rename('west_mean_today'))
df = df.join(west, on='date')
df['west_mean_today'] = df['west_mean_today'].fillna(df['pm25'])

features_list = (['pm25_lag1', 'tmax_c', 'tmin_c', 'prcp_mm', 'awnd_ms']
                 + ['pm25_yesterday', 'pm25_avg3', 'pm25_avg7']
                 + ['wsf2_ms', 'season_sin', 'season_cos', 'smoke_level', 'fog']
                 + list(city_cols.columns)
                 + ['tx_mean_others', 'tx_max_today', 'west_mean_today'])

print("Using features:", features_list)

model_df = df[(df['date_diff'] == 1) & df['pm25_tomorrow'].notna() &
              df[features_list].notna().all(axis=1)].copy()

# Better baseline: blend today's PM2.5 with the usual level for that city and month
model_df['month'] = model_df['date'].dt.month
train_part = model_df[model_df['date'] < '2023-01-01']
clim = train_part.groupby(['city', 'month'])['pm25'].mean().rename('clim')   # TRAIN years only
model_df = model_df.join(clim, on=['city', 'month'])
model_df['clim'] = model_df['clim'].fillna(train_part['pm25'].mean())
model_df['blend'] = 0.55 * model_df['pm25_lag1'] + 0.45 * model_df['clim']

print(f"Total model-ready rows found: {model_df.shape[0]:,}")

train = model_df[model_df['date'] < '2023-01-01']
val = model_df[(model_df['date'] >= '2023-01-01') & (model_df['date'] < '2024-01-01')]
test = model_df[model_df['date'] >= '2024-01-01']

X_train, y_train = train[features_list], train['pm25_tomorrow']
X_val,   y_val   = val[features_list],   val['pm25_tomorrow']
X_test,  y_test  = test[features_list],  test['pm25_tomorrow']

print(f"Train rows (2015-2022): {len(train):,}")
print(f"Val rows (2023): {len(val):,}")
print(f"Test rows (2024-2025): {len(test):,}")

# Random forest: 200 decision trees, each trained on a random sample of the
# training rows. The prediction is the average of all 200 trees.
model = RandomForestRegressor(
    n_estimators=200,      # number of trees
    min_samples_leaf=5,   # each leaf must hold at least 5 training days (stops memorizing)
    max_features=0.33,      # each split only looks at a random half of the features
    n_jobs=-1,             # use all CPU cores
    random_state=42,       # same result every run
)
model.fit(X_train, y_train)

def evaluate(name, X_part, y_part):
    y_hat = model.predict(X_part)
    y_persistence = X_part['pm25_lag1']

    print(f"\n================ {name} ================")
    print(f"Random Forest RMSE:     {np.sqrt(mean_squared_error(y_part, y_hat)):.4f} ug/m3")
    print(f"Random Forest MAE:      {mean_absolute_error(y_part, y_hat):.4f} ug/m3")
    print(f"Random Forest R2:       {r2_score(y_part, y_hat):.4f}")
    print("-----------------------------------------------------")
    print(f"Persistence RMSE:       {np.sqrt(mean_squared_error(y_part, y_persistence)):.4f} ug/m3")
    print(f"Persistence MAE:        {mean_absolute_error(y_part, y_persistence):.4f} ug/m3")
    print(f"Persistence R2:         {r2_score(y_part, y_persistence):.4f}")
    y_blend = model_df.loc[y_part.index, 'blend']
    print("-----------------------------------------------------")
    print(f"Blend baseline RMSE:    {np.sqrt(mean_squared_error(y_part, y_blend)):.4f} ug/m3")
    print(f"Blend baseline MAE:     {mean_absolute_error(y_part, y_blend):.4f} ug/m3")
    return y_hat

evaluate("VALIDATION: 2023", X_val, y_val)

# Settings are fixed now, so retrain on 2015-2023 before the final test
model.fit(pd.concat([X_train, X_val]), pd.concat([y_train, y_val]))

y_pred = evaluate("TEST: 2024-2025", X_test, y_test)   # y_pred is used by the plots
print("=====================================================")    

# 7. Feature importances (random forests have no coefficients)
importances = pd.DataFrame({
    'Feature': features_list,
    'Importance': model.feature_importances_
})
importances = importances[~importances['Feature'].str.startswith('city_')]
importances = importances.sort_values(by='Importance', ascending=False)

print("\n=== Feature Importances (city columns hidden) ===")
print(importances.to_string(index=False))

# 8. Visualization - Actual vs Predicted
plt.figure(figsize=(12, 5))

plt.subplot(1, 2, 1)
plt.scatter(y_test, y_pred, alpha=0.3, color='teal')
plt.plot([y_test.min(), y_test.max()], [y_test.min(), y_test.max()], 'r--', lw=2, label='Perfect Fit')
plt.title("Actual vs. Predicted PM2.5 (Random Forest)")
plt.xlabel("Actual PM2.5 Tomorrow")
plt.ylabel("Predicted PM2.5 Tomorrow")
plt.legend()
plt.grid(True, alpha=0.3)

# Visualization - Feature Coefficients
plt.subplot(1, 2, 2)
sns.barplot(x='Importance', y='Feature', data=importances,
            hue='Feature', palette='viridis', legend=False)
plt.title("Random Forest Feature Importances")
plt.xlabel("Importance (share of error reduction)")
plt.ylabel("Feature")
plt.grid(True, alpha=0.3)

plt.tight_layout()
plt.show()
