# Review-2 Deliverable: Technical Trade-off Analysis

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** TO-R2-01  

---

## 1. Executive Summary

This document presents a factual trade-off analysis justifying the technical architecture selected for Review-2: **Random Forest + Google OR-Tools CP-SAT + SimPy Digital Twin**.

---

## 2. Technical Component Trade-offs

### 2.1 Machine Learning: Random Forest Regressor
- **Trade-off:** Deep Learning (LSTM) vs. Ensemble Trees (Random Forest).
- **Factual Justification:** For tabular smart manufacturing demand data (~1,000 observations), Random Forest achieves an $R^2$ of **0.9836** and MAE of **1.6520** without requiring extensive GPU training or risking overfitting on small sample sizes.

### 2.2 Optimization Engine: Google OR-Tools CP-SAT
- **Trade-off:** Heuristics (FCFS/GA) vs. Constraint Programming (CP-SAT).
- **Factual Justification:** CP-SAT provides rigorous, mathematical constraint enforcement (shift boundaries, 1-hour lunch breaks, maintenance windows, and machine non-overlap). It reduces total makespan from **122.0 hours (FCFS)** to **83.0 hours (CP-SAT)**, representing a **32% improvement in production efficiency**.

### 2.3 Simulation Engine: SimPy Digital Twin
- **Trade-off:** Static Visual Verification vs. Discrete-Event Digital Twin (SimPy).
- **Factual Justification:** SimPy allows virtual execution of scheduled tasks on shared machine resources, capturing dynamic waiting times, machine busy hours, and bottleneck identification without physical risk to manufacturing hardware.
