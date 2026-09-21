import pytest
import os
from backend.ml.demand_forecasting import DemandForecaster

def test_time_aware_split():
    data_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demand_history.csv")
    forecaster = DemandForecaster(data_path)
    res = forecaster.train_and_evaluate(train_ratio=0.8)
    
    info = res["split_info"]
    assert info["split_method"] == "Time-Aware Chronological Split"
    assert info["total_records"] == info["train_records"] + info["test_records"]
    assert info["train_start"] <= info["train_end"]
    assert info["train_end"] <= info["test_start"]
