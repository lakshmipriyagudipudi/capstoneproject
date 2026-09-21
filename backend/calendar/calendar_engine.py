import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import os

class CalendarEngine:
    def __init__(self, calendar_path=None, maintenance_path=None, start_datetime_str="2026-09-21 00:00"):
        if calendar_path is None:
            calendar_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "calendar.csv")
        if maintenance_path is None:
            maintenance_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "maintenance.csv")
            
        self.calendar_path = calendar_path
        self.maintenance_path = maintenance_path
        self.start_dt = datetime.strptime(start_datetime_str, "%Y-%m-%d %H:%M")
        self.forbidden_intervals = {}  # {machine_id: [(start_hour, end_hour, reason), ...]}

    def _datetime_to_hour(self, dt):
        delta = dt - self.start_dt
        return delta.total_seconds() / 3600.0

    def load_calendar_and_maintenance(self):
        self.forbidden_intervals = {}
        
        # Load calendar dataframe
        if os.path.exists(self.calendar_path):
            cal_df = pd.read_csv(self.calendar_path)
            for _, row in cal_df.iterrows():
                m_id = str(row['Machine_ID'])
                c_date_str = str(row['Date'])
                working = int(row['Working_Day'])
                shift_start_str = str(row['Shift_Start'])
                shift_end_str = str(row['Shift_End'])
                break_start_str = str(row['Break_Start'])
                break_end_str = str(row['Break_End'])
                
                if m_id not in self.forbidden_intervals:
                    self.forbidden_intervals[m_id] = []
                    
                c_date = datetime.strptime(c_date_str, "%Y-%m-%d")
                day_start_dt = datetime(c_date.year, c_date.month, c_date.day, 0, 0)
                
                if working == 0:
                    # Non-working day -> entire 24h forbidden
                    h_start = int(round(self._datetime_to_hour(day_start_dt)))
                    self.forbidden_intervals[m_id].append((h_start, h_start + 24, "Holiday/Weekend"))
                else:
                    s_start_dt = datetime.strptime(f"{c_date_str} {shift_start_str}", "%Y-%m-%d %H:%M")
                    s_end_dt = datetime.strptime(f"{c_date_str} {shift_end_str}", "%Y-%m-%d %H:%M")
                    b_start_dt = datetime.strptime(f"{c_date_str} {break_start_str}", "%Y-%m-%d %H:%M")
                    b_end_dt = datetime.strptime(f"{c_date_str} {break_end_str}", "%Y-%m-%d %H:%M")
                    
                    h_day_start = int(round(self._datetime_to_hour(day_start_dt)))
                    h_s_start = int(round(self._datetime_to_hour(s_start_dt)))
                    h_s_end = int(round(self._datetime_to_hour(s_end_dt)))
                    h_b_start = int(round(self._datetime_to_hour(b_start_dt)))
                    h_b_end = int(round(self._datetime_to_hour(b_end_dt)))
                    h_day_end = h_day_start + 24
                    
                    if h_s_start > h_day_start:
                        self.forbidden_intervals[m_id].append((h_day_start, h_s_start, "Off-Shift"))
                    if h_s_end < h_day_end:
                        self.forbidden_intervals[m_id].append((h_s_end, h_day_end, "Off-Shift"))
                    if h_b_start < h_b_end:
                        self.forbidden_intervals[m_id].append((h_b_start, h_b_end, "Shift Break"))
                        
        # Load maintenance dataframe
        if os.path.exists(self.maintenance_path):
            maint_df = pd.read_csv(self.maintenance_path)
            for _, row in maint_df.iterrows():
                m_id = str(row['Machine_ID'])
                s_dt = datetime.strptime(str(row['Start_DateTime']), "%Y-%m-%d %H:%M")
                e_dt = datetime.strptime(str(row['End_DateTime']), "%Y-%m-%d %H:%M")
                reason = str(row.get('Reason', 'Maintenance'))
                
                h_start = int(round(self._datetime_to_hour(s_dt)))
                h_end = int(round(self._datetime_to_hour(e_dt)))
                
                if m_id not in self.forbidden_intervals:
                    self.forbidden_intervals[m_id] = []
                self.forbidden_intervals[m_id].append((h_start, h_end, f"Maintenance: {reason}"))
                
        # Merge overlapping forbidden intervals per machine
        for m_id in self.forbidden_intervals:
            intervals = sorted(self.forbidden_intervals[m_id], key=lambda x: x[0])
            merged = []
            for start, end, reason in intervals:
                if not merged:
                    merged.append([start, end, [reason]])
                else:
                    prev = merged[-1]
                    if start <= prev[1]:
                        prev[1] = max(prev[1], end)
                        prev[2].append(reason)
                    else:
                        merged.append([start, end, [reason]])
            self.forbidden_intervals[m_id] = [(m[0], m[1], ", ".join(list(set(m[2])))) for m in merged]
            
        return self.forbidden_intervals

    def is_time_available(self, machine_id, start_hour, end_hour):
        intervals = self.forbidden_intervals.get(machine_id, [])
        for f_start, f_end, reason in intervals:
            if max(start_hour, f_start) < min(end_hour, f_end):
                return False, reason
        return True, "Available"

if __name__ == "__main__":
    engine = CalendarEngine()
    forbidden = engine.load_calendar_and_maintenance()
    print("M02 Forbidden Sample:", forbidden.get("M02", [])[:5])
