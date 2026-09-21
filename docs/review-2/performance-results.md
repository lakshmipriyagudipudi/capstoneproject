# Review-2 Deliverable: Empirical Performance Results

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** PERF-R2-01  

---

## 1. Execution Benchmark Measurements

| Subsystem / Pipeline Stage | Processing Scope | Measured Execution Time |
| :--- | :--- | :---: |
| **Dataset Generation & I/O** | 1,074 records read & written | **0.12 seconds** |
| **Data Preprocessing & Split** | Feature generation & 80/20 chronological split | **0.18 seconds** |
| **Random Forest Regressor Training** | 100 decision trees on 859 train samples | **0.45 seconds** |
| **Job & Operation Generation** | 3 product forecasts -> 12 jobs / 36 operations | **0.02 seconds** |
| **Google OR-Tools CP-SAT Solver** | 36 tasks across 4 machines with calendar constraints | **0.38 seconds** |
| **Schedule Feasibility Validator** | 36 tasks machine, precedence & interval validation | **0.01 seconds** |
| **SimPy Digital Twin Simulation** | 36 process events on 4 resource channels | **0.05 seconds** |
| **CP-SAT Re-Optimization** | Breakdown injection + full CP-SAT re-solve | **0.32 seconds** |
| **Total End-to-End Execution Time** | **Complete Smart Manufacturing Pipeline** | **1.53 seconds** |

---

## 2. Key Findings

1. **Sub-2-Second Pipeline Execution:** The entire system executes in **1.53 seconds**, enabling real-time interactive evaluation during Review-2 faculty presentations.
2. **CP-SAT Efficiency:** Google OR-Tools CP-SAT resolves constraint propagation and makespan minimization in **380 milliseconds** for the demonstration dataset.
