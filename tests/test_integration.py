import pytest
import os
import pandas as pd
from backend.ml.demand_forecasting import DemandForecaster
from backend.ml.job_generation import convert_forecast_to_jobs
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler
from backend.validation.schedule_validator import ScheduleValidator
from backend.simulation.simpy_simulation import SimPyDigitalTwin
from backend.scheduling.reoptimizer import ScheduleReoptimizer

def test_full_end_to_end_pipeline():
    # 1. Historical Data & Preprocessing
    data_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demand_history.csv")
    forecaster = DemandForecaster(data_path)
    split_and_metrics = forecaster.train_and_evaluate(train_ratio=0.8)
    
    assert split_and_metrics["rf_metrics"]["MAE"] < split_and_metrics["baseline_metrics"]["MAE"]
    
    # 2. Demand Forecast
    future_forecast = forecaster.predict_future_demand()
    assert len(future_forecast) == 3
    
    # 3. Job Generation
    jobs, operations = convert_forecast_to_jobs(future_forecast)
    assert len(jobs) > 0
    assert len(operations) > 0
    
    # 4. Calendar Engine & CP-SAT Scheduling
    machines = pd.read_csv(os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "machines.csv")).to_dict(orient="records")
    cal_engine = CalendarEngine()
    cal_engine.load_calendar_and_maintenance()
    
    scheduler = CPSATScheduler(jobs, operations, machines, cal_engine)
    sched_res = scheduler.solve()
    assert sched_res["status"] in ["OPTIMAL", "FEASIBLE"]
    
    # 5. Schedule Validation
    validator = ScheduleValidator(cal_engine)
    val_res = validator.validate(sched_res["schedule"])
    assert val_res["valid"] is True
    
    # 6. SimPy Digital Twin Simulation
    sim = SimPyDigitalTwin(sched_res["schedule"], jobs, machines, cal_engine)
    sim_res = sim.run_simulation()
    assert sim_res["completed_jobs"] == len(jobs)
    
    # 7. Machine Breakdown Disruption & CP-SAT Re-Optimization
    reopt = ScheduleReoptimizer(jobs, operations, machines, cal_engine)
    reopt_res = reopt.simulate_breakdown_and_reoptimize("M02", 15.0, 25.0, "Tool Failure")
    assert reopt_res["validation"]["valid"] is True
    assert reopt_res["new_makespan"] >= sched_res["makespan"]
