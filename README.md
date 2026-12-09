AirCast allows users to explore historical air quality trends, view PM2.5 forecasts, and evaluate machine learning model performance across 23 monitoring locations in Texas. PM2.5 concentrations are displayed in micrograms per cubic meter (µg/m³).

## Table of Contents

- [Installation and Setup Guide](#installation-and-setup-guide)
- [B.1 Accessing the Application](#b1-accessing-the-application)
- [B.2 Selecting a Location and Exploring Historical Trends](#b2-selecting-a-location-and-exploring-historical-trends)
- [B.3 Viewing PM2.5 Forecasts](#b3-viewing-pm25-forecasts)
- [B.4 Evaluating Model Performance](#b4-evaluating-model-performance)
- [B.5 Viewing Data Sources and Coverage](#b5-viewing-data-sources-and-coverage)

---

## Installation and Setup Guide:

1. Get the code `git clone https://github.com/rpatil09/CS4485-Air-Pollution-Prediction-Analyzer.git`, then `cd` into the `aircast` folder.
2. (Optional) Create a virtual environment: `py -m venv .venv`, then `.venv\Scripts\activate` on Windows.
3. Install dependencies: `py -m pip install -r backend/requirements.txt`. This installs FastAPI, Uvicorn, pandas, NumPy, scikit-learn, CatBoost, XGBoost, Pydantic, httpx, and pytest.
4. Run the app: `py run.py` (use `python run.py` on Mac or Linux). It trains the models only if the saved ones are missing, then starts the server and opens `http://127.0.0.1:8000`. It also re-checks the model comparisons in the background.
5. Verify it works (this is the "check that the front-end and back-end are working" step): the site loads and all four tabs open. `http://127.0.0.1:8000/docs` shows the API. From the `backend` folder, `py -m pytest -q` runs the tests.
6. Stop the app with `Ctrl+C`.

---

### B.1 Accessing the Application

1. Complete the installation and setup instructions provided in Appendix A.
2. Launch AirCast by running `python run.py` from the `aircast` directory.
3. The application will automatically open in the browser. If it does not, navigate to `http://127.0.0.1:8000`.
4. Keep the terminal running while using the application. To stop the application, press `Ctrl+C` in the terminal.

### B.2 Selecting a Location and Exploring Historical Trends

1. Select **Texas Overview** from the navigation menu. Dallas is highlighted as the primary case study.
2. Select a marker on the interactive map to open the forecast for that location. Alternatively, expand **Coverage for every location** and select a location from the coverage table.
3. Review the coverage table to view matched days, data coverage, average PM2.5, and model error for each location.
4. Navigate to **Historical Trends** on the overview page and select a city using the **Location** menu.
5. Review the **Monthly average PM2.5** chart. Expand **More trend charts** to explore seasonal patterns, air quality category counts, and weekday averages.

### B.3 Viewing PM2.5 Forecasts

1. Select **Forecast** from the navigation menu.
2. Choose a supported city using the **Location** menu.
3. Review the date displayed under **Latest Available Observation**. Predictions begin after this date using the available historical data.
4. Examine the next-day PM2.5 prediction, its likely range, and the corresponding Air Quality Index (AQI) category. The likely range represents uncertainty associated with the prediction.
5. Review the remaining daily predictions and the seven-day average to explore the predicted pollution conditions over a longer period.

### B.4 Evaluating Model Performance

1. Select **Model Evaluation** from the navigation menu and choose a location.
2. Under **Forecast target**, select either **Daily PM2.5** or **Weekly median PM2.5**. For daily predictions, use **Days ahead** to select a prediction horizon between Day 1 and Day 7.
3. Open **Predictions** to compare actual PM2.5 measurements with predicted values. Select a year and, for daily results, a month if desired.
4. Use **Both**, **Actual only**, or **Predicted only** to control the displayed values. The solid blue line represents actual measurements, while the dashed orange line represents predicted values.
5. Open **Model comparison** to compare Linear Regression, Random Forest, XGBoost, and CatBoost. Select **Table** or **Bar chart** to review model performance. Lower MAE and RMSE values indicate smaller prediction errors.
6. Expand **Details & diagnostics** to examine the chronological dataset split, model performance across locations and seasons, and the features used by the models.

> The weekly median prediction is generated using a separate model, whereas the seven-day average displayed on the Forecast page summarizes the daily predictions.

### B.5 Viewing Data Sources and Coverage

1. Select **Data and Methods** from the navigation menu.
2. Expand **Data sources and pipeline** to learn how EPA and NOAA datasets were collected, matched, and processed.
3. Expand **Model inputs** to review the environmental variables used by the prediction models.
4. Expand **Station pairs** to identify the EPA monitoring station and NOAA weather station associated with each supported location.
5. If a forecast is unavailable, review the message displayed on the Forecast page. Additional information about missing observations, missing weather inputs, and unavailable models can be found under **How the app reports problems**.
