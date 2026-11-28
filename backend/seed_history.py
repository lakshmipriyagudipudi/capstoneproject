"""
Seed Diverse Schedule History
Clears all INACTIVE/DRAFT schedules and creates 5 variants with
genuinely different makespans and efficiencies:

  SCH-FCFS      – First-Come-First-Served greedy (worst makespan)
  SCH-CPSAT-1S  – CP-SAT stopped at 1 second (suboptimal)
  SCH-CPSAT-M01 – CP-SAT with M01 PCB machine down 10 hrs
  SCH-CPSAT-M03 – CP-SAT with M03 Battery machine down 14 hrs
  SCH-CPSAT-OPT – CP-SAT full 10-second optimal (best makespan)
"""
import sys, os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from datetime import datetime
from backend.database.db import SessionLocal
from backend.database.models import (
    JobModel, MachineModel, OperationModel,
    ProductionScheduleModel, ProductionScheduleOpModel
)
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler
from backend.scheduling.fcfs_scheduler import FCFSScheduler

db = SessionLocal()

# ── 1. Remove all non-ACTIVE schedules ──────────────────────────────────────
removed = db.query(ProductionScheduleModel).filter(
    ProductionScheduleModel.status != "ACTIVE"
).all()
for s in removed:
    db.query(ProductionScheduleOpModel).filter(
        ProductionScheduleOpModel.schedule_id == s.schedule_id
    ).delete()
    db.delete(s)
db.commit()
print(f"Removed {len(removed)} old non-ACTIVE schedules.")

# ── Load master data ─────────────────────────────────────────────────────────
jobs_db = db.query(JobModel).all()
ops_db  = db.query(OperationModel).all()
macs_db = db.query(MachineModel).all()

jobs = [{"Job_ID": j.job_id, "Product_ID": j.product_id, "Quantity": j.quantity,
          "Priority": j.priority, "Release_Date": j.release_date, "Due_Date": j.due_date}
        for j in jobs_db]
ops  = [{"Operation_ID": o.operation_id, "Job_ID": o.job_id,
          "Operation_Sequence": o.operation_sequence, "Machine_ID": o.machine_id,
          "Processing_Time": o.processing_time}
        for o in ops_db]
macs = [{"Machine_ID": m.machine_id, "Machine_Name": m.machine_name,
          "Machine_Type": m.machine_type, "Availability_Status": m.availability_status}
        for m in macs_db]


def save(schedule_list, makespan, source, status="DRAFT", sched_id=None):
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    if sched_id is None:
        count = db.query(ProductionScheduleModel).count() + 1
        sched_id = f"SCH-{datetime.now().strftime('%Y%m%d')}-V{count:02d}"
    new_sched = ProductionScheduleModel(
        schedule_id=sched_id, created_at=now_str, status=status,
        makespan=round(makespan, 1), source=source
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


results = []

# ── Variant 1: FCFS Heuristic (greedy – highest makespan) ───────────────────
print("Generating Variant 1: FCFS Baseline...")
cal = CalendarEngine(); cal.load_calendar_and_maintenance()
fcfs = FCFSScheduler(jobs, ops, cal)
r = fcfs.solve()
sid = save(r["schedule"], r["makespan"], "FCFS Heuristic Baseline (Greedy – No Optimization)", "DRAFT", "SCH-HIST-V1-FCFS")
results.append(("SCH-HIST-V1-FCFS", r["makespan"], "FCFS Baseline"))
print(f"  → makespan: {r['makespan']} hrs")

# ── Variant 2: CP-SAT 1-second time limit (early stop – suboptimal) ──────────
print("Generating Variant 2: CP-SAT Quick (1s)...")
cal = CalendarEngine(); cal.load_calendar_and_maintenance()
r = CPSATScheduler(jobs, ops, macs, cal, time_limit_seconds=1).solve()
sid = save(r["schedule"], r["makespan"], "CP-SAT Quick Solve – 1s Time Limit (Suboptimal)", "DRAFT", "SCH-HIST-V2-FAST")
results.append(("SCH-HIST-V2-FAST", r["makespan"], "CP-SAT 1s"))
print(f"  → makespan: {r['makespan']} hrs")

# ── Variant 3: CP-SAT with M01 breakdown hrs 9–22 (long PCB outage) ──────────
print("Generating Variant 3: CP-SAT + M01 Breakdown (13 hrs)...")
cal = CalendarEngine(); cal.load_calendar_and_maintenance()
cal.forbidden_intervals.setdefault("M01", []).append((9, 22, "BREAKDOWN: PCB Assembly Spindle Failure"))
# Merge
intervals = sorted(cal.forbidden_intervals["M01"], key=lambda x: x[0])
merged = []
for s, e, reason in intervals:
    if not merged or s > merged[-1][1]:
        merged.append([s, e, reason])
    else:
        merged[-1][1] = max(merged[-1][1], e)
cal.forbidden_intervals["M01"] = [(m[0], m[1], m[2]) for m in merged]
r = CPSATScheduler(jobs, ops, macs, cal, time_limit_seconds=5).solve()
sid = save(r["schedule"], r["makespan"], "CP-SAT Re-plan – M01 PCB Machine Breakdown (9–22h)", "DRAFT", "SCH-HIST-V3-M01")
results.append(("SCH-HIST-V3-M01", r["makespan"], "CP-SAT M01 Breakdown"))
print(f"  → makespan: {r['makespan']} hrs")

# ── Variant 4: CP-SAT with M03 breakdown hrs 5–19 (long battery outage) ──────
print("Generating Variant 4: CP-SAT + M03 Breakdown (14 hrs)...")
cal = CalendarEngine(); cal.load_calendar_and_maintenance()
cal.forbidden_intervals.setdefault("M03", []).append((5, 19, "BREAKDOWN: Battery Assembly Conveyor Jam"))
intervals = sorted(cal.forbidden_intervals["M03"], key=lambda x: x[0])
merged = []
for s, e, reason in intervals:
    if not merged or s > merged[-1][1]:
        merged.append([s, e, reason])
    else:
        merged[-1][1] = max(merged[-1][1], e)
cal.forbidden_intervals["M03"] = [(m[0], m[1], m[2]) for m in merged]
r = CPSATScheduler(jobs, ops, macs, cal, time_limit_seconds=5).solve()
sid = save(r["schedule"], r["makespan"], "CP-SAT Re-plan – M03 Battery Machine Breakdown (5–19h)", "DRAFT", "SCH-HIST-V4-M03")
results.append(("SCH-HIST-V4-M03", r["makespan"], "CP-SAT M03 Breakdown"))
print(f"  → makespan: {r['makespan']} hrs")

# ── Variant 5: CP-SAT Full Optimal 10s (best makespan) ───────────────────────
print("Generating Variant 5: CP-SAT Full Optimal (10s)...")
cal = CalendarEngine(); cal.load_calendar_and_maintenance()
r = CPSATScheduler(jobs, ops, macs, cal, time_limit_seconds=10).solve()
sid = save(r["schedule"], r["makespan"], "CP-SAT Full Optimal – 10s Solve (Best Solution)", "DRAFT", "SCH-HIST-V5-OPT")
results.append(("SCH-HIST-V5-OPT", r["makespan"], "CP-SAT Optimal"))
print(f"  → makespan: {r['makespan']} hrs")

db.close()

print("\n" + "="*55)
print("  SCHEDULE HISTORY SEEDED")
print("="*55)
makespans = [r[1] for r in results]
for sid, ms, label in sorted(results, key=lambda x: x[1]):
    marker = " ← BEST" if ms == min(makespans) else (" ← WORST" if ms == max(makespans) else "")
    print(f"  {sid:25s}  {ms:>7.1f} hrs  ({label}){marker}")
print(f"\n  Makespan spread: {max(makespans) - min(makespans):.1f} hrs")
print("="*55)
