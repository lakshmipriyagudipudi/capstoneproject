import pytest
import os
from backend.calendar.calendar_engine import CalendarEngine

def test_calendar_engine_intervals():
    data_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "demo")
    cal_file = os.path.join(data_dir, "calendar.csv")
    maint_file = os.path.join(data_dir, "maintenance.csv")

    cal = CalendarEngine(cal_file, maint_file)
    forbidden = cal.load_calendar_and_maintenance()

    assert "M01" in forbidden
    assert "M02" in forbidden

    # Test shift break conflict check (13:00-14:00 on Day 0 = hour 13 to 14)
    avail, reason = cal.is_time_available("M01", 13.0, 14.0)
    assert not avail, "Hour 13-14 should be forbidden due to lunch break"
