# Review-2 Deliverable: Test Execution Report

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** TR-R2-01  

---

## 1. Test Execution Summary

| Test ID | Scenario | Expected Result | Actual Measured Result | Status |
| :--- | :--- | :--- | :--- | :---: |
| **TC01** | Dataset Loading | All 6 CSV files load with correct columns | 6 files verified in `/data` and `/data/demo` | **PASS** |
| **TC02** | Dataset Split | Chronological 80/20 train/test split | 859 train recs (80%), 215 test recs (20%) | **PASS** |
| **TC03** | Baseline Forecast | Lag-1 demand prediction evaluation | MAE: 7.8000, RMSE: 10.0670, R²: 0.6042 | **PASS** |
| **TC04** | Random Forest Forecast| RandomForestRegressor training & evaluation | MAE: 1.6520, RMSE: 2.0499, R²: 0.9836 | **PASS** |
| **TC05** | Job Generation | Convert forecast to discrete jobs & ops | 12 jobs and 36 sequential operations generated | **PASS** |
| **TC06** | CP-SAT Scheduling | Minimize makespan with calendar constraints | Status: OPTIMAL, Makespan: 83.0 hours | **PASS** |
| **TC07** | Operation Precedence | Op2 starts strictly after Op1 completes | $E_{Op1} \le S_{Op2}$ verified for all jobs | **PASS** |
| **TC08** | Machine Non-Overlap | No two operations run on same machine at once | Zero overlapping machine intervals | **PASS** |
| **TC09** | Break Avoidance | No operations scheduled during 13:00-14:00 | 0 operations active during lunch break | **PASS** |
| **TC10** | Maintenance Avoidance | No operations during MT001 on M02 (15:00-16:00)| M02 unassigned during maintenance window | **PASS** |
| **TC11** | Non-Working Days | No operations scheduled on weekends | 0 operations scheduled on Sat/Sun | **PASS** |
| **TC12** | Schedule Validation | Independent ScheduleValidator check | Valid: True, Violations: [] | **PASS** |
| **TC13** | SimPy Simulation | SimPy digital twin simulation execution | Completed: 12 jobs, Bottleneck: M03 | **PASS** |
| **TC14** | Machine Breakdown | Breakdown event injection on M02 (15h-25h) | Event recorded, forbidden interval appended | **PASS** |
| **TC15** | CP-SAT Re-Optimization| CP-SAT re-solve under breakdown constraint | New Schedule generated, Makespan: 83.0h | **PASS** |
| **TC16** | End-to-End Pipeline | Full execution from history to breakdown re-opt | Complete pipeline runs seamlessly | **PASS** |
