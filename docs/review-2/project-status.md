# Capstone Project Status - Review-2 Evaluation

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Domain:** Smart Manufacturing / Industrial AI  
**Technical Domain:** Computational Intelligence and Optimisation  

---

## 1. Executive Summary

As of Phase 0 inspection, the project repository is being initialized for Review-2 evaluation. The core architecture has been defined to fulfill all 5 Review-2 evaluation criteria.

---

## 2. Objective-1 Definition

**Official Review-2 Working Objective:**
> *"Develop and validate a calendar-aware job-shop scheduling system capable of generating feasible production schedules while considering machine availability, processing times, deadlines, shifts, breaks, holidays and maintenance."*

---

## 3. Existing Functionality
- **Environment Setup:** Python 3.10 environment with OR-Tools, SimPy, Scikit-learn, Pandas, NumPy, FastAPI, Pytest, Uvicorn, and SQLAlchemy. Node.js & npm available for React frontend.

---

## 4. Missing / In-Progress Functionality
- Synthetic Manufacturing Dataset generation (`jobs.csv`, `operations.csv`, `machines.csv`, `calendar.csv`, `maintenance.csv`, `demand_history.csv`).
- Data Preprocessing & Time-Aware Dataset Split module.
- Baseline Demand Forecast & Random Forest demand forecasting module.
- Job generation module mapping forecast to jobs.
- Calendar constraint engine handling shifts, breaks, holidays, maintenance.
- Baseline FCFS Scheduler & Google OR-Tools CP-SAT Calendar-Aware Scheduler.
- Independent Schedule Validator module.
- SimPy Digital Twin Simulation engine.
- Machine Breakdown Disruption & Re-Optimization engine.
- FastAPI REST backend API.
- React.js interactive evaluation dashboard with Gantt chart visualization.
- Complete pytest unit and integration test suite.
- Review-2 documentation suite (18 document files).

---

## 5. Required Review-2 Work & Implementation Plan
1. Generate realistic, reproducible datasets in `/data/` and `/data/demo/`.
2. Implement backend ML, Calendar, Scheduling, Validation, Simulation, and Disruption modules.
3. Build FastAPI REST endpoints with SQLite database persistence.
4. Construct React.js dashboard for live demonstration.
5. Create pytest suite and run unit and integration verification.
6. Generate complete documentation suite under `/docs/review-2/`.
