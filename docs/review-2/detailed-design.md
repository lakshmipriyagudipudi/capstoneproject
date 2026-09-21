# Review-2 Deliverable: Detailed Module Design Document

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** DD-R2-01  

---

## 1. Module Specifications

### 1.1 Preprocessing & Demand Forecasting (`backend/ml/demand_forecasting.py`)
- **Input:** `demand_history.csv`
- **Processing:** Missing value handling, date casting, feature generation (`DayOfWeek`, `Month`, `Lag_1_Demand`, `Rolling_7_Demand`, product one-hot encoding). 80/20 chronological time-aware train/test split.
- **Output:** Predicted demand dictionary, MAE, RMSE, R² scores for baseline vs. Random Forest.

### 1.2 Forecast-to-Job Generation (`backend/ml/job_generation.py`)
- **Input:** Predicted demand per product.
- **Processing:** Batch breakdown into discrete jobs with priorities (`High`, `Medium`, `Low`), release dates, due dates, and standard 3-operation sequential routing.
- **Output:** `jobs` list and `operations` list formatted for CP-SAT.

### 1.3 Calendar Engine (`backend/calendar/calendar_engine.py`)
- **Input:** `calendar.csv` & `maintenance.csv`
- **Processing:** Converts dates, shift times (09:00-17:00), lunch break times (13:00-14:00), non-working days (weekends), and maintenance events into integer hour offset forbidden intervals.
- **Output:** `{machine_id: [(start_hour, end_hour, reason)]}` interval map.

### 1.4 OR-Tools CP-SAT Scheduler (`backend/scheduling/cpsat_scheduler.py`)
- **Input:** Jobs, operations, machines, calendar forbidden intervals.
- **Processing:** Formulates decision variables `start_var`, `end_var`, `interval_var`. Adds precedence constraints $S_{j, k+1} \ge E_{j, k}$, machine non-overlap `AddNoOverlap`, forbidden interval blocking, and minimizes `makespan`.
- **Output:** Optimized schedule array `[{Job_ID, Operation_ID, Machine_ID, Start_Time, End_Time}]`.

### 1.5 Schedule Validator (`backend/validation/schedule_validator.py`)
- **Input:** Generated schedule array & calendar engine.
- **Processing:** Checks for negative times, machine overlaps, precedence errors, break/maintenance/off-shift overlaps.
- **Output:** `{"valid": True/False, "violations": [...], "makespan": float}`.

### 1.6 SimPy Digital Twin (`backend/simulation/simpy_simulation.py`)
- **Input:** Schedule array, jobs, machines.
- **Processing:** Spawns SimPy process per operation, requests `simpy.Resource` for machines, advances simulation clock, tracks busy and wait times.
- **Output:** `simulation_makespan`, `completed_jobs`, `delayed_jobs`, `machine_utilization`, `bottleneck_machine`.

### 1.7 Breakdown Re-Optimization Engine (`backend/scheduling/reoptimizer.py`)
- **Input:** Machine breakdown event (e.g. M02 breakdown at hour 15 for 10 hours).
- **Processing:** Appends breakdown interval to calendar engine forbidden intervals and re-runs CP-SAT.
- **Output:** Updated schedule, updated makespan, affected operations list.
