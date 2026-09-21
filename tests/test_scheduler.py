import pytest
import os
import pandas as pd
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler

def test_cpsat_scheduler():
    demo_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demo")
    jobs = pd.read_csv(os.path.join(demo_dir, "jobs.csv")).to_dict(orient="records")
    ops = pd.read_csv(os.path.join(demo_dir, "operations.csv")).to_dict(orient="records")
    macs = pd.read_csv(os.path.join(demo_dir, "machines.csv")).to_dict(orient="records")
    
    cal = CalendarEngine(os.path.join(demo_dir, "calendar.csv"), os.path.join(demo_dir, "maintenance.csv"))
    cal.load_calendar_and_maintenance()
    
    scheduler = CPSATScheduler(jobs, ops, macs, cal)
    res = scheduler.solve()
    
    assert res["status"] in ["OPTIMAL", "FEASIBLE"]
    assert res["makespan"] > 0
    assert len(res["schedule"]) == len(ops)
