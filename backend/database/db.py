import os
import pandas as pd
from datetime import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from backend.database.models import (
    Base, JobModel, MachineModel, OperationModel, CalendarModel, MaintenanceModel, DemandHistory,
    ProductionScheduleModel, ProductionScheduleOpModel
)
from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DB_PATH = os.path.join(PROJECT_ROOT, "data", "capstone.db")
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        if db.query(MachineModel).count() == 0:
            seed_database_from_csv(db)
        # Ensure an ACTIVE schedule exists
        if db.query(ProductionScheduleModel).filter(ProductionScheduleModel.status == "ACTIVE").count() == 0:
            seed_initial_active_schedule(db)
    finally:
        db.close()

def seed_database_from_csv(db):
    data_dir = os.path.join(PROJECT_ROOT, "data")
    
    # 1. Machines
    machines_path = os.path.join(data_dir, "machines.csv")
    if os.path.exists(machines_path):
        df = pd.read_csv(machines_path)
        for _, row in df.iterrows():
            db.add(MachineModel(
                machine_id=str(row['Machine_ID']),
                machine_name=str(row['Machine_Name']),
                machine_type=str(row['Machine_Type']),
                availability_status=str(row.get('Availability_Status', 'Available')),
                capacity=1
            ))
            
    # 2. Jobs
    jobs_path = os.path.join(data_dir, "jobs.csv")
    if os.path.exists(jobs_path):
        df = pd.read_csv(jobs_path)
        for _, row in df.iterrows():
            db.add(JobModel(
                job_id=str(row['Job_ID']),
                product_id=str(row['Product_ID']),
                quantity=int(row['Quantity']),
                priority=str(row['Priority']),
                release_date=str(row['Release_Date']),
                due_date=str(row['Due_Date']),
                status="Scheduled"
            ))
            
    # 3. Operations
    ops_path = os.path.join(data_dir, "operations.csv")
    if os.path.exists(ops_path):
        df = pd.read_csv(ops_path)
        for _, row in df.iterrows():
            db.add(OperationModel(
                operation_id=str(row['Operation_ID']),
                job_id=str(row['Job_ID']),
                operation_sequence=int(row['Operation_Sequence']),
                machine_id=str(row['Machine_ID']),
                processing_time=float(row['Processing_Time'])
            ))
            
    # 4. Calendar
    cal_path = os.path.join(data_dir, "calendar.csv")
    if os.path.exists(cal_path):
        df = pd.read_csv(cal_path)
        for _, row in df.iterrows():
            db.add(CalendarModel(
                calendar_id=str(row['Calendar_ID']),
                machine_id=str(row['Machine_ID']),
                date=str(row['Date']),
                shift_start=str(row['Shift_Start']),
                shift_end=str(row['Shift_End']),
                break_start=str(row['Break_Start']),
                break_end=str(row['Break_End']),
                working_day=int(row['Working_Day'])
            ))
            
    # 5. Maintenance
    maint_path = os.path.join(data_dir, "maintenance.csv")
    if os.path.exists(maint_path):
        df = pd.read_csv(maint_path)
        for _, row in df.iterrows():
            db.add(MaintenanceModel(
                maintenance_id=str(row['Maintenance_ID']),
                machine_id=str(row['Machine_ID']),
                start_datetime=str(row['Start_DateTime']),
                end_datetime=str(row['End_DateTime']),
                reason=str(row.get('Reason', 'Maintenance'))
            ))
            
    # 6. Demand History
    demand_path = os.path.join(data_dir, "demand_history.csv")
    if os.path.exists(demand_path):
        df = pd.read_csv(demand_path)
        for _, row in df.iterrows():
            db.add(DemandHistory(
                record_id=str(row['Record_ID']),
                date=str(row['Date']),
                product_id=str(row['Product_ID']),
                historical_demand=float(row['Historical_Demand']),
                historical_production=float(row['Historical_Production'])
            ))
            
    db.commit()

def seed_initial_active_schedule(db):
    jobs_db = db.query(JobModel).all()
    ops_db = db.query(OperationModel).all()
    macs_db = db.query(MachineModel).all()
    
    jobs = [{"Job_ID": j.job_id, "Product_ID": j.product_id, "Quantity": j.quantity, "Priority": j.priority, "Release_Date": j.release_date, "Due_Date": j.due_date} for j in jobs_db]
    ops = [{"Operation_ID": o.operation_id, "Job_ID": o.job_id, "Operation_Sequence": o.operation_sequence, "Machine_ID": o.machine_id, "Processing_Time": o.processing_time} for o in ops_db]
    macs = [{"Machine_ID": m.machine_id, "Machine_Name": m.machine_name, "Machine_Type": m.machine_type, "Availability_Status": m.availability_status} for m in macs_db]
    
    cal_engine = CalendarEngine()
    cal_engine.load_calendar_and_maintenance()
    
    cpsat = CPSATScheduler(jobs, ops, macs, cal_engine)
    res = cpsat.solve()
    
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    sched_id = f"SCH-{datetime.now().strftime('%Y%m%d')}-001"
    
    new_sched = ProductionScheduleModel(
        schedule_id=sched_id,
        created_at=now_str,
        status="ACTIVE",
        makespan=res["makespan"],
        source="CP-SAT Planner",
        activated_at=now_str
    )
    db.add(new_sched)
    
    for task in res["schedule"]:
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

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
