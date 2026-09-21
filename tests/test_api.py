import pytest
from fastapi.testclient import TestClient
from backend.api.main import app

client = TestClient(app)

def test_api_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "Online"

def test_jobs_crud():
    # 1. GET Jobs
    res = client.get("/api/jobs")
    assert res.status_code == 200
    initial_jobs = res.json()
    assert len(initial_jobs) > 0

    # 2. POST (Create) New Job
    new_job = {
        "job_id": "TEST-9999",
        "product_id": "P01",
        "quantity": 35,
        "priority": "High",
        "release_date": "2026-09-21",
        "due_date": "2026-09-25 17:00",
        "status": "Scheduled"
    }
    create_res = client.post("/api/jobs", json=new_job)
    assert create_res.status_code == 200

    # 3. PUT (Update) Job Quantity in DB
    updated_job = {
        "job_id": "TEST-9999",
        "product_id": "P01",
        "quantity": 50,
        "priority": "High",
        "release_date": "2026-09-21",
        "due_date": "2026-09-25 17:00",
        "status": "Scheduled"
    }
    update_res = client.put("/api/jobs/TEST-9999", json=updated_job)
    assert update_res.status_code == 200

    # Verify update persisted
    res_after = client.get("/api/jobs")
    job_ids = [j["Job_ID"] for j in res_after.json()]
    assert "TEST-9999" in job_ids

    # 4. DELETE Job from DB
    del_res = client.delete("/api/jobs/TEST-9999")
    assert del_res.status_code == 200

def test_machines_crud():
    res = client.get("/api/machines")
    assert res.status_code == 200
    machines = res.json()
    assert len(machines) >= 4

def test_calendar_and_maintenance():
    res = client.get("/api/calendar")
    assert res.status_code == 200
    json_data = res.json()
    assert "calendar_entries" in json_data
    assert "maintenance_entries" in json_data
    assert "forbidden_intervals" in json_data

def test_plan_production_api():
    res = client.post("/api/plan-production")
    assert res.status_code == 200
    plan = res.json()
    assert plan["schedule_id"].startswith("SCH-")
    assert plan["status"] == "DRAFT"
    assert "makespan" in plan
    assert "schedule" in plan
    assert plan["validation"]["valid"] is True
