import pytest
import os
from backend.ml.demand_forecasting import DemandForecaster

def test_random_forest_forecasting():
    data_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demand_history.csv")
    forecaster = DemandForecaster(data_path)
    results = forecaster.train_and_evaluate(train_ratio=0.8)

    rf_metrics = results["rf_metrics"]
    baseline_metrics = results["baseline_metrics"]

    assert rf_metrics["model_name"] == "Random Forest Regressor"
    assert rf_metrics["MAE"] < baseline_metrics["MAE"], "Random Forest MAE must be lower than Baseline MAE"
    assert rf_metrics["R2"] > 0.8, "Random Forest R2 score must be high"

def test_future_forecast_generation():
    data_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demand_history.csv")
    forecaster = DemandForecaster(data_path)
    forecasts = forecaster.predict_future_demand()

    assert len(forecasts) == 3
    assert all(k in forecasts for k in ["P01", "P02", "P03"])
    assert all(v > 0 for v in forecasts.values())
