# Review-2 Deliverable: Baseline Forecast vs. Random Forest Comparison

**System:** AI-Driven Calendar-Aware Job-Shop Optimisation System  
**Evaluation Target:** Product Demand Forecasting Performance  

---

## 1. Overview

To evaluate the predictive quality of the `RandomForestRegressor`, a **Historical Lag-1 Baseline Model** (using the previous period's demand as the forecast) was established and evaluated on the identical 20% test dataset.

---

## 2. Empirical Performance Metrics

| Model | MAE (Mean Absolute Error) | RMSE (Root Mean Squared Error) | R² Score |
| :--- | :---: | :---: | :---: |
| **Historical Lag-1 Baseline** | 7.8000 | 10.0670 | 0.6042 |
| **Random Forest Regressor** | **1.6520** | **2.0499** | **0.9836** |

---

## 3. Findings & Analysis

1. **MAE Reduction:** Random Forest achieved a **78.8% reduction** in Mean Absolute Error compared to the baseline model (from 7.8000 units to 1.6520 units).
2. **Variance Explanation:** Random Forest achieved an **$R^2$ score of 0.9836**, demonstrating high fidelity in capturing non-linear trends, day-of-week seasonality, and product-specific variations.
3. **Reproducibility:** All metrics are derived from deterministic synthetic manufacturing data with a fixed `random_state=42`.
