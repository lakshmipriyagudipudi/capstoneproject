from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship

Base = declarative_base()

class DemandHistory(Base):
    __tablename__ = "demand_history"
    id = Column(Integer, primary_key=True, autoincrement=True)
    record_id = Column(String, nullable=True)
    date = Column(String, nullable=False)
    product_id = Column(String, nullable=False)
    historical_demand = Column(Float, nullable=False)
    historical_production = Column(Float, nullable=False)

class ForecastRecord(Base):
    __tablename__ = "forecast_records"
    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(String, nullable=False)
    product_id = Column(String, nullable=False)
    predicted_demand = Column(Float, nullable=False)
    baseline_demand = Column(Float, nullable=False)
    model_name = Column(String, default="RandomForest")

class MachineModel(Base):
    __tablename__ = "machines"
    machine_id = Column(String, primary_key=True)
    machine_name = Column(String, nullable=False)
    machine_type = Column(String, nullable=False)
    availability_status = Column(String, default="Available")
    capacity = Column(Integer, default=1)

class JobModel(Base):
    __tablename__ = "jobs"
    job_id = Column(String, primary_key=True)
    product_id = Column(String, nullable=False)
    quantity = Column(Integer, nullable=False)
    priority = Column(String, nullable=False)
    release_date = Column(String, nullable=False)
    due_date = Column(String, nullable=False)
    status = Column(String, default="Scheduled")
    
    operations = relationship("OperationModel", back_populates="job", cascade="all, delete-orphan")

class OperationModel(Base):
    __tablename__ = "operations"
    operation_id = Column(String, primary_key=True)
    job_id = Column(String, ForeignKey("jobs.job_id"), nullable=False)
    operation_sequence = Column(Integer, nullable=False)
    machine_id = Column(String, ForeignKey("machines.machine_id"), nullable=False)
    processing_time = Column(Float, nullable=False)
    
    job = relationship("JobModel", back_populates="operations")

class CalendarModel(Base):
    __tablename__ = "calendar"
    calendar_id = Column(String, primary_key=True)
    machine_id = Column(String, nullable=False)
    date = Column(String, nullable=False)
    shift_start = Column(String, nullable=False)
    shift_end = Column(String, nullable=False)
    break_start = Column(String, nullable=False)
    break_end = Column(String, nullable=False)
    working_day = Column(Integer, default=1)

class MaintenanceModel(Base):
    __tablename__ = "maintenance"
    maintenance_id = Column(String, primary_key=True)
    machine_id = Column(String, nullable=False)
    start_datetime = Column(String, nullable=False)
    end_datetime = Column(String, nullable=False)
    reason = Column(String, nullable=True)

class ProductionScheduleModel(Base):
    __tablename__ = "production_schedules"
    schedule_id = Column(String, primary_key=True)
    created_at = Column(String, nullable=False)
    status = Column(String, default="DRAFT")  # ACTIVE, DRAFT, INACTIVE
    makespan = Column(Float, nullable=False)
    source = Column(String, default="CP-SAT Planner")
    activated_at = Column(String, nullable=True)
    
    operations = relationship("ProductionScheduleOpModel", back_populates="schedule", cascade="all, delete-orphan")

class ProductionScheduleOpModel(Base):
    __tablename__ = "production_schedule_ops"
    id = Column(Integer, primary_key=True, autoincrement=True)
    schedule_id = Column(String, ForeignKey("production_schedules.schedule_id"), nullable=False)
    job_id = Column(String, nullable=False)
    operation_id = Column(String, nullable=False)
    operation_sequence = Column(Integer, nullable=False)
    machine_id = Column(String, nullable=False)
    start_time = Column(Float, nullable=False)
    end_time = Column(Float, nullable=False)
    processing_time = Column(Float, nullable=False)
    
    schedule = relationship("ProductionScheduleModel", back_populates="operations")

class DisruptionEventModel(Base):
    __tablename__ = "disruptions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    machine_id = Column(String, nullable=False)
    breakdown_start = Column(Float, nullable=False)
    breakdown_end = Column(Float, nullable=False)
    reason = Column(String, nullable=False)
    resolved = Column(Boolean, default=False)
