import pytest
import os
import pandas as pd
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.reoptimizer import ScheduleReoptimizer

def test_reoptimization_on_breakdown():
    demo_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demo")
    jobs = pd.read_csv(os.path.join(demo_dir, "jobs.csv")).to_dict(orient="records")
    ops = pd.read_csv(os.path.join(demo_dir, "operations.csv")).to_dict(orient="records")
    macs = pd.read_csv(os.path.join(demo_dir, "machines.csv")).to_dict(orient="records")
    
    cal = CalendarEngine(os.path.join(demo_dir, "calendar.csv"), os.path.join(demo_dir, "maintenance.csv"))
    cal.load_calendar_and_maintenance()
    
    reopt = ScheduleReoptimizer(jobs, ops, macs, cal)
    res = reopt.simulate_breakdown_and_reoptimize("M02", 10.0, 20.0, "Spindle Overheat")
    
    assert res["validation"]["valid"] is True
    assert res["new_makespan"] > 0
    assert len(res["reoptimized_schedule"]) == len(ops)
