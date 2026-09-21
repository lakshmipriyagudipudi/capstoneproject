import pytest
import os
from backend.ml.demand_forecasting import DemandForecaster

def test_baseline_forecasting_evaluation():
    data_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demand_history.csv")
    forecaster = DemandForecaster(data_path)
    results = forecaster.train_and_evaluate(train_ratio=0.8)

    baseline = results["baseline_metrics"]
    assert baseline["model_name"] == "Historical Lag-1 Baseline"
    assert "MAE" in baseline
    assert "RMSE" in baseline
    assert "R2" in baseline
    assert baseline["MAE"] > 0
