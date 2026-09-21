from backend.calendar.calendar_engine import CalendarEngine
from backend.scheduling.cpsat_scheduler import CPSATScheduler
from backend.validation.schedule_validator import ScheduleValidator
from backend.simulation.simpy_simulation import SimPyDigitalTwin

class ScheduleReoptimizer:
    def __init__(self, jobs, operations, machines, calendar_engine):
        self.jobs = jobs
        self.operations = operations
        self.machines = machines
        self.calendar_engine = calendar_engine

    def simulate_breakdown_and_reoptimize(self, breakdown_machine_id, breakdown_start_hour, breakdown_end_hour, reason="Unscheduled Spindle Failure"):
        """
        Injects a machine breakdown disruption, updates machine availability / forbidden intervals,
        and re-runs CP-SAT to produce an updated feasible schedule.
        """
        m_id = breakdown_machine_id
        if m_id not in self.calendar_engine.forbidden_intervals:
            self.calendar_engine.forbidden_intervals[m_id] = []
            
        self.calendar_engine.forbidden_intervals[m_id].append(
            (breakdown_start_hour, breakdown_end_hour, f"BREAKDOWN: {reason}")
        )
        
        # Merge overlapping forbidden intervals
        intervals = sorted(self.calendar_engine.forbidden_intervals[m_id], key=lambda x: x[0])
        merged = []
        for start, end, r in intervals:
            if not merged:
                merged.append([start, end, [r]])
            else:
                prev = merged[-1]
                if start <= prev[1]:
                    prev[1] = max(prev[1], end)
                    prev[2].append(r)
                else:
                    merged.append([start, end, [r]])
        self.calendar_engine.forbidden_intervals[m_id] = [(m[0], m[1], ", ".join(list(set(m[2])))) for m in merged]

        # Re-solve CP-SAT with updated calendar constraints
        scheduler = CPSATScheduler(self.jobs, self.operations, self.machines, self.calendar_engine)
        reopt_res = scheduler.solve()
        
        # Validate updated schedule
        validator = ScheduleValidator(self.calendar_engine)
        validation_res = validator.validate(reopt_res['schedule'])
        
        # Run SimPy simulation on updated schedule
        sim = SimPyDigitalTwin(reopt_res['schedule'], self.jobs, self.machines, self.calendar_engine)
        sim_res = sim.run_simulation()

        affected_ops = [
            t['Operation_ID'] for t in reopt_res['schedule'] if t['Machine_ID'] == breakdown_machine_id
        ]

        return {
            "disruption": {
                "machine_id": breakdown_machine_id,
                "breakdown_start": breakdown_start_hour,
                "breakdown_end": breakdown_end_hour,
                "reason": reason,
                "affected_operations": affected_ops
            },
            "reoptimized_schedule": reopt_res['schedule'],
            "new_makespan": reopt_res['makespan'],
            "validation": validation_res,
            "simulation": sim_res
        }

if __name__ == "__main__":
    print("ScheduleReoptimizer loaded.")
