import pandas as pd
import numpy as np
from datetime import datetime, timedelta

def convert_forecast_to_jobs(forecast_dict, batch_size=20, start_date_str="2026-09-21 09:00"):
    """
    Converts predicted demand per product into executable Job and Operation dictionaries.
    Schema matches Review-2 specifications:
    Job: Job_ID, Product_ID, Quantity, Priority, Release_Date, Due_Date
    Operation: Operation_ID, Job_ID, Operation_Sequence, Machine_ID, Processing_Time
    """
    routings = {
        "P01": [("M01", 3), ("M02", 2), ("M03", 2)],
        "P02": [("M01", 2), ("M03", 3), ("M04", 2)],
        "P03": [("M02", 3), ("M03", 2), ("M04", 3)]
    }
    
    priorities = ["High", "Medium", "Low"]
    generated_jobs = []
    generated_operations = []
    job_counter = 1
    op_counter = 1
    
    base_time = datetime.strptime(start_date_str, "%Y-%m-%d %H:%M")
    
    for prod_id, demand in forecast_dict.items():
        remaining_demand = demand
        prod_job_index = 0
        
        while remaining_demand > 0:
            qty = min(batch_size, remaining_demand)
            remaining_demand -= qty
            
            job_id = f"J{job_counter:03d}"
            priority = priorities[(job_counter - 1) % 3]
            
            route = routings.get(prod_id, routings["P01"])
            total_work_hrs = sum(p for _, p in route)
            rel_date = base_time.strftime("%Y-%m-%d")
            due_date = base_time + timedelta(hours=total_work_hrs + 24 + (prod_job_index * 8))
            
            job_obj = {
                "Job_ID": job_id,
                "Product_ID": prod_id,
                "Quantity": qty,
                "Priority": priority,
                "Release_Date": rel_date,
                "Due_Date": due_date.strftime("%Y-%m-%d %H:%M")
            }
            generated_jobs.append(job_obj)
            
            for seq, (m_id, p_time) in enumerate(route, 1):
                generated_operations.append({
                    "Operation_ID": f"O{op_counter:03d}",
                    "Job_ID": job_id,
                    "Operation_Sequence": seq,
                    "Machine_ID": m_id,
                    "Processing_Time": p_time
                })
                op_counter += 1
                
            job_counter += 1
            prod_job_index += 1
            
    return generated_jobs, generated_operations

if __name__ == "__main__":
    forecasts = {"P01": 56, "P02": 69, "P03": 90}
    jobs, ops = convert_forecast_to_jobs(forecasts)
    print(f"Generated {len(jobs)} jobs and {len(ops)} operations.")
    print("Sample Job:", jobs[0])
    print("Sample Op:", ops[0])
