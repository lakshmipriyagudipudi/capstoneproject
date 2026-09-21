from backend.calendar.calendar_engine import CalendarEngine
import os

class ScheduleValidator:
    def __init__(self, calendar_engine=None):
        self.calendar_engine = calendar_engine

    def validate(self, schedule, jobs=None, operations=None):
        violations = []

        if not schedule:
            return {"valid": False, "violations": ["Schedule is empty"], "makespan": 0.0}

        # 1. Valid start/end times
        for task in schedule:
            s_t = task.get('Start_Time', 0)
            e_t = task.get('End_Time', 0)
            p_t = task.get('Processing_Time', 0)

            if s_t < 0 or e_t < 0:
                violations.append(f"Task {task.get('Operation_ID')} has negative time range: [{s_t}, {e_t}]")
            if e_t < s_t + p_t - 0.001:
                violations.append(f"Task {task.get('Operation_ID')} end time {e_t} is less than start + duration {s_t + p_t}")

        # 2. Machine overlap check
        machine_tasks = {}
        for task in schedule:
            m_id = task['Machine_ID']
            if m_id not in machine_tasks:
                machine_tasks[m_id] = []
            machine_tasks[m_id].append(task)

        for m_id, tasks in machine_tasks.items():
            sorted_m_tasks = sorted(tasks, key=lambda x: x['Start_Time'])
            for i in range(len(sorted_m_tasks) - 1):
                t1 = sorted_m_tasks[i]
                t2 = sorted_m_tasks[i + 1]
                if t1['End_Time'] > t2['Start_Time'] + 0.001:
                    violations.append(
                        f"Machine Overlap on {m_id}: Op {t1['Operation_ID']} [{t1['Start_Time']}-{t1['End_Time']}] overlaps with Op {t2['Operation_ID']} [{t2['Start_Time']}-{t2['End_Time']}]"
                    )

        # 3. Operation sequence check (precedence)
        job_tasks = {}
        for task in schedule:
            j_id = task['Job_ID']
            if j_id not in job_tasks:
                job_tasks[j_id] = []
            job_tasks[j_id].append(task)

        for j_id, tasks in job_tasks.items():
            sorted_j_tasks = sorted(tasks, key=lambda x: x.get('Operation_Sequence', 1))
            for i in range(len(sorted_j_tasks) - 1):
                t1 = sorted_j_tasks[i]
                t2 = sorted_j_tasks[i + 1]
                if t1['End_Time'] > t2['Start_Time'] + 0.001:
                    violations.append(
                        f"Precedence Violation on Job {j_id}: Op {t1['Operation_ID']} ends at {t1['End_Time']} after Op {t2['Operation_ID']} starts at {t2['Start_Time']}"
                    )

        # 4, 5, 6. Calendar check (Breaks, Maintenance, Working Hours, Non-Working Days)
        if self.calendar_engine:
            forbidden_dict = self.calendar_engine.forbidden_intervals
            for task in schedule:
                m_id = task['Machine_ID']
                s_t = task['Start_Time']
                e_t = task['End_Time']

                forbidden = forbidden_dict.get(m_id, [])
                for f_start, f_end, reason in forbidden:
                    overlap_start = max(s_t, f_start)
                    overlap_end = min(e_t, f_end)
                    if overlap_start < overlap_end - 0.001:
                        violations.append(
                            f"Calendar Conflict on Machine {m_id}: Op {task['Operation_ID']} [{s_t}-{e_t}] conflicts with {reason} [{f_start}-{f_end}]"
                        )

        makespan = max(t['End_Time'] for t in schedule) if schedule else 0.0

        return {
            "valid": len(violations) == 0,
            "violations": violations,
            "makespan": float(makespan)
        }

if __name__ == "__main__":
    validator = ScheduleValidator()
    print("Validator initialized successfully.")
