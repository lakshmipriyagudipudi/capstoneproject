import pytest
import os
import pandas as pd
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler
from backend.simulation.simpy_simulation import SimPyDigitalTwin

def test_simpy_simulation():
    demo_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demo")
    jobs = pd.read_csv(os.path.join(demo_dir, "jobs.csv")).to_dict(orient="records")
    ops = pd.read_csv(os.path.join(demo_dir, "operations.csv")).to_dict(orient="records")
    macs = pd.read_csv(os.path.join(demo_dir, "machines.csv")).to_dict(orient="records")
    
    cal = CalendarEngine(os.path.join(demo_dir, "calendar.csv"), os.path.join(demo_dir, "maintenance.csv"))
    cal.load_calendar_and_maintenance()
    
    sched = CPSATScheduler(jobs, ops, macs, cal).solve()
    sim = SimPyDigitalTwin(sched["schedule"], jobs, macs, cal)
    sim_res = sim.run_simulation()
    
    assert sim_res["completed_jobs"] == len(jobs)
    assert sim_res["simulation_makespan"] > 0
    assert "M01" in sim_res["machine_utilization"]
    assert sim_res["bottleneck_machine"] != "N/A"
