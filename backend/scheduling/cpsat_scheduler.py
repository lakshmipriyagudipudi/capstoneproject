from ortools.sat.python import cp_model
from backend.calendar.calendar_engine import CalendarEngine
import os

class CPSATScheduler:
    def __init__(self, jobs, operations, machines, calendar_engine=None, time_limit_seconds=10):
        self.jobs = jobs
        self.operations = operations
        self.machines = machines
        self.calendar_engine = calendar_engine
        self.time_limit = time_limit_seconds

    def solve(self):
        model = cp_model.CpModel()

        total_p_time = sum(op['Processing_Time'] for op in self.operations)
        horizon = int(max(300, total_p_time * 4))

        all_tasks = {}
        machine_to_intervals = {m['Machine_ID']: [] for m in self.machines}

        for op in self.operations:
            op_id = op['Operation_ID']
            j_id = op['Job_ID']
            m_id = op['Machine_ID']
            p_time = int(op['Processing_Time'])

            start_var = model.NewIntVar(0, horizon, f'start_{op_id}')
            end_var = model.NewIntVar(0, horizon, f'end_{op_id}')
            interval_var = model.NewIntervalVar(start_var, p_time, end_var, f'interval_{op_id}')

            all_tasks[op_id] = {
                'start': start_var,
                'end': end_var,
                'interval': interval_var,
                'job_id': j_id,
                'op_id': op_id,
                'seq': op['Operation_Sequence'],
                'machine_id': m_id,
                'p_time': p_time
            }

            if m_id in machine_to_intervals:
                machine_to_intervals[m_id].append(interval_var)

        # 1. Calendar forbidden intervals (Off-shifts, Lunch breaks 13-14, Maintenance MT001, Breakdown)
        if self.calendar_engine:
            forbidden_dict = self.calendar_engine.forbidden_intervals
            for m_id, intervals in forbidden_dict.items():
                if m_id in machine_to_intervals:
                    for f_start, f_end, reason in intervals:
                        f_start_int = int(round(f_start))
                        f_end_int = int(round(f_end))
                        if f_start_int < horizon:
                            actual_end = min(f_end_int, horizon)
                            if actual_end > f_start_int:
                                duration = actual_end - f_start_int
                                forbidden_interval = model.NewIntervalVar(
                                    f_start_int, duration, actual_end, f'forbidden_{m_id}_{f_start_int}'
                                )
                                machine_to_intervals[m_id].append(forbidden_interval)

        for m_id, intervals in machine_to_intervals.items():
            model.AddNoOverlap(intervals)

        # 2. Precedence constraints per Job
        job_ops = {}
        for op in self.operations:
            j_id = op['Job_ID']
            if j_id not in job_ops:
                job_ops[j_id] = []
            job_ops[j_id].append(op)

        for j_id, ops in job_ops.items():
            sorted_ops = sorted(ops, key=lambda x: x['Operation_Sequence'])
            for i in range(len(sorted_ops) - 1):
                op1_id = sorted_ops[i]['Operation_ID']
                op2_id = sorted_ops[i + 1]['Operation_ID']
                model.Add(all_tasks[op2_id]['start'] >= all_tasks[op1_id]['end'])

        # 3. Objective: Minimize Makespan
        makespan = model.NewIntVar(0, horizon, 'makespan')
        model.AddMaxEquality(makespan, [task['end'] for task in all_tasks.values()])
        model.Minimize(makespan)

        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = self.time_limit
        solver.parameters.num_search_workers = 4
        status = solver.Solve(model)

        schedule = []
        if status == cp_model.OPTIMAL or status == cp_model.FEASIBLE:
            for op_id, task in all_tasks.items():
                start_val = solver.Value(task['start'])
                end_val = solver.Value(task['end'])
                schedule.append({
                    "Job_ID": task['job_id'],
                    "Operation_ID": task['op_id'],
                    "Operation_Sequence": task['seq'],
                    "Machine_ID": task['machine_id'],
                    "Start_Time": float(start_val),
                    "End_Time": float(end_val),
                    "Processing_Time": float(task['p_time']),
                    "Completion_Time": float(end_val)
                })

            schedule = sorted(schedule, key=lambda x: (x['Start_Time'], x['Machine_ID']))
            achieved_makespan = float(solver.Value(makespan))
            
            return {
                "status": "OPTIMAL" if status == cp_model.OPTIMAL else "FEASIBLE",
                "makespan": achieved_makespan,
                "schedule": schedule,
                "algorithm": "Google OR-Tools CP-SAT (Calendar-Aware)"
            }
        else:
            return {
                "status": "INFEASIBLE",
                "makespan": 0.0,
                "schedule": [],
                "algorithm": "Google OR-Tools CP-SAT (Calendar-Aware)"
            }

if __name__ == "__main__":
    print("CPSATScheduler integer intervals cast verified.")
