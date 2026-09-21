import pandas as pd
from backend.calendar.calendar_engine import CalendarEngine

class FCFSScheduler:
    """
    First-Come-First-Served (FCFS) Baseline Heuristic Scheduler.
    Schedules jobs in order of Priority (1=High) and Job_ID.
    """
    def __init__(self, jobs, operations, calendar_engine=None):
        self.jobs = sorted(jobs, key=lambda x: (x.get('Priority', 1), x.get('Job_ID')))
        self.operations = operations
        self.calendar_engine = calendar_engine

    def solve(self):
        machine_free_time = {}
        job_free_time = {j['Job_ID']: 0 for j in self.jobs}
        
        # Group ops by job sorted by sequence
        job_ops = {}
        for op in self.operations:
            j_id = op['Job_ID']
            if j_id not in job_ops:
                job_ops[j_id] = []
            job_ops[j_id].append(op)
            
        for j_id in job_ops:
            job_ops[j_id] = sorted(job_ops[j_id], key=lambda x: x['Operation_Sequence'])

        schedule = []
        
        for job in self.jobs:
            j_id = job['Job_ID']
            ops = job_ops.get(j_id, [])
            
            for op in ops:
                m_id = op['Machine_ID']
                p_time = op['Processing_Time']
                
                earliest_start = max(job_free_time[j_id], machine_free_time.get(m_id, 0))
                
                # If calendar engine present, shift past forbidden intervals
                if self.calendar_engine:
                    curr = earliest_start
                    while True:
                        avail, reason = self.calendar_engine.is_time_available(m_id, curr, curr + p_time)
                        if avail:
                            break
                        # Advance current time by 1 hour
                        curr += 1
                    earliest_start = curr

                start_t = earliest_start
                end_t = start_t + p_time
                
                machine_free_time[m_id] = end_t
                job_free_time[j_id] = end_t
                
                schedule.append({
                    "Job_ID": j_id,
                    "Operation_ID": op['Operation_ID'],
                    "Operation_Sequence": op['Operation_Sequence'],
                    "Machine_ID": m_id,
                    "Start_Time": float(start_t),
                    "End_Time": float(end_t),
                    "Processing_Time": float(p_time),
                    "Completion_Time": float(end_t)
                })

        makespan = max([s['End_Time'] for s in schedule]) if schedule else 0.0
        
        return {
            "schedule": schedule,
            "makespan": makespan,
            "algorithm": "FCFS Heuristic Baseline"
        }

if __name__ == "__main__":
    test_jobs = [{"Job_ID": "J001", "Priority": 1}, {"Job_ID": "J002", "Priority": 2}]
    test_ops = [
        {"Job_ID": "J001", "Operation_ID": "OP01", "Operation_Sequence": 1, "Machine_ID": "M01", "Processing_Time": 4},
        {"Job_ID": "J001", "Operation_ID": "OP02", "Operation_Sequence": 2, "Machine_ID": "M02", "Processing_Time": 3},
        {"Job_ID": "J002", "Operation_ID": "OP03", "Operation_Sequence": 1, "Machine_ID": "M01", "Processing_Time": 5},
    ]
    scheduler = FCFSScheduler(test_jobs, test_ops)
    res = scheduler.solve()
    print("FCFS Makespan:", res["makespan"])
    print("FCFS Schedule:", res["schedule"])
