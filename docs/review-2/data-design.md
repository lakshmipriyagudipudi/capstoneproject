# Review-2 Deliverable: Logical Data Design Document

**Project Title:** AI-Driven Calendar-Aware Job-Shop Optimisation for Smart Manufacturing with Demand Forecasting and Digital Twin Simulation  
**Document ID:** DATA-R2-01  

---

## 1. Primary Datasets Schema

### 1.1 `demand_history.csv`
| Column | Type | Description |
| :--- | :--- | :--- |
| **Record_ID** | String (PK) | Unique record identifier (e.g. REC0001) |
| **Date** | Date (YYYY-MM-DD) | Observation date |
| **Product_ID** | String | Product identifier (P01, P02, P03) |
| **Historical_Demand** | Integer | Historical units demanded |
| **Historical_Production**| Integer | Historical units produced |

### 1.2 `jobs.csv`
| Column | Type | Description |
| :--- | :--- | :--- |
| **Job_ID** | String (PK) | Job identifier (J001, J002) |
| **Product_ID** | String (FK) | Product identifier |
| **Quantity** | Integer | Batch production quantity |
| **Priority** | String | Priority level (High, Medium, Low) |
| **Release_Date** | Date | Earliest job release date |
| **Due_Date** | DateTime | Production deadline |

### 1.3 `operations.csv`
| Column | Type | Description |
| :--- | :--- | :--- |
| **Operation_ID** | String (PK) | Unique operation identifier (O001, O002) |
| **Job_ID** | String (FK) | Parent job identifier |
| **Operation_Sequence**| Integer | Sequence order (1, 2, 3) |
| **Machine_ID** | String (FK) | Target machine identifier |
| **Processing_Time** | Float | Operation duration in hours |

### 1.4 `machines.csv`
| Column | Type | Description |
| :--- | :--- | :--- |
| **Machine_ID** | String (PK) | Unique machine identifier (M01, M02, M03, M04) |
| **Machine_Name** | String | Descriptive name (PCB Assembly, Testing) |
| **Machine_Type** | String | Workstation category |
| **Availability_Status**| String | Initial status (Available) |

### 1.5 `calendar.csv`
| Column | Type | Description |
| :--- | :--- | :--- |
| **Calendar_ID** | String (PK) | Unique calendar entry ID |
| **Machine_ID** | String (FK) | Target machine identifier |
| **Date** | Date | Workday date |
| **Shift_Start** | Time (HH:MM) | Daily shift start (09:00) |
| **Shift_End** | Time (HH:MM) | Daily shift end (17:00) |
| **Break_Start** | Time (HH:MM) | Lunch break start (13:00) |
| **Break_End** | Time (HH:MM) | Lunch break end (14:00) |
| **Working_Day** | Integer | 1 for working day, 0 for weekend |

### 1.6 `maintenance.csv`
| Column | Type | Description |
| :--- | :--- | :--- |
| **Maintenance_ID** | String (PK) | Unique maintenance event ID (MT001) |
| **Machine_ID** | String (FK) | Target machine identifier |
| **Start_DateTime** | DateTime | Downtime start timestamp |
| **End_DateTime** | DateTime | Downtime end timestamp |
| **Reason** | String | Reason (Preventive Maintenance) |
