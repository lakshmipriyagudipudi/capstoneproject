import pytest
from backend.validation.schedule_validator import ScheduleValidator

def test_schedule_validator_pass():
    validator = ScheduleValidator()
    schedule = [
        {"Job_ID": "J001", "Operation_ID": "O001", "Operation_Sequence": 1, "Machine_ID": "M01", "Start_Time": 9.0, "End_Time": 12.0, "Processing_Time": 3.0},
        {"Job_ID": "J001", "Operation_ID": "O002", "Operation_Sequence": 2, "Machine_ID": "M02", "Start_Time": 14.0, "End_Time": 16.0, "Processing_Time": 2.0}
    ]
    res = validator.validate(schedule)
    assert res["valid"] is True
    assert len(res["violations"]) == 0

def test_schedule_validator_overlap_fail():
    validator = ScheduleValidator()
    schedule = [
        {"Job_ID": "J001", "Operation_ID": "O001", "Operation_Sequence": 1, "Machine_ID": "M01", "Start_Time": 9.0, "End_Time": 12.0, "Processing_Time": 3.0},
        {"Job_ID": "J002", "Operation_ID": "O004", "Operation_Sequence": 1, "Machine_ID": "M01", "Start_Time": 10.0, "End_Time": 13.0, "Processing_Time": 3.0}
    ]
    res = validator.validate(schedule)
    assert res["valid"] is False
    assert len(res["violations"]) > 0
