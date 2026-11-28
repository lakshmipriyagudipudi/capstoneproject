from fastapi import FastAPI, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
import os
import pandas as pd
from datetime import datetime
from sqlalchemy.orm import Session

from backend.database.db import init_db, get_db
from backend.database.models import (
    JobModel, MachineModel, OperationModel, CalendarModel, MaintenanceModel, DemandHistory,
    ProductionScheduleModel, ProductionScheduleOpModel
)
from backend.ml.demand_forecasting import DemandForecaster
from backend.ml.job_generation import convert_forecast_to_jobs
from backend.ml.ai_assistant import AIProductionAssistant
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler
from backend.scheduling.reoptimizer import ScheduleReoptimizer
from backend.scheduling.fcfs_scheduler import FCFSScheduler
from backend.validation.schedule_validator import ScheduleValidator
from backend.simulation.simpy_simulation import SimPyDigitalTwin

app = FastAPI(
    title="Smart Electronics Manufacturing Production Control Center API",
    description="Full DB-Backed Production Planning, Active Schedule Versioning, CP-SAT Optimization, SimPy Digital Twin, and AI Production Insights API",
    version="4.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup_event():
    init_db()

# --- Pydantic Schemas ---

class JobSchema(BaseModel):
    job_id: str
    product_id: str
    quantity: int = Field(..., gt=0, description="Quantity must be > 0")
    priority: str
    release_date: str
    due_date: str
    status: Optional[str] = "Scheduled"

class MachineSchema(BaseModel):
    machine_id: str
    machine_name: str
    machine_type: str
    availability_status: Optional[str] = "Available"
    capacity: Optional[int] = 1

class OperationSchema(BaseModel):
    operation_id: str
    job_id: str
    operation_sequence: int = Field(..., gt=0)
    machine_id: str
    processing_time: float = Field(..., gt=0)

class CalendarSchema(BaseModel):
    calendar_id: str
    machine_id: str
    date: str
    shift_start: str
    shift_end: str
    break_start: str
    break_end: str
    working_day: int = 1

class MaintenanceSchema(BaseModel):
    maintenance_id: str
    machine_id: str
    start_datetime: str
    end_datetime: str
    reason: Optional[str] = "Preventive Maintenance"

class DisruptionRequest(BaseModel):
    machine_id: str
    breakdown_start: float
    breakdown_end: float
    reason: Optional[str] = "Unscheduled Spindle Breakdown"

@app.get("/")
def root():
    return {
        "system": "Smart Electronics Manufacturing Control Center API",
        "status": "Online",
        "database": "SQLite data/capstone.db",
        "version": "4.0.0"
    }

# =====================================================================
# 1. JOBS, MACHINES, OPERATIONS, CALENDAR, MAINTENANCE CRUD
# =====================================================================

@app.get("/api/jobs")
def get_jobs(db: Session = Depends(get_db)):
    jobs = db.query(JobModel).all()
    result = []
    for j in jobs:
        ops = db.query(OperationModel).filter(OperationModel.job_id == j.job_id).all()
        result.append({
            "Job_ID": j.job_id,
            "Product_ID": j.product_id,
            "Quantity": j.quantity,
            "Priority": j.priority,
            "Release_Date": j.release_date,
            "Due_Date": j.due_date,
            "Status": j.status,
            "Operations": [
                {
                    "Operation_ID": op.operation_id,
                    "Job_ID": op.job_id,
                    "Operation_Sequence": op.operation_sequence,
                    "Machine_ID": op.machine_id,
                    "Processing_Time": op.processing_time
                } for op in ops
            ]
        })
    return result

@app.post("/api/jobs")
def create_job(job: JobSchema, db: Session = Depends(get_db)):
    if db.query(JobModel).filter(JobModel.job_id == job.job_id).first():
        raise HTTPException(status_code=400, detail=f"Job {job.job_id} already exists.")
    
    new_job = JobModel(
        job_id=job.job_id, product_id=job.product_id, quantity=job.quantity,
        priority=job.priority, release_date=job.release_date, due_date=job.due_date, status=job.status
    )
    db.add(new_job)
    db.commit()
    return {"message": "Job created in database", "job_id": job.job_id}

@app.put("/api/jobs/{job_id}")
def update_job(job_id: str, job: JobSchema, db: Session = Depends(get_db)):
    db_job = db.query(JobModel).filter(JobModel.job_id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found.")
    
    db_job.product_id = job.product_id
    db_job.quantity = job.quantity
    db_job.priority = job.priority
    db_job.release_date = job.release_date
    db_job.due_date = job.due_date
    if job.status:
        db_job.status = job.status
        
    db.commit()
    return {"message": "Job updated in database", "job_id": job_id}

@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: str, db: Session = Depends(get_db)):
    db_job = db.query(JobModel).filter(JobModel.job_id == job_id).first()
    if not db_job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found.")
    db.delete(db_job)
    db.commit()
    return {"message": f"Job {job_id} deleted"}

@app.get("/api/machines")
def get_machines(db: Session = Depends(get_db)):
    machines = db.query(MachineModel).all()
    return [
        {"Machine_ID": m.machine_id, "Machine_Name": m.machine_name, "Machine_Type": m.machine_type, "Availability_Status": m.availability_status, "Capacity": m.capacity}
        for m in machines
    ]

@app.put("/api/machines/{machine_id}")
def update_machine(machine_id: str, mac: MachineSchema, db: Session = Depends(get_db)):
    db_m = db.query(MachineModel).filter(MachineModel.machine_id == machine_id).first()
    if not db_m:
        raise HTTPException(status_code=404, detail=f"Machine {machine_id} not found.")
    db_m.machine_name = mac.machine_name
    db_m.machine_type = mac.machine_type
    if mac.availability_status:
        db_m.availability_status = mac.availability_status
    db.commit()
    return {"message": "Machine updated in database", "machine_id": machine_id}

@app.get("/api/operations")
def get_operations(db: Session = Depends(get_db)):
    ops = db.query(OperationModel).all()
    return [{"Operation_ID": op.operation_id, "Job_ID": op.job_id, "Operation_Sequence": op.operation_sequence, "Machine_ID": op.machine_id, "Processing_Time": op.processing_time} for op in ops]

@app.get("/api/calendar")
def get_calendar(db: Session = Depends(get_db)):
    cal_entries = db.query(CalendarModel).all()
    maint_entries = db.query(MaintenanceModel).all()
    cal_engine = CalendarEngine()
    forbidden = cal_engine.load_calendar_and_maintenance()
    return {
        "calendar_entries": [{"Calendar_ID": c.calendar_id, "Machine_ID": c.machine_id, "Date": c.date, "Shift_Start": c.shift_start, "Shift_End": c.shift_end, "Break_Start": c.break_start, "Break_End": c.break_end, "Working_Day": c.working_day} for c in cal_entries],
        "maintenance_entries": [{"Maintenance_ID": m.maintenance_id, "Machine_ID": m.machine_id, "Start_DateTime": m.start_datetime, "End_DateTime": m.end_datetime, "Reason": m.reason} for m in maint_entries],
        "forbidden_intervals": forbidden
    }

# =====================================================================
# 2. SCHEDULE VERSIONING & ACTIVATION ENDPOINTS
# =====================================================================

@app.get("/api/schedules")
def list_schedules(db: Session = Depends(get_db)):
    schedules = db.query(ProductionScheduleModel).order_by(ProductionScheduleModel.created_at.desc()).all()
    result = []
    for s in schedules:
        ops = db.query(ProductionScheduleOpModel).filter(ProductionScheduleOpModel.schedule_id == s.schedule_id).all()
        result.append({
            "schedule_id": s.schedule_id,
            "created_at": s.created_at,
            "status": s.status,
            "makespan": s.makespan,
            "source": s.source,
            "activated_at": s.activated_at,
            "operations_count": len(ops)
        })
    return result

@app.get("/api/schedules/active")
def get_active_schedule(db: Session = Depends(get_db)):
    active_s = db.query(ProductionScheduleModel).filter(ProductionScheduleModel.status == "ACTIVE").first()
    if not active_s:
        # Fallback to latest schedule if none explicitly marked active
        active_s = db.query(ProductionScheduleModel).order_by(ProductionScheduleModel.created_at.desc()).first()
        if not active_s:
            raise HTTPException(status_code=404, detail="No active production schedule found in database.")
    
    ops = db.query(ProductionScheduleOpModel).filter(ProductionScheduleOpModel.schedule_id == active_s.schedule_id).all()
    schedule_list = [
        {
            "Job_ID": op.job_id,
            "Operation_ID": op.operation_id,
            "Operation_Sequence": op.operation_sequence,
            "Machine_ID": op.machine_id,
            "Start_Time": op.start_time,
            "End_Time": op.end_time,
            "Processing_Time": op.processing_time,
            "Completion_Time": op.end_time
        } for op in ops
    ]
    
    return {
        "schedule_id": active_s.schedule_id,
        "created_at": active_s.created_at,
        "status": active_s.status,
        "makespan": active_s.makespan,
        "source": active_s.source,
        "activated_at": active_s.activated_at,
        "schedule": schedule_list
    }

@app.post("/api/schedules/{schedule_id}/activate")
def activate_schedule(schedule_id: str, db: Session = Depends(get_db)):
    target_s = db.query(ProductionScheduleModel).filter(ProductionScheduleModel.schedule_id == schedule_id).first()
    if not target_s:
        raise HTTPException(status_code=404, detail=f"Schedule {schedule_id} not found.")
    
    # Deactivate all current schedules
    db.query(ProductionScheduleModel).update({ProductionScheduleModel.status: "INACTIVE"})
    
    # Mark target as ACTIVE
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    target_s.status = "ACTIVE"
    target_s.activated_at = now_str
    db.commit()
    db.refresh(target_s)
    
    return {
        "message": f"Schedule {schedule_id} is now SET AS ACTIVE PRODUCTION SCHEDULE",
        "schedule_id": target_s.schedule_id,
        "status": target_s.status,
        "activated_at": target_s.activated_at
    }

# =====================================================================
# 3. PRODUCTION PLANNING & RE-PLANNING
# =====================================================================

@app.post("/api/plan-production")
def plan_production_schedule(db: Session = Depends(get_db)):
    jobs_db = db.query(JobModel).all()
    ops_db = db.query(OperationModel).all()
    macs_db = db.query(MachineModel).all()
    
    jobs = [{"Job_ID": j.job_id, "Product_ID": j.product_id, "Quantity": j.quantity, "Priority": j.priority, "Release_Date": j.release_date, "Due_Date": j.due_date} for j in jobs_db]
    ops = [{"Operation_ID": o.operation_id, "Job_ID": o.job_id, "Operation_Sequence": o.operation_sequence, "Machine_ID": o.machine_id, "Processing_Time": o.processing_time} for o in ops_db]
    macs = [{"Machine_ID": m.machine_id, "Machine_Name": m.machine_name, "Machine_Type": m.machine_type, "Availability_Status": m.availability_status} for m in macs_db]
    
    cal_engine = CalendarEngine()
    cal_engine.load_calendar_and_maintenance()
    
    cpsat_scheduler = CPSATScheduler(jobs, ops, macs, cal_engine)
    cpsat_res = cpsat_scheduler.solve()
    
    # Save as new DRAFT schedule version in SQLite
    count = db.query(ProductionScheduleModel).count() + 1
    sched_id = f"SCH-{datetime.now().strftime('%Y%m%d')}-{count:03d}"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    
    new_sched = ProductionScheduleModel(
        schedule_id=sched_id,
        created_at=now_str,
        status="DRAFT",
        makespan=cpsat_res["makespan"],
        source="CP-SAT Production Planner"
    )
    db.add(new_sched)
    
    for task in cpsat_res["schedule"]:
        db.add(ProductionScheduleOpModel(
            schedule_id=sched_id,
            job_id=task["Job_ID"],
            operation_id=task["Operation_ID"],
            operation_sequence=task["Operation_Sequence"],
            machine_id=task["Machine_ID"],
            start_time=task["Start_Time"],
            end_time=task["End_Time"],
            processing_time=task["Processing_Time"]
        ))
    db.commit()
    
    validator = ScheduleValidator(cal_engine)
    validation_res = validator.validate(cpsat_res["schedule"])
    
    return {
        "schedule_id": sched_id,
        "status": "DRAFT",
        "created_at": now_str,
        "makespan": cpsat_res["makespan"],
        "schedule": cpsat_res["schedule"],
        "validation": validation_res
    }

@app.post("/api/simulate")
def run_digital_twin_simulation(db: Session = Depends(get_db)):
    # Read ACTIVE schedule from database
    active_s = get_active_schedule(db)
    
    jobs_db = db.query(JobModel).all()
    macs_db = db.query(MachineModel).all()
    jobs = [{"Job_ID": j.job_id, "Product_ID": j.product_id, "Quantity": j.quantity, "Priority": j.priority, "Release_Date": j.release_date, "Due_Date": j.due_date} for j in jobs_db]
    macs = [{"Machine_ID": m.machine_id, "Machine_Name": m.machine_name, "Machine_Type": m.machine_type, "Availability_Status": m.availability_status} for m in macs_db]
    
    cal_engine = CalendarEngine()
    cal_engine.load_calendar_and_maintenance()
    
    sim = SimPyDigitalTwin(active_s["schedule"], jobs, macs, cal_engine)
    sim_res = sim.run_simulation()
    sim_res["active_schedule_id"] = active_s["schedule_id"]
    return sim_res

@app.post("/api/reoptimize")
def simulate_breakdown_and_reoptimize(req: DisruptionRequest, db: Session = Depends(get_db)):
    active_s = get_active_schedule(db)
    
    jobs_db = db.query(JobModel).all()
    ops_db = db.query(OperationModel).all()
    macs_db = db.query(MachineModel).all()
    
    jobs = [{"Job_ID": j.job_id, "Product_ID": j.product_id, "Quantity": j.quantity, "Priority": j.priority, "Release_Date": j.release_date, "Due_Date": j.due_date} for j in jobs_db]
    ops = [{"Operation_ID": o.operation_id, "Job_ID": o.job_id, "Operation_Sequence": o.operation_sequence, "Machine_ID": o.machine_id, "Processing_Time": o.processing_time} for o in ops_db]
    macs = [{"Machine_ID": m.machine_id, "Machine_Name": m.machine_name, "Machine_Type": m.machine_type, "Availability_Status": m.availability_status} for m in macs_db]
    
    cal_engine = CalendarEngine()
    cal_engine.load_calendar_and_maintenance()
    
    reopt = ScheduleReoptimizer(jobs, ops, macs, cal_engine)
    reopt_res = reopt.simulate_breakdown_and_reoptimize(
        req.machine_id, req.breakdown_start, req.breakdown_end, req.reason
    )
    
    # Save re-optimized schedule as a DRAFT version
    count = db.query(ProductionScheduleModel).count() + 1
    sched_id = f"SCH-{datetime.now().strftime('%Y%m%d')}-{count:03d}"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    
    new_sched = ProductionScheduleModel(
        schedule_id=sched_id,
        created_at=now_str,
        status="DRAFT",
        makespan=reopt_res["new_makespan"],
        source=f"CP-SAT Re-Planning ({req.machine_id} Breakdown)"
    )
    db.add(new_sched)
    for task in reopt_res["reoptimized_schedule"]:
        db.add(ProductionScheduleOpModel(
            schedule_id=sched_id,
            job_id=task["Job_ID"],
            operation_id=task["Operation_ID"],
            operation_sequence=task["Operation_Sequence"],
            machine_id=task["Machine_ID"],
            start_time=task["Start_Time"],
            end_time=task["End_Time"],
            processing_time=task["Processing_Time"]
        ))
    db.commit()
    
    # Identify affected orders from ACTIVE schedule
    aff_ops = [
        t for t in active_s["schedule"]
        if t["Machine_ID"] == req.machine_id and max(t["Start_Time"], req.breakdown_start) < min(t["End_Time"], req.breakdown_end)
    ]
    aff_jobs = list(set(t["Job_ID"] for t in aff_ops))
    
    reopt_res["draft_schedule_id"] = sched_id
    reopt_res["active_schedule_id"] = active_s["schedule_id"]
    reopt_res["active_makespan"] = active_s["makespan"]
    reopt_res["disruption"]["affected_orders"] = aff_jobs
    
    ai_assistant = AIProductionAssistant(reopt_res["reoptimized_schedule"], jobs, macs, reopt_res["simulation"], reopt_res)
    reopt_res["ai_insights"] = ai_assistant.generate_insights()
    
    return reopt_res

@app.get("/api/schedules/history")
def get_schedules_history(db: Session = Depends(get_db)):
    """
    Returns all schedule versions with enriched metrics:
    - makespan, total_processing_time, efficiency (%), ops count, machines used
    - Flags the best schedule (lowest makespan) and the most efficient one.
    """
    schedules = db.query(ProductionScheduleModel).order_by(ProductionScheduleModel.created_at.desc()).all()
    macs_count = db.query(MachineModel).count() or 1

    history = []
    for s in schedules:
        ops = db.query(ProductionScheduleOpModel).filter(
            ProductionScheduleOpModel.schedule_id == s.schedule_id
        ).all()

        total_processing_time = round(sum(op.processing_time for op in ops), 2)
        machines_used = len(set(op.machine_id for op in ops))
        ops_count = len(ops)

        # Efficiency = total productive time / (makespan × machines used) × 100
        if s.makespan and s.makespan > 0 and machines_used > 0:
            efficiency = round((total_processing_time / (s.makespan * machines_used)) * 100, 1)
        else:
            efficiency = 0.0

        # Machine utilization breakdown per schedule
        machine_busy = {}
        for op in ops:
            machine_busy[op.machine_id] = machine_busy.get(op.machine_id, 0) + op.processing_time
        machine_utilization = {
            m: round((t / s.makespan) * 100, 1) if s.makespan > 0 else 0
            for m, t in machine_busy.items()
        }

        history.append({
            "schedule_id": s.schedule_id,
            "created_at": s.created_at,
            "activated_at": s.activated_at,
            "status": s.status,
            "source": s.source,
            "makespan": s.makespan,
            "total_processing_time": total_processing_time,
            "efficiency": efficiency,
            "operations_count": ops_count,
            "machines_used": machines_used,
            "machine_utilization": machine_utilization,
        })

    if not history:
        return {"history": [], "best_makespan_id": None, "best_efficiency_id": None}

    # Identify best plans
    valid = [h for h in history if h["makespan"] > 0]
    best_makespan_id = min(valid, key=lambda x: x["makespan"])["schedule_id"] if valid else None
    best_efficiency_id = max(valid, key=lambda x: x["efficiency"])["schedule_id"] if valid else None

    # Tag each entry
    for h in history:
        h["is_best_makespan"] = h["schedule_id"] == best_makespan_id
        h["is_best_efficiency"] = h["schedule_id"] == best_efficiency_id

    return {
        "history": history,
        "best_makespan_id": best_makespan_id,
        "best_efficiency_id": best_efficiency_id,
        "total_schedules": len(history),
    }

def _save_schedule(db, schedule_list, makespan, source, status="DRAFT"):
    """Helper: persist a schedule to the DB and return its ID."""
    count = db.query(ProductionScheduleModel).count() + 1
    sched_id = f"SCH-{datetime.now().strftime('%Y%m%d%H%M%S')}-{count:03d}"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    new_sched = ProductionScheduleModel(
        schedule_id=sched_id, created_at=now_str, status=status,
        makespan=makespan, source=source
    )
    db.add(new_sched)
    for task in schedule_list:
        db.add(ProductionScheduleOpModel(
            schedule_id=sched_id,
            job_id=task["Job_ID"], operation_id=task["Operation_ID"],
            operation_sequence=task["Operation_Sequence"], machine_id=task["Machine_ID"],
            start_time=task["Start_Time"], end_time=task["End_Time"],
            processing_time=task["Processing_Time"]
        ))
    db.commit()
    return sched_id

@app.post("/api/seed-history")
def seed_diverse_history(db: Session = Depends(get_db)):
    """
    Generates 5 clearly different schedule variants and stores them as history entries:
      1. FCFS Baseline Heuristic        – greedy, highest makespan
      2. CP-SAT Fast (1s limit)         – quick solve, often suboptimal
      3. CP-SAT with M01 Breakdown      – forced rerouting on PCB machine
      4. CP-SAT with M03 Breakdown      – forced rerouting on Battery machine
      5. CP-SAT Full Optimal (10s)      – best possible makespan
    """
    jobs_db  = db.query(JobModel).all()
    ops_db   = db.query(OperationModel).all()
    macs_db  = db.query(MachineModel).all()

    jobs = [{"Job_ID": j.job_id, "Product_ID": j.product_id, "Quantity": j.quantity,
              "Priority": j.priority, "Release_Date": j.release_date, "Due_Date": j.due_date}
            for j in jobs_db]
    ops  = [{"Operation_ID": o.operation_id, "Job_ID": o.job_id,
              "Operation_Sequence": o.operation_sequence, "Machine_ID": o.machine_id,
              "Processing_Time": o.processing_time} for o in ops_db]
    macs = [{"Machine_ID": m.machine_id, "Machine_Name": m.machine_name,
              "Machine_Type": m.machine_type, "Availability_Status": m.availability_status}
            for m in macs_db]

    created = []

    # ── 1. FCFS Baseline ────────────────────────────────────────────────────────
    cal1 = CalendarEngine(); cal1.load_calendar_and_maintenance()
    fcfs = FCFSScheduler(jobs, ops, cal1)
    r1 = fcfs.solve()
    id1 = _save_schedule(db, r1["schedule"], r1["makespan"], "FCFS Heuristic Baseline (Greedy)")
    created.append({"id": id1, "makespan": r1["makespan"], "source": "FCFS Heuristic"})

    # ── 2. CP-SAT Fast – 1 s time limit (often suboptimal) ─────────────────────
    cal2 = CalendarEngine(); cal2.load_calendar_and_maintenance()
    cpsat_fast = CPSATScheduler(jobs, ops, macs, cal2, time_limit_seconds=1)
    r2 = cpsat_fast.solve()
    id2 = _save_schedule(db, r2["schedule"], r2["makespan"], "CP-SAT Quick Solve (1s limit)")
    created.append({"id": id2, "makespan": r2["makespan"], "source": "CP-SAT 1s"})

    # ── 3. CP-SAT – M01 PCB machine breakdown hrs 10-22 ─────────────────────────
    cal3 = CalendarEngine(); cal3.load_calendar_and_maintenance()
    cal3.forbidden_intervals.setdefault("M01", []).append((10, 22, "BREAKDOWN: PCB Machine Spindle Failure"))
    cpsat3 = CPSATScheduler(jobs, ops, macs, cal3, time_limit_seconds=5)
    r3 = cpsat3.solve()
    id3 = _save_schedule(db, r3["schedule"], r3["makespan"], "CP-SAT Re-plan (M01 PCB Breakdown hrs 10–22)")
    created.append({"id": id3, "makespan": r3["makespan"], "source": "CP-SAT M01 Breakdown"})

    # ── 4. CP-SAT – M03 Battery machine breakdown hrs 5-18 ──────────────────────
    cal4 = CalendarEngine(); cal4.load_calendar_and_maintenance()
    cal4.forbidden_intervals.setdefault("M03", []).append((5, 18, "BREAKDOWN: Battery Assembly Conveyor Jam"))
    cpsat4 = CPSATScheduler(jobs, ops, macs, cal4, time_limit_seconds=5)
    r4 = cpsat4.solve()
    id4 = _save_schedule(db, r4["schedule"], r4["makespan"], "CP-SAT Re-plan (M03 Battery Breakdown hrs 5–18)")
    created.append({"id": id4, "makespan": r4["makespan"], "source": "CP-SAT M03 Breakdown"})

    # ── 5. CP-SAT Full Optimal – 10 s ───────────────────────────────────────────
    cal5 = CalendarEngine(); cal5.load_calendar_and_maintenance()
    cpsat_opt = CPSATScheduler(jobs, ops, macs, cal5, time_limit_seconds=10)
    r5 = cpsat_opt.solve()
    id5 = _save_schedule(db, r5["schedule"], r5["makespan"], "CP-SAT Full Optimal (10s)")
    created.append({"id": id5, "makespan": r5["makespan"], "source": "CP-SAT Optimal"})

    makespans = [c["makespan"] for c in created]
    return {
        "message": f"Seeded {len(created)} diverse schedule variants into history.",
        "schedules_created": created,
        "makespan_range": {
            "min": min(makespans),
            "max": max(makespans),
            "spread_hrs": round(max(makespans) - min(makespans), 1)
        }
    }

@app.get("/api/results")
def get_full_results(db: Session = Depends(get_db)):
    jobs = get_jobs(db)
    macs = get_machines(db)
    ops = get_operations(db)
    cal_data = get_calendar(db)
    active_s = get_active_schedule(db)
    
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    demand_path = os.path.join(project_root, "data", "demand_history.csv")
    forecaster = DemandForecaster(demand_path)
    fc_res = forecaster.train_and_evaluate()
    fc_res["future_forecast"] = forecaster.predict_future_demand()
    
    cal_engine = CalendarEngine()
    cal_engine.load_calendar_and_maintenance()
    
    sim = SimPyDigitalTwin(active_s["schedule"], jobs, macs, cal_engine)
    sim_res = sim.run_simulation()
    
    ai_assistant = AIProductionAssistant(active_s["schedule"], jobs, macs, sim_res)
    insights = ai_assistant.generate_insights()
    
    all_schedules = list_schedules(db)
    
    return {
        "forecast": fc_res,
        "jobs": jobs,
        "machines": macs,
        "operations": ops,
        "calendar": cal_data,
        "active_schedule": active_s,
        "schedules": all_schedules,
        "simulation": sim_res,
        "ai_insights": insights
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.api.main:app", host="127.0.0.1", port=8000, reload=True)
