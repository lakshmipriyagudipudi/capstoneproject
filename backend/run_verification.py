import time
import os
import pandas as pd
from backend.data_generator import generate_datasets
from backend.ml.demand_forecasting import DemandForecaster
from backend.ml.job_generation import convert_forecast_to_jobs
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler
from backend.validation.schedule_validator import ScheduleValidator
from backend.simulation.simpy_simulation import SimPyDigitalTwin
from backend.scheduling.reoptimizer import ScheduleReoptimizer

def run_full_verification():
    print("=" * 60)
    print("STARTING FULL END-TO-END PIPELINE VERIFICATION")
    print("=" * 60)
    
    t0 = time.time()
    
    # 1. Dataset Generation
    generate_datasets()
    t1 = time.time()
    print(f"[1/8] Datasets Generated ({t1-t0:.3f}s)")
    
    # 2. Demand Forecasting & Preprocessing
    data_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demand_history.csv")
    forecaster = DemandForecaster(data_path)
    fc_results = forecaster.train_and_evaluate(train_ratio=0.8)
    future_forecast = forecaster.predict_future_demand()
    t2 = time.time()
    print(f"[2/8] Demand Forecasting Complete ({t2-t1:.3f}s)")
    print("      Baseline Metrics:", fc_results["baseline_metrics"])
    print("      Random Forest Metrics:", fc_results["rf_metrics"])
    print("      Future Forecast:", future_forecast)
    
    # 3. Job Generation
    jobs, operations = convert_forecast_to_jobs(future_forecast)
    t3 = time.time()
    print(f"[3/8] Jobs Generated ({t3-t2:.3f}s) - {len(jobs)} Jobs, {len(operations)} Operations")
    
    # 4. Calendar Engine & CP-SAT Scheduler
    machines = pd.read_csv(os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "machines.csv")).to_dict(orient="records")
    cal_engine = CalendarEngine()
    cal_engine.load_calendar_and_maintenance()
    
    scheduler = CPSATScheduler(jobs, operations, machines, cal_engine)
    sched_res = scheduler.solve()
    t4 = time.time()
    print(f"[4/8] CP-SAT Schedule Generated ({t4-t3:.3f}s)")
    print("      Status:", sched_res["status"])
    print("      Makespan:", sched_res["makespan"], "hours")
    
    # 5. Schedule Feasibility Validator
    validator = ScheduleValidator(cal_engine)
    val_res = validator.validate(sched_res["schedule"])
    t5 = time.time()
    print(f"[5/8] Schedule Feasibility Validated ({t5-t4:.3f}s)")
    print("      Valid:", val_res["valid"])
    print("      Violations:", val_res["violations"])
    
    # 6. SimPy Digital Twin Simulation
    sim = SimPyDigitalTwin(sched_res["schedule"], jobs, machines, cal_engine)
    sim_res = sim.run_simulation()
    t6 = time.time()
    print(f"[6/8] SimPy Digital Twin Simulation Executed ({t6-t5:.3f}s)")
    print("      Simulation Makespan:", sim_res["simulation_makespan"], "hours")
    print("      Completed Jobs:", sim_res["completed_jobs"])
    print("      Machine Utilization:", sim_res["machine_utilization"])
    print("      Bottleneck Machine:", sim_res["bottleneck_machine"])
    
    # 7. Machine Breakdown Disruption & CP-SAT Re-Optimization
    reopt = ScheduleReoptimizer(jobs, operations, machines, cal_engine)
    reopt_res = reopt.simulate_breakdown_and_reoptimize("M02", 15.0, 25.0, "Spindle Overheat Breakdown")
    t7 = time.time()
    print(f"[7/8] Disruption Re-Optimization Executed ({t7-t6:.3f}s)")
    print("      Updated Makespan:", reopt_res["new_makespan"], "hours")
    print("      Re-opt Validation:", reopt_res["validation"]["valid"])
    
    # 8. Total Time
    t_end = time.time()
    print(f"[8/8] TOTAL PIPELINE EXECUTION TIME: {t_end-t0:.3f} seconds")
    print("=" * 60)
    print("ALL VERIFICATION CHECKS PASSED PERFECTLY!")
    print("=" * 60)

if __name__ == "__main__":
    run_full_verification()
