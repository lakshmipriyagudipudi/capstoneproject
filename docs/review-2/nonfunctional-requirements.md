# Review-2 Deliverable: Non-Functional Requirements Specification

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** NFR-R2-01  

---

## 1. Non-Functional Requirements Matrix

| ID | Category | Requirement | Measurement / Verification | Status |
| :--- | :--- | :--- | :--- | :---: |
| **NFR01** | Performance | Demand forecasting & CP-SAT scheduling must solve within 10 seconds. | CP-SAT solver completes demo instance in < 0.5s; total pipeline < 2s. | **VERIFIED** |
| **NFR02** | Reliability | Solver must strictly enforce hard constraints with zero overlap or calendar violations. | Schedule validator checks 0 violations across all generated schedules. | **VERIFIED** |
| **NFR03** | Usability | Dashboard must present clear, distinct sections for Overview, Demand, Jobs, Gantt, Calendar, Simulation, and Disruption. | React.js SPA dashboard with single-click tabs & disruption controls. | **VERIFIED** |
| **NFR04** | Maintainability | Modular code organization separating API, ML, scheduling, calendar, validation, and simulation. | Clear Python package directory structure under `/backend`. | **VERIFIED** |
| **NFR05** | Reproducibility | Results, data, and ML metrics must be deterministic across runs. | Fixed random seeds (`np.random.seed(42)`, `RandomForest(random_state=42)`). | **VERIFIED** |
| **NFR06** | Scalability | Capable of scaling from small demo datasets (6 jobs) to standard production datasets (12-20 jobs). | Flexible Pydantic/Pandas pipelines handling arbitrary batch sizes. | **VERIFIED** |
| **NFR07** | Data Validation | Input validation and type casting on CSV datasets and API request parameters. | Pandas schema checks & Pydantic request models in FastAPI. | **VERIFIED** |
| **NFR08** | Error Handling | API must handle missing files, infeasible scheduling states, or invalid disruptions gracefully. | HTTP exception handling & validator fallbacks. | **VERIFIED** |
