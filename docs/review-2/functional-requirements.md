# Review-2 Deliverable: Functional Requirements Specification

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** FR-R2-01  

---

## 1. Functional Requirements Matrix

| ID | Description | Priority | Implementation Module | Evidence / Test File | Status |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **FR01** | Load historical manufacturing data | High | `backend/data_generator.py` | `data/demand_history.csv` | **COMPLETED** |
| **FR02** | Validate input data integrity | High | `backend/data_generator.py` | `tests/test_data.py` | **COMPLETED** |
| **FR03** | Preprocess demand & generate lag/rolling features | High | `backend/ml/demand_forecasting.py` | `DemandForecaster.load_and_preprocess()` | **COMPLETED** |
| **FR04** | Perform time-aware 80/20 train/test dataset split | High | `backend/ml/demand_forecasting.py` | `docs/review-2/dataset-split.md` | **COMPLETED** |
| **FR05** | Evaluate Historical Lag-1 baseline forecast | High | `backend/ml/demand_forecasting.py` | `docs/review-2/baseline-metrics.md` | **COMPLETED** |
| **FR06** | Train Scikit-learn RandomForestRegressor model | High | `backend/ml/demand_forecasting.py` | `tests/test_forecasting.py` | **COMPLETED** |
| **FR07** | Predict future product demand (MAE, RMSE, R²) | High | `backend/ml/demand_forecasting.py` | `DemandForecaster.predict_future_demand()` | **COMPLETED** |
| **FR08** | Convert predicted demand into discrete jobs & operations | High | `backend/ml/job_generation.py` | `tests/test_job_generation.py` | **COMPLETED** |
| **FR09** | Model 4-6 manufacturing machines & capacities | High | `data/machines.csv` | `tests/test_data.py` | **COMPLETED** |
| **FR10** | Model sequential operation precedence (Op1 -> Op2 -> Op3) | High | `backend/scheduling/cpsat_scheduler.py` | `tests/test_scheduler.py` | **COMPLETED** |
| **FR11** | Enforce working shifts (09:00–17:00) | High | `backend/calendar/calendar_engine.py` | `tests/test_calendar.py` | **COMPLETED** |
| **FR12** | Enforce lunch break avoidance (13:00–14:00) | High | `backend/calendar/calendar_engine.py` | `tests/test_calendar.py` | **COMPLETED** |
| **FR13** | Enforce scheduled maintenance blocks (MT001 on M02) | High | `backend/calendar/calendar_engine.py` | `tests/test_calendar.py` | **COMPLETED** |
| **FR14** | Enforce non-working weekend days | High | `backend/calendar/calendar_engine.py` | `tests/test_calendar.py` | **COMPLETED** |
| **FR15** | Generate schedule minimizing makespan using Google OR-Tools CP-SAT | High | `backend/scheduling/cpsat_scheduler.py` | `tests/test_scheduler.py` | **COMPLETED** |
| **FR16** | Validate schedule feasibility independently | High | `backend/validation/schedule_validator.py` | `tests/test_validation.py` | **COMPLETED** |
| **FR17** | Run SimPy event-driven digital twin simulation | High | `backend/simulation/simpy_simulation.py` | `tests/test_simulation.py` | **COMPLETED** |
| **FR18** | Measure machine utilization, waiting time & bottleneck machine | High | `backend/simulation/simpy_simulation.py` | `SimPyDigitalTwin.run_simulation()` | **COMPLETED** |
| **FR19** | Inject machine breakdown disruption event | High | `backend/scheduling/reoptimizer.py` | `ScheduleReoptimizer.simulate_breakdown()` | **COMPLETED** |
| **FR20** | Dynamically re-optimize schedule using CP-SAT on breakdown | High | `backend/scheduling/reoptimizer.py` | `tests/test_reoptimization.py` | **COMPLETED** |
| **FR21** | Serve REST API endpoints via FastAPI | High | `backend/api/main.py` | `http://127.0.0.1:8000/docs` | **COMPLETED** |
| **FR22** | Render interactive React.js dashboard | High | `frontend/src/App.jsx` | `http://localhost:3000` | **COMPLETED** |
