class AIProductionAssistant:
    """
    Data-driven AI Production Assistant.
    Analyzes actual schedule, machine utilization, waiting jobs, and breakdown impacts
    to produce structured, explainable production insights and actionable recommendations.
    """
    def __init__(self, schedule, jobs, machines, simulation_results=None, disruption_results=None):
        self.schedule = schedule
        self.jobs = {j['Job_ID']: j for j in jobs}
        self.machines = {m['Machine_ID']: m for m in machines}
        self.sim = simulation_results or {}
        self.disruption = disruption_results or {}

    def generate_insights(self):
        insights = []

        # 1. BOTTLENECK INSIGHT
        bottleneck = self.sim.get("bottleneck_machine", "N/A")
        if bottleneck != "N/A" and bottleneck in self.machines:
            m_name = self.machines[bottleneck]['Machine_Name']
            util = self.sim.get("machine_utilization", {}).get(bottleneck, 0.0)
            insights.append({
                "id": "INS-001",
                "category": "BOTTLENECK",
                "severity": "HIGH",
                "title": f"Production Bottleneck Detected: {bottleneck} ({m_name})",
                "reason": f"Machine {bottleneck} has the highest workload utilization ({util}%) and constraints overall plant throughput.",
                "recommendation": "Consider re-allocating compatible process routing operations or optimizing shift capacity."
            })

        # 2. DELAY RISK INSIGHT
        delayed_jobs = self.sim.get("delayed_jobs", 0)
        if delayed_jobs > 0:
            insights.append({
                "id": "INS-002",
                "category": "DELAY RISK",
                "severity": "CRITICAL",
                "title": f"{delayed_jobs} Production Orders at Risk of Delay",
                "reason": "Simulated order completion times exceed scheduled due date deadlines.",
                "recommendation": "Execute CP-SAT priority re-optimization or extend shift hours."
            })

        # 3. MACHINE UTILIZATION IMBALANCE
        utils = self.sim.get("machine_utilization", {})
        if utils:
            max_m = max(utils.items(), key=lambda x: x[1])
            min_m = min(utils.items(), key=lambda x: x[1])
            if max_m[1] - min_m[1] > 20:
                insights.append({
                    "id": "INS-003",
                    "category": "MACHINE UTILIZATION",
                    "severity": "MEDIUM",
                    "title": f"Workload Imbalance Between Workstations ({max_m[0]} vs {min_m[0]})",
                    "reason": f"Machine {max_m[0]} is running at {max_m[1]}% utilization while {min_m[0]} is at {min_m[1]}%.",
                    "recommendation": "Balance operation load by shifting compatible packaging/assembly sequences."
                })

        # 4. BREAKDOWN IMPACT INSIGHT
        if self.disruption:
            m_broken = self.disruption.get("disruption", {}).get("machine_id")
            aff_ops = self.disruption.get("disruption", {}).get("affected_operations", [])
            if m_broken:
                insights.append({
                    "id": "INS-004",
                    "category": "BREAKDOWN IMPACT",
                    "severity": "CRITICAL",
                    "title": f"Machine Incident Impact on Workstation {m_broken}",
                    "reason": f"Unscheduled breakdown on {m_broken} disrupted {len(aff_ops)} planned operations.",
                    "recommendation": "Trigger automatic CP-SAT re-planning to generate a new feasible schedule."
                })

        # 5. PRODUCTION PROGRESS INSIGHT
        comp_jobs = self.sim.get("completed_jobs", 0)
        total_jobs = len(self.jobs)
        if total_jobs > 0:
            pct = round((comp_jobs / total_jobs) * 100, 1)
            insights.append({
                "id": "INS-005",
                "category": "PRODUCTION PROGRESS",
                "severity": "INFO",
                "title": f"Plant Production Status: {pct}% Orders Scheduled",
                "reason": f"{comp_jobs} of {total_jobs} total production orders are fully scheduled on active workstations.",
                "recommendation": "Maintain standard shift monitoring."
            })

        return insights

if __name__ == "__main__":
    print("AIProductionAssistant loaded.")
