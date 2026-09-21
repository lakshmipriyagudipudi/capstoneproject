# Review-2 Deliverable: Individual Defence & Viva Preparation Guide

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** VIVA-R2-01  

---

## Member Responsibilities & Viva Q&A

---

### MEMBER 1 — SCHEDULING & OR-TOOLS OPTIMISATION

#### Q1: What is job-shop scheduling?
**Answer:** Job-shop scheduling is an NP-hard combinatorial optimization problem where a set of jobs must be processed on a set of machines in a specific sequence, subject to machine capacity and operation precedence constraints.

#### Q2: What is Google OR-Tools CP-SAT?
**Answer:** CP-SAT is Google's Constraint Programming solver based on Satisfiability (SAT) techniques. It uses domain reduction, constraint propagation, and lazy clause generation to find optimal solutions efficiently.

#### Q3: What is makespan?
**Answer:** Makespan ($C_{max}$) is the total elapsed time from the start of the first operation until the completion of the final operation across all machines.

#### Q4: How are calendar constraints (shifts, breaks, maintenance) enforced in CP-SAT?
**Answer:** We represent time as discrete hourly offsets. For forbidden periods (off-shift hours 17:00-09:00, lunch break 13:00-14:00, maintenance MT001), we create fixed interval variables in CP-SAT and add them to each machine's interval list passed to `model.AddNoOverlap()`.

#### Q5: How does re-optimization work during a machine breakdown?
**Answer:** When machine M02 breaks down, its unavailable window is appended to the CalendarEngine's forbidden intervals. CP-SAT is re-invoked with the updated constraints to generate a new feasible schedule for remaining operations.

---

### MEMBER 2 — MACHINE LEARNING & DEMAND FORECASTING

#### Q1: Why use Random Forest Regressor for demand forecasting?
**Answer:** Random Forest is an ensemble of decision trees using bagging. It excels at capturing non-linear relationships, day-of-week seasonality, and trend features in tabular manufacturing data without overfitting or requiring massive datasets like deep learning.

#### Q2: Why use a time-aware train/test split?
**Answer:** Standard random shuffling introduces future data leakage into lag and rolling features. A time-aware split trains the model strictly on past observations (first 80%) and tests on future observations (last 20%).

#### Q3: What are MAE, RMSE, and R² score?
**Answer:**
- **MAE (Mean Absolute Error):** Average magnitude of errors in predicted demand units (1.6520 for RF vs 7.8000 for Baseline).
- **RMSE (Root Mean Squared Error):** Square root of average squared errors, penalizing larger deviations (2.0499 for RF).
- **R² Score:** Proportion of variance in demand explained by the model (0.9836 for RF vs 0.6042 for Baseline).

#### Q4: How is predicted demand converted into manufacturing jobs?
**Answer:** The forecasted demand (e.g. P01: 56 units) is divided into batch sizes (20 units/job), creating discrete Job objects (J001, J002) with priorities, release dates, due dates, and standard 3-operation routings.

---

### MEMBER 3 — SIMULATION & DIGITAL TWIN

#### Q1: What is a digital twin in this project?
**Answer:** Our digital twin is a discrete-event simulation model implemented in SimPy that virtually replicates the physical factory floor execution of the CP-SAT schedule.

#### Q2: Why SimPy?
**Answer:** SimPy provides a process-based discrete-event simulation framework in Python where machines are modeled as `simpy.Resource` objects, capturing dynamic queuing, waiting times, and resource contention.

#### Q3: How is machine utilization calculated?
**Answer:** Machine utilization is calculated as:
$$\text{Utilization (\%)} = \left(\frac{\text{Total Machine Busy Hours}}{\text{Total Simulation Makespan}}\right) \times 100$$

#### Q4: What is a bottleneck machine?
**Answer:** The bottleneck machine is the workstation with the highest utilization percentage that constrains overall throughput (identified as M03 in our simulation).

---

### MEMBER 4 — FULL STACK & SYSTEM INTEGRATION

#### Q1: What is the backend architecture?
**Answer:** The backend is built using Python 3.10 and FastAPI, exposing asynchronous REST endpoints (`/api/forecast`, `/api/schedule`, `/api/simulate`, `/api/reoptimize`) with CORS support and Pydantic schema validation.

#### Q2: How does the React dashboard visualize the schedule?
**Answer:** The React dashboard receives the JSON schedule array from FastAPI and dynamically computes horizontal bar positions and widths proportional to operation start times and durations across machine rows.

#### Q3: How are automated unit and integration tests structured?
**Answer:** We use pytest to run 10 unit test modules covering data loading, dataset split, baseline metrics, forecasting, job generation, CP-SAT scheduling, calendar engine, schedule validation, SimPy simulation, and breakdown re-optimization, plus 1 end-to-end integration test.
