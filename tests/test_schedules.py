import pytest
from fastapi.testclient import TestClient
from backend.api.main import app

client = TestClient(app)

def test_active_schedule_endpoint():
    res = client.get("/api/schedules/active")
    assert res.status_code == 200
    json_data = res.json()
    assert "schedule_id" in json_data
    assert json_data["status"] == "ACTIVE"
    assert len(json_data["schedule"]) > 0

def test_schedule_versioning_and_activation():
    # 1. Generate new production plan (Creates DRAFT schedule)
    plan_res = client.post("/api/plan-production")
    assert plan_res.status_code == 200
    plan = plan_res.json()
    draft_id = plan["schedule_id"]
    assert plan["status"] == "DRAFT"

    # 2. List schedules
    list_res = client.get("/api/schedules")
    assert list_res.status_code == 200
    scheds = list_res.json()
    sched_ids = [s["schedule_id"] for s in scheds]
    assert draft_id in sched_ids

    # 3. Activate the draft schedule
    act_res = client.post(f"/api/schedules/{draft_id}/activate")
    assert act_res.status_code == 200
    assert act_res.json()["status"] == "ACTIVE"

    # 4. Verify GET /api/schedules/active returns newly activated schedule
    active_res = client.get("/api/schedules/active")
    assert active_res.status_code == 200
    assert active_res.json()["schedule_id"] == draft_id
    assert active_res.json()["status"] == "ACTIVE"

def test_digital_twin_uses_active_schedule():
    active_res = client.get("/api/schedules/active")
    active_id = active_res.json()["schedule_id"]

    sim_res = client.post("/api/simulate")
    assert sim_res.status_code == 200
    sim_data = sim_res.json()
    assert sim_data["active_schedule_id"] == active_id
