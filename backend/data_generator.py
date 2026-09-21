import os
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATA_DIR = os.path.join(PROJECT_ROOT, "data")
DEMO_DIR = os.path.join(DATA_DIR, "demo")

def generate_datasets():
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(DEMO_DIR, exist_ok=True)
    
    np.random.seed(42)

    # 1. demand_history.csv
    dates = [datetime(2025, 1, 1) + timedelta(days=i) for i in range(365)]
    products = ["P01", "P02", "P03"]  # Smartphone X1, Smartphone X2, Smartphone X3
    
    demand_records = []
    rec_id = 1
    for d in dates:
        day_of_year = d.timetuple().tm_yday
        is_weekend = d.weekday() >= 5
        for p_idx, prod in enumerate(products):
            base = 40 + p_idx * 15
            trend = day_of_year * 0.05
            season = 10 * np.sin(2 * np.pi * day_of_year / 90)
            weekend_drop = -15 if is_weekend else 0
            noise = np.random.normal(0, 4)
            
            demand = max(5, int(base + trend + season + weekend_drop + noise))
            production = max(5, int(demand + np.random.normal(0, 2)))
            
            demand_records.append({
                "Record_ID": f"REC{rec_id:04d}",
                "Date": d.strftime("%Y-%m-%d"),
                "Product_ID": prod,
                "Historical_Demand": demand,
                "Historical_Production": production
            })
            rec_id += 1
            
    df_demand = pd.DataFrame(demand_records)
    df_demand.to_csv(os.path.join(DATA_DIR, "demand_history.csv"), index=False)

    # 2. machines.csv (7 Electronics / Smartphone Manufacturing Machines)
    machines = [
        {"Machine_ID": "M01", "Machine_Name": "PCB Assembly Machine", "Machine_Type": "Assembly", "Availability_Status": "Available"},
        {"Machine_ID": "M02", "Machine_Name": "Screen Installation Station", "Machine_Type": "Assembly", "Availability_Status": "Available"},
        {"Machine_ID": "M03", "Machine_Name": "Battery Assembly Machine", "Machine_Type": "Assembly", "Availability_Status": "Available"},
        {"Machine_ID": "M04", "Machine_Name": "Camera Installation Station", "Machine_Type": "Assembly", "Availability_Status": "Available"},
        {"Machine_ID": "M05", "Machine_Name": "Testing Machine", "Machine_Type": "Testing", "Availability_Status": "Available"},
        {"Machine_ID": "M06", "Machine_Name": "Quality Inspection Station", "Machine_Type": "Inspection", "Availability_Status": "Available"},
        {"Machine_ID": "M07", "Machine_Name": "Packaging Line", "Machine_Type": "Packaging", "Availability_Status": "Available"},
    ]
    df_machines = pd.DataFrame(machines)
    df_machines.to_csv(os.path.join(DATA_DIR, "machines.csv"), index=False)

    # 3. jobs.csv (12 Production Orders for Smartphone Manufacturing)
    jobs = []
    priorities = ["High", "Medium", "Low"]
    base_date = datetime(2026, 9, 21)
    for j_id in range(1, 13):
        prod = products[(j_id - 1) % len(products)]
        priority = priorities[(j_id - 1) % 3]
        rel = base_date
        due = base_date + timedelta(days=2 + (j_id // 3))
        jobs.append({
            "Job_ID": f"ORD-{1000 + j_id}",
            "Product_ID": prod,
            "Quantity": 20 + (j_id * 5) % 30,
            "Priority": priority,
            "Release_Date": rel.strftime("%Y-%m-%d"),
            "Due_Date": due.strftime("%Y-%m-%d %H:%M")
        })
    df_jobs = pd.DataFrame(jobs)
    df_jobs.to_csv(os.path.join(DATA_DIR, "jobs.csv"), index=False)

    # 4. operations.csv (Sequential routings across 7 machines)
    routings = {
        "P01": [("M01", 3), ("M02", 2), ("M03", 2), ("M05", 2), ("M07", 2)],
        "P02": [("M01", 2), ("M02", 3), ("M04", 2), ("M05", 2), ("M06", 2), ("M07", 2)],
        "P03": [("M01", 3), ("M03", 2), ("M04", 2), ("M05", 2), ("M07", 2)]
    }
    
    operations = []
    op_counter = 1
    for j in jobs:
        j_id = j["Job_ID"]
        prod = j["Product_ID"]
        route = routings[prod]
        for seq, (m_id, p_time) in enumerate(route, 1):
            operations.append({
                "Operation_ID": f"OP-{op_counter:03d}",
                "Job_ID": j_id,
                "Operation_Sequence": seq,
                "Machine_ID": m_id,
                "Processing_Time": p_time
            })
            op_counter += 1
            
    df_ops = pd.DataFrame(operations)
    df_ops.to_csv(os.path.join(DATA_DIR, "operations.csv"), index=False)

    # 5. calendar.csv
    cal_records = []
    cal_start = datetime(2026, 9, 21)
    cal_id = 1
    for day_offset in range(14):
        c_date = cal_start + timedelta(days=day_offset)
        is_working = 1 if c_date.weekday() < 5 else 0
        for m in machines:
            cal_records.append({
                "Calendar_ID": f"CAL-{cal_id:03d}",
                "Machine_ID": m["Machine_ID"],
                "Date": c_date.strftime("%Y-%m-%d"),
                "Shift_Start": "09:00",
                "Shift_End": "17:00",
                "Break_Start": "13:00",
                "Break_End": "14:00",
                "Working_Day": is_working
            })
            cal_id += 1
    df_cal = pd.DataFrame(cal_records)
    df_cal.to_csv(os.path.join(DATA_DIR, "calendar.csv"), index=False)

    # 6. maintenance.csv
    maintenance = [
        {
            "Maintenance_ID": "MT001",
            "Machine_ID": "M02",
            "Start_DateTime": "2026-09-21 15:00",
            "End_DateTime": "2026-09-21 16:00",
            "Reason": "Preventive Maintenance"
        },
        {
            "Maintenance_ID": "MT002",
            "Machine_ID": "M05",
            "Start_DateTime": "2026-09-22 10:00",
            "End_DateTime": "2026-09-22 11:30",
            "Reason": "Sensor Calibration Check"
        }
    ]
    df_maint = pd.DataFrame(maintenance)
    df_maint.to_csv(os.path.join(DATA_DIR, "maintenance.csv"), index=False)

    # Copy demo subset
    df_demand.head(120).to_csv(os.path.join(DEMO_DIR, "demand_history.csv"), index=False)
    df_machines.to_csv(os.path.join(DEMO_DIR, "machines.csv"), index=False)
    df_jobs.head(6).to_csv(os.path.join(DEMO_DIR, "jobs.csv"), index=False)
    demo_job_ids = set(df_jobs.head(6)["Job_ID"])
    df_ops[df_ops["Job_ID"].isin(demo_job_ids)].to_csv(os.path.join(DEMO_DIR, "operations.csv"), index=False)
    df_cal.to_csv(os.path.join(DEMO_DIR, "calendar.csv"), index=False)
    df_maint.to_csv(os.path.join(DEMO_DIR, "maintenance.csv"), index=False)

    print("Smartphone Manufacturing Datasets successfully generated.")

if __name__ == "__main__":
    generate_datasets()
