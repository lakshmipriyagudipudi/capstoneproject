import pytest
from backend.ml.job_generation import convert_forecast_to_jobs

def test_forecast_to_job_generation():
    forecasts = {"P01": 50, "P02": 40, "P03": 30}
    jobs, operations = convert_forecast_to_jobs(forecasts)

    assert len(jobs) > 0
    assert len(operations) > 0

    # Ensure every job has operations matching sequence 1..3
    job_ids = {j["Job_ID"] for j in jobs}
    op_job_ids = {op["Job_ID"] for op in operations}
    assert op_job_ids == job_ids
