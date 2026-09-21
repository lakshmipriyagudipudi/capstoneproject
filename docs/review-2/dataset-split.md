# Review-2 Deliverable: Time-Aware Dataset Split Report

**System:** AI-Driven Calendar-Aware Job-Shop Optimisation System  
**Module:** Demand Forecasting Preprocessing & Split  

---

## 1. Dataset Overview

Because manufacturing demand forecasting is a time-series problem, standard random shuffling of samples would introduce future data leakage into training features. A **time-aware chronological dataset split** was implemented.

---

## 2. Dataset Split Statistics

| Metric | Value |
| :--- | :--- |
| **Total Records** | 1,074 observations |
| **Training Records** | 859 observations (80%) |
| **Testing Records** | 215 observations (20%) |
| **Training Date Range** | 2025-01-08 to 2025-10-21 |
| **Testing Date Range** | 2025-10-21 to 2025-12-31 |
| **Split Method** | Chronological Time-Aware Train/Test Split |
| **Data Leakage Prevention** | Lags & rolling features computed strictly within historical sequence |

---

## 3. Justification

The 80/20 chronological split ensures that the Random Forest model is trained strictly on past manufacturing operations and evaluated on subsequent future periods, mimicking actual smart manufacturing deployment scenarios.
