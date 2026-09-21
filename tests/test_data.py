import pytest
import os
import pandas as pd
from backend.data_generator import generate_datasets

def test_datasets_exist():
    generate_datasets()
    data_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
    required_files = ["jobs.csv", "operations.csv", "machines.csv", "calendar.csv", "maintenance.csv", "demand_history.csv"]
    for f in required_files:
        assert os.path.exists(os.path.join(data_dir, f)), f"Missing required file: {f}"

def test_dataset_integrity():
    data_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
    df_jobs = pd.read_csv(os.path.join(data_dir, "jobs.csv"))
    df_ops = pd.read_csv(os.path.join(data_dir, "operations.csv"))
    df_macs = pd.read_csv(os.path.join(data_dir, "machines.csv"))

    assert len(df_jobs) >= 5, "Jobs count should be >= 5"
    assert 4 <= len(df_macs) <= 10, "Machine count should be between 4 and 10"
    assert set(df_ops["Job_ID"]).issubset(set(df_jobs["Job_ID"])), "Operations contain invalid Job_IDs"
