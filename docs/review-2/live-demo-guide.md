# Review-2 Deliverable: Live Demonstration Guide

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** DEMO-R2-01  
**Target Demo Duration:** 5–7 Minutes  

---

## 1. Step-by-Step Live Demonstration Script

### STEP 1: Opening the System (0:00 - 0:30)
- **Action:** Open React dashboard in browser at `http://localhost:3000`.
- **Script:** *"Good morning/afternoon respected evaluators. This is our AI-driven calendar-aware job-shop optimisation system for smart manufacturing with demand forecasting and digital twin simulation."*

### STEP 2: Historical Manufacturing Data & Dataset Split (0:30 - 1:15)
- **Action:** Click **"C. Dataset Split"** tab.
- **Script:** *"We begin with 1,074 historical production records. Because demand forecasting is a time-series problem, we implement a time-aware chronological 80/20 train/test split to eliminate future data leakage."*

### STEP 3: Demand Forecasting Comparison (1:15 - 2:15)
- **Action:** Click **"B. Demand Forecast"** tab.
- **Script:** *"We compare a Historical Lag-1 Baseline against our Scikit-Learn Random Forest Regressor. The Random Forest model reduces MAE from 7.8000 down to 1.6520 and achieves an R² score of 0.9836. It predicts future product demand as P01: 56 units, P02: 69 units, P03: 90 units."*

### STEP 4: Forecast-to-Job Generation (2:15 - 2:45)
- **Action:** Click **"D. Jobs"** tab.
- **Script:** *"The forecasted demand is automatically converted into 12 discrete manufacturing jobs with bill-of-materials operation sequences across workstations."*

### STEP 5: OR-Tools CP-SAT Schedule & Gantt Chart (2:45 - 3:45)
- **Action:** Click **"E. Gantt Schedule"** tab.
- **Script:** *"Our Google OR-Tools CP-SAT scheduler solves the job-shop problem to minimize total makespan to 83.0 hours while strictly respecting machine capacity, precedence, 09:00-17:00 shift hours, 13:00-14:00 lunch breaks, and maintenance blocks."*

### STEP 6: SimPy Digital Twin Simulation (3:45 - 4:45)
- **Action:** Click **"G. Simulation"** tab.
- **Script:** *"Our SimPy digital twin simulates the schedule in a virtual factory, measuring machine utilizations and identifying M03 as the bottleneck workstation."*

### STEP 7: Machine Breakdown Disruption & CP-SAT Re-Optimization (4:45 - 6:00)
- **Action:** Click **"H. Disruption & Re-opt"** tab. Click **"1. SIMULATE MACHINE BREAKDOWN"**, then click **"2. RUN CP-SAT RE-OPTIMIZE"**.
- **Script:** *"When an unscheduled breakdown occurs on M02, CP-SAT updates machine availability constraints and re-optimizes the remaining operations in real-time, producing a new feasible production schedule."*
