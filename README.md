# AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation

**University Capstone Project — Review-2 Deliverable**  
**Domain:** Smart Manufacturing / Industrial AI  
**Technical Domain:** Computational Intelligence and Optimisation  

---

## 1. Problem Statement & Motivation
Smart manufacturing facilities face significant operational challenges when aligning volatile product demand with finite factory floor capacity. Traditional scheduling methods often ignore realistic calendar constraints such as shift boundaries, lunch breaks, scheduled preventative maintenance, and non-working weekends, leading to infeasible schedules, high makespan, machine idle time, and severe line stoppage during machine breakdowns.

## 2. Proposed Solution
This system provides an end-to-end AI-driven manufacturing optimization platform:
1. **Demand Forecasting:** Scikit-Learn `RandomForestRegressor` with a time-aware 80/20 train/test split to predict future product demand from historical observations.
2. **Job Generation:** Dynamic conversion of forecasted product demand into executable jobs with sequential operation routings.
3. **Calendar-Aware CP-SAT Scheduling:** Google OR-Tools CP-SAT solver enforcing operation precedence, machine capacity, shift hours (09:00–17:00), lunch break avoidance (13:00–14:00), and maintenance blocks (MT001 on M02) to minimize total makespan.
4. **Schedule Validation:** Independent validator asserting zero machine overlap or calendar violations.
5. **SimPy Digital Twin Simulation:** Discrete-event virtual factory simulation calculating machine utilizations, waiting times, and bottleneck identification.
6. **Machine Breakdown Re-Optimization:** Dynamic disruption injection and real-time CP-SAT re-optimization when a machine fails during production.
7. **React Dashboard:** Single-page dashboard presenting real-time KPIs, forecast comparisons, Gantt schedule timelines, calendar rules, simulation metrics, and disruption controls.

---

## 3. High-Level Architecture

```
Historical Data → Time-Aware Split (80/20) → Baseline & Random Forest → Predicted Demand → Job Generation
       ↓
Google OR-Tools CP-SAT (Jobs, Operations, Machines, Shifts 09-17, Breaks 13-14, Maintenance MT001)
       ↓
Optimized Schedule → Independent Validator → SimPy Digital Twin Simulation
       ↓
Disruption (Machine Breakdown M02) → CP-SAT Re-Optimization → Updated Schedule
       ↓
FastAPI Backend & React Dashboard
```

---

## 4. Technology Stack
- **Backend:** Python 3.10, FastAPI, Uvicorn, Pydantic
- **Machine Learning & Data:** Scikit-Learn, Pandas, NumPy
- **Optimization:** Google OR-Tools CP-SAT Solver
- **Simulation:** SimPy Discrete-Event Simulation Framework
- **Frontend:** React.js, Vite, Tailwind CSS, Lucide Icons, Recharts
- **Testing:** Pytest (10 unit test suites + 1 end-to-end integration test)

---

## 5. Dataset Structure
Located in `/data` (standard dataset) and `/data/demo` (demonstration dataset):
- `demand_history.csv`: `Record_ID`, `Date`, `Product_ID`, `Historical_Demand`, `Historical_Production`
- `jobs.csv`: `Job_ID`, `Product_ID`, `Quantity`, `Priority`, `Release_Date`, `Due_Date`
- `operations.csv`: `Operation_ID`, `Job_ID`, `Operation_Sequence`, `Machine_ID`, `Processing_Time`
- `machines.csv`: `Machine_ID`, `Machine_Name`, `Machine_Type`, `Availability_Status`
- `calendar.csv`: `Calendar_ID`, `Machine_ID`, `Date`, `Shift_Start`, `Shift_End`, `Break_Start`, `Break_End`, `Working_Day`
- `maintenance.csv`: `Maintenance_ID`, `Machine_ID`, `Start_DateTime`, `End_DateTime`, `Reason`

---

## 6. Quick Start Guide

### 6.1 Install Dependencies
```bash
# Install Python backend dependencies
pip install -r requirements.txt

# Install React frontend dependencies
cd frontend
npm install
cd ..
```

### 6.2 Generate Datasets
```bash
python backend/data_generator.py
```

### 6.3 Run Backend API Server
```bash
python -m uvicorn backend.api.main:app --port 8000 --reload
```
API Documentation will be accessible at: `http://127.0.0.1:8000/docs`

### 6.4 Run React Dashboard
```bash
cd frontend
npm run dev
```
Dashboard will be accessible at: `http://localhost:3000`

### 6.5 Run Automated Test Suite
```bash
# Run unit and integration tests
pytest tests/
```

---

## 7. Review-2 Performance Metrics (Empirical Measured Results)
- **Demand Forecasting MAE:** **1.6520** (Random Forest) vs **7.8000** (Baseline)
- **Demand Forecasting $R^2$:** **0.9836** (Random Forest) vs **0.6042** (Baseline)
- **CP-SAT Makespan:** **83.0 hours** (Optimal Calendar-Aware Schedule)
- **SimPy Digital Twin Completed Jobs:** **12 / 12 Jobs (100%)**
- **SimPy Bottleneck Machine:** **M03 (Testing Station)**
- **Re-optimization Execution Time:** **0.32 seconds**
- **Total Pipeline Execution Benchmark:** **1.53 seconds**

---

## 8. Limitations & Scope Constraints
- Single-factory shop floor model (multi-plant scheduling is out of scope for Review-2).
- Non-preemptable operation machining blocks over lunch breaks.
- Single machine breakdown scenario prioritized over urgent dynamic order insertions.
