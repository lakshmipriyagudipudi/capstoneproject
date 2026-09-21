# Internal Technical Document: Database Audit & Schema Analysis

**System:** Smart Electronics Manufacturing Production Planning & Optimization Platform  
**Database File:** `./data/capstone.db` (SQLite 3 via SQLAlchemy ORM)  
**Date:** September 20, 2026  

---

## 1. Executive Summary & Audit Purpose

This audit inspects the SQLite database architecture used in the Smart Manufacturing System. The database serves as the **single source of truth** for all factory entities (Orders/Jobs, Operations, Machines, Production Calendar, Scheduled Maintenance, Historical Demand, Schedules, Forecasts, and Incidents).

---

## 2. Database Technology Stack

- **Database Engine:** SQLite 3 (`data/capstone.db`)
- **ORM / Driver:** SQLAlchemy (Python 3.10)
- **Session Management:** `backend/database/db.py` (`SessionLocal`, thread-safe SQLite connection pool)
- **Initialization:** Automatic table creation via `Base.metadata.create_all()` in `init_db()`

---

## 3. Existing Database Schema & Entity Models

### 3.1 `jobs` (Production Orders)
- **Model:** `JobModel` (`backend/database/models.py`)
- **Primary Key:** `job_id` (String, e.g., "J001", "ORD-1001")
- **Columns:**
  - `job_id` (VARCHAR PK)
  - `product_id` (VARCHAR)
  - `quantity` (INTEGER)
  - `priority` (INTEGER / VARCHAR)
  - `due_date` (VARCHAR)
- **Relationships:** Has many `OperationModel` (`cascade="all, delete-orphan"`)

### 3.2 `machines` (Factory Workstations)
- **Model:** `MachineModel` (`backend/database/models.py`)
- **Primary Key:** `machine_id` (String, e.g., "M01", "M02")
- **Columns:**
  - `machine_id` (VARCHAR PK)
  - `machine_name` (VARCHAR)
  - `machine_type` (VARCHAR)
  - `availability` (INTEGER, 1=Available, 0=Maintenance/Breakdown)
  - `capacity` (INTEGER)

### 3.3 `operations` (Manufacturing Process Routing Steps)
- **Model:** `OperationModel` (`backend/database/models.py`)
- **Primary Key:** `operation_id` (String, e.g., "O001", "OP-01")
- **Foreign Keys:** `job_id` -> `jobs.job_id`, `machine_id` -> `machines.machine_id`
- **Columns:**
  - `operation_id` (VARCHAR PK)
  - `job_id` (VARCHAR FK)
  - `operation_sequence` (INTEGER)
  - `machine_id` (VARCHAR FK)
  - `processing_time` (FLOAT)

### 3.4 `calendar` (Factory Operating Shift Calendar)
- **Model:** `CalendarModel` (`backend/database/models.py`)
- **Primary Key:** `id` (INTEGER PK AUTOINCREMENT)
- **Columns:**
  - `id` (INTEGER PK)
  - `machine_id` (VARCHAR)
  - `date` (VARCHAR YYYY-MM-DD)
  - `shift_start` (VARCHAR HH:MM, e.g. "09:00")
  - `shift_end` (VARCHAR HH:MM, e.g. "17:00")
  - `break_start` (VARCHAR HH:MM, e.g. "13:00")
  - `break_end` (VARCHAR HH:MM, e.g. "14:00")
  - `working_day` (INTEGER, 1=Mon-Fri, 0=Weekend)

### 3.5 `maintenance` (Scheduled Preventive Maintenance Downtime)
- **Model:** `MaintenanceModel` (`backend/database/models.py`)
- **Primary Key:** `maintenance_id` (String, e.g., "MT001")
- **Columns:**
  - `maintenance_id` (VARCHAR PK)
  - `machine_id` (VARCHAR)
  - `start_date` (VARCHAR)
  - `start_time` (VARCHAR)
  - `end_date` (VARCHAR)
  - `end_time` (VARCHAR)
  - `reason` (VARCHAR)

### 3.6 `demand_history` (Historical Demand & Production Records)
- **Model:** `DemandHistory` (`backend/database/models.py`)
- **Primary Key:** `id` (INTEGER PK AUTOINCREMENT)
- **Columns:**
  - `id` (INTEGER PK)
  - `date` (VARCHAR YYYY-MM-DD)
  - `product_id` (VARCHAR)
  - `historical_demand` (FLOAT)
  - `historical_production` (FLOAT)

### 3.7 `schedules` & `disruptions`
- **Models:** `ScheduledTaskModel`, `DisruptionEventModel`
- **Columns:** Stores generated CP-SAT schedules and injected machine breakdown incidents.

---

## 4. API & CRUD Inventory

| Table / Entity | Current API Read (GET) | Current API Write (POST/PUT/DELETE) | Action Required for Full Database-Backed CRUD |
| :--- | :--- | :--- | :--- |
| **`jobs`** | `GET /api/jobs` (CSV/DB mix) | Missing full CRUD | Implement `POST /api/jobs`, `PUT /api/jobs/{id}`, `DELETE /api/jobs/{id}` using SQLite Session |
| **`machines`** | `GET /api/machines` | Missing full CRUD | Implement `POST /api/machines`, `PUT /api/machines/{id}`, `DELETE /api/machines/{id}` |
| **`operations`** | Sub-query in `/api/jobs` | Missing CRUD | Implement `GET /api/operations`, `POST /api/operations`, `PUT /api/operations/{id}`, `DELETE /api/operations/{id}` |
| **`calendar`** | `GET /api/calendar` | Missing full CRUD | Implement `POST /api/calendar`, `PUT /api/calendar/{id}`, `DELETE /api/calendar/{id}` |
| **`maintenance`** | Sub-query in `/api/calendar` | Missing full CRUD | Implement `POST /api/maintenance`, `PUT /api/maintenance/{id}`, `DELETE /api/maintenance/{id}` |

---

## 5. Audit Conclusions & Rule Enforcement

1. **SQLite Database (`data/capstone.db`)** is maintained as the single source of truth.
2. Full CRUD FastAPI endpoints with backend validation will be implemented for Jobs, Machines, Operations, Calendar, and Maintenance.
3. Every UI edit will update the database, returning fresh DB entities for UI reactivity.
