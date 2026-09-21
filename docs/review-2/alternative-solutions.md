# Review-2 Deliverable: Alternative Solutions Analysis

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** ALT-R2-01  

---

## 1. Demand Forecasting Alternatives

| Technique | Basic Concept | Advantages | Limitations | Computational Complexity | Project Suitability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Historical Average** | Mean of past demand observations. | Simple, zero training time. | Ignores trends, seasonality, & product features. | $O(N)$ | Low (Used as naive baseline) |
| **Linear Regression** | Fitting linear plane to features. | Interpretable, fast. | Fails on complex non-linear relationships. | $O(P^2 N + P^3)$ | Moderate |
| **Random Forest Regressor (Selected)** | Ensemble of decision trees with bagging. | Handles non-linearities, robust against noise, no scaling required. | Requires hyperparameter selection. | $O(M \cdot N \log N \cdot P)$ | **High (Optimal for Tabular Data)** |
| **LSTM (Deep Learning)** | Recurrent Neural Network with memory cells. | Captures deep temporal sequences. | Requires huge training data, long training, black-box. | Very High | Low for Review-2 Scope |

---

## 2. Scheduling Alternatives

| Technique | Basic Concept | Advantages | Limitations | Constraint Handling | Project Suitability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FCFS (First-Come-First-Served)** | Priority rule scheduling. | Extremely fast, simple. | High makespan, poor machine utilization. | Poor | Low (Used as heuristic baseline) |
| **Genetic Algorithms (GA)** | Meta-heuristic evolutionary search. | Handles unstructured search spaces. | No mathematical proof of optimality, tuning sensitive. | Penalty-based | Moderate |
| **Google OR-Tools CP-SAT (Selected)** | Constraint Programming using SAT technology. | Exact/Optimal solutions, explicit constraint bounds, fast propagation. | Model size scales with interval granularity. | **Exact Hard Constraints** | **High (Optimal for Job-Shop)** |

---

## 3. Simulation Alternatives

| Technique | Basic Concept | Advantages | Limitations | Project Suitability |
| :--- | :--- | :--- | :--- | :--- |
| **Static Validation** | Checking time window overlaps mathematically. | Instant calculation. | Cannot capture dynamic event interactions or queuing. | Moderate |
| **SimPy Digital Twin (Selected)** | Process-based discrete-event simulation framework. | Models resource contention, dynamic delays, queue times, and utilization accurately. | Requires event process definition. | **High (Optimal for Virtual Factory)** |
