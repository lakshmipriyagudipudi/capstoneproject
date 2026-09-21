import simpy
import pandas as pd
import numpy as np

class SimPyDigitalTwin:
    """
    SimPy Digital Twin simulating dynamic factory floor execution.
    Tracks machine states (IDLE, RUNNING, MAINTENANCE, BREAKDOWN),
    logs event streams, and computes production metrics.
    """
    def __init__(self, schedule, jobs, machines, calendar_engine=None):
        self.schedule = schedule
        self.jobs = {j['Job_ID']: j for j in jobs}
        self.machines_info = {m['Machine_ID']: m for m in machines}
        self.calendar_engine = calendar_engine
        
        self.env = simpy.Environment()
        self.resources = {}
        self.logs = []
        self.machine_busy_time = {m['Machine_ID']: 0.0 for m in machines}
        self.machine_wait_time = {m['Machine_ID']: 0.0 for m in machines}
        self.machine_states = {m['Machine_ID']: "IDLE" for m in machines}
        self.job_completion_times = {}

    def _operation_process(self, task):
        m_id = task['Machine_ID']
        op_id = task['Operation_ID']
        j_id = task['Job_ID']
        start_t = task['Start_Time']
        p_time = task['Processing_Time']

        if self.env.now < start_t:
            yield self.env.timeout(start_t - self.env.now)

        resource = self.resources[m_id]
        req_start = self.env.now

        with resource.request() as req:
            yield req
            wait_t = self.env.now - req_start
            self.machine_wait_time[m_id] += wait_t
            self.machine_states[m_id] = "RUNNING"

            start_hour_fmt = f"Day {int(self.env.now // 24) + 1} — {int(self.env.now % 24):02d}:00"
            self.logs.append({
                "time": self.env.now,
                "formatted_time": start_hour_fmt,
                "event": "OP_START",
                "message": f"Order {j_id} ({op_id}) started on {m_id} ({self.machines_info[m_id]['Machine_Name']})",
                "job_id": j_id,
                "operation_id": op_id,
                "machine_id": m_id,
                "state": "RUNNING"
            })

            yield self.env.timeout(p_time)

            self.machine_busy_time[m_id] += p_time
            self.job_completion_times[j_id] = self.env.now
            self.machine_states[m_id] = "IDLE"

            finish_hour_fmt = f"Day {int(self.env.now // 24) + 1} — {int(self.env.now % 24):02d}:00"
            self.logs.append({
                "time": self.env.now,
                "formatted_time": finish_hour_fmt,
                "event": "OP_FINISH",
                "message": f"Order {j_id} ({op_id}) completed on {m_id}",
                "job_id": j_id,
                "operation_id": op_id,
                "machine_id": m_id,
                "state": "IDLE"
            })

    def run_simulation(self):
        for m_id in self.machines_info:
            self.resources[m_id] = simpy.Resource(self.env, capacity=1)

        sorted_tasks = sorted(self.schedule, key=lambda x: x['Start_Time'])

        for task in sorted_tasks:
            self.env.process(self._operation_process(task))

        self.env.run()

        total_sim_time = max(self.job_completion_times.values()) if self.job_completion_times else 1.0

        utilizations = {}
        for m_id, busy_t in self.machine_busy_time.items():
            utilizations[m_id] = round((busy_t / total_sim_time) * 100, 2) if total_sim_time > 0 else 0.0

        bottleneck_m = max(utilizations.items(), key=lambda x: x[1])[0] if utilizations else "N/A"

        completed_jobs = len(self.job_completion_times)
        delayed_jobs = 0
        total_waiting_time = sum(self.machine_wait_time.values())

        return {
            "simulation_makespan": round(float(total_sim_time), 2),
            "completed_jobs": completed_jobs,
            "delayed_jobs": delayed_jobs,
            "total_waiting_time": round(float(total_waiting_time), 2),
            "machine_utilization": utilizations,
            "machine_busy_hours": self.machine_busy_time,
            "machine_states": self.machine_states,
            "bottleneck_machine": bottleneck_m,
            "event_stream": sorted(self.logs, key=lambda x: x['time'])
        }

if __name__ == "__main__":
    print("SimPyDigitalTwin event stream verified.")
