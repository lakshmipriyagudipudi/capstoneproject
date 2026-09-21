# Review-2 Deliverable: Complete System Architecture

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** ARCH-R2-01  

---

## 1. High-Level Data & Processing Architecture

```
                    HISTORICAL DATA
                           │
                           ▼
                   DATA PREPROCESSING
                           │
                           ▼
                    DATASET SPLIT
                    /             \
                   /               \
             TRAINING DATA      TEST DATA
                   │                 │
                   ▼                 │
             RANDOM FOREST           │
                   │                 │
                   ▼                 │
             PREDICTED DEMAND        │
                   │                 │
                   └────────┬────────┘
                            ▼
                     JOB GENERATION
                            │
                            ▼
                   OR-TOOLS CP-SAT
                            │
          ┌─────────────────┼─────────────────┐
          │                 │                 │
         Jobs            Machines       Processing Times
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │
                       CALENDAR
                    /      |       \
                 Shifts  Breaks  Maintenance
                            │
                            ▼
                   OPTIMIZED SCHEDULE
                            │
                            ▼
                   SCHEDULE VALIDATION
                            │
                            ▼
                    SIMPY DIGITAL TWIN
                            │
                            ▼
                   SIMULATION RESULTS
                            │
                   ┌────────┴────────┐
                   │                 │
                 NORMAL          DISRUPTION
                   │                 │
                   ▼                 ▼
                RESULTS       MACHINE BREAKDOWN
                                     │
                                     ▼
                            OR-TOOLS CP-SAT
                              RE-OPTIMIZATION
                                     │
                                     ▼
                                NEW SCHEDULE
                                     │
                                     ▼
                                  RESULTS
                                     │
                                     ▼
                              REACT DASHBOARD
```

---

## 2. Layered Software Architecture

1. **Data Layer:** Synthetic CSV Datasets (`demand_history.csv`, `jobs.csv`, `operations.csv`, `machines.csv`, `calendar.csv`, `maintenance.csv`) stored in `/data` and `/data/demo`.
2. **Intelligence Layer:** Scikit-learn `DemandForecaster` performing 80/20 time-aware train/test split, feature engineering, and RF prediction.
3. **Optimisation Layer:** Google OR-Tools CP-SAT solver translating job routing, operation precedence, machine constraints, shift hours (09:00-17:00), lunch breaks (13:00-14:00), and maintenance blocks (MT001) into CP interval constraints minimizing makespan.
4. **Validation & Digital Twin Layer:** `ScheduleValidator` for feasibility assertion and `SimPyDigitalTwin` for discrete-event execution.
5. **API & Interface Layer:** FastAPI REST API backend (`backend/api/main.py`) and React.js dashboard (`frontend/src/App.jsx`).
