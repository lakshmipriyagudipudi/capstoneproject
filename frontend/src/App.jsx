import React, { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000/api";

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');

  // Plan History State
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Machine Monitoring State
  const [machineMonitoring, setMachineMonitoring] = useState(null);
  const [monitoringLoading, setMonitoringLoading] = useState(false);
  const [selectedMachineId, setSelectedMachineId] = useState(null);
  const [machineHistoryTab, setMachineHistoryTab] = useState('runs'); // 'runs' | 'maintenance' | 'operations'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Active & Draft Schedule State
  const [activeSchedule, setActiveSchedule] = useState(null);
  const [schedulesList, setSchedulesList] = useState([]);
  const [activating, setActivating] = useState(false);

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [savingJob, setSavingJob] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState("");

  // New Order Modal State
  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);
  const [newOrderData, setNewOrderData] = useState({
    job_id: `ORD-${Math.floor(1000 + Math.random() * 9000)}`,
    product_id: 'P01',
    quantity: 25,
    priority: 'High',
    release_date: '2026-09-21',
    due_date: '2026-09-24 17:00'
  });

  // Digital Twin Simulation State & STEP Control
  const [simState, setSimState] = useState('Ready'); // Ready, Running, Paused, Completed
  const [simStepIndex, setSimStepIndex] = useState(0);
  const [simSpeed, setSimSpeed] = useState(200); // 500=Slow, 200=Normal, 50=Fast

  // Incident & Re-plan State
  const [selectedIncidentMachine, setSelectedIncidentMachine] = useState("M02");
  const [breakdownStart, setBreakdownStart] = useState(15.0);
  const [breakdownEnd, setBreakdownEnd] = useState(25.0);
  const [replanning, setReplanning] = useState(false);
  const [replanResult, setReplanResult] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
    if (activeTab === 'monitoring') fetchMachineMonitoring();
  }, [activeTab]);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/results`);
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const json = await res.json();
      setData(json);
      setActiveSchedule(json.active_schedule);
      setSchedulesList(json.schedules || []);
    } catch (err) {
      console.error("Fetch Error:", err);
      setError(err.message || "Failed to connect to FastAPI backend server");
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`${API_BASE}/schedules/history`);
      if (!res.ok) throw new Error(`History fetch failed: ${res.status}`);
      const json = await res.json();
      setHistoryData(json);
    } catch (err) {
      console.error("History fetch error:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchMachineMonitoring = async () => {
    setMonitoringLoading(true);
    try {
      const res = await fetch(`${API_BASE}/machines/monitoring`);
      if (!res.ok) throw new Error(`Machine monitoring fetch failed: ${res.status}`);
      const json = await res.json();
      setMachineMonitoring(json);
      if (json.machines?.length && !selectedMachineId) {
        setSelectedMachineId(json.machines[0].machine_id);
      }
    } catch (err) {
      console.error("Machine monitoring fetch error:", err);
    } finally {
      setMonitoringLoading(false);
    }
  };

  const handleSeedHistory = async () => {
    if (!window.confirm("This will generate 5 diverse schedule variants (FCFS, CP-SAT fast, breakdowns, optimal) and add them to history. Continue?")) return;
    setSeeding(true);
    try {
      const res = await fetch(`${API_BASE}/seed-history`, { method: 'POST' });
      if (!res.ok) throw new Error("Seed failed");
      const json = await res.json();
      setSaveSuccessMsg(`✓ ${json.message} Makespan spread: ${json.makespan_range.spread_hrs} hrs`);
      setTimeout(() => setSaveSuccessMsg(""), 7000);
      await fetchHistory();
    } catch (err) {
      alert("Seed error: " + err.message);
    } finally {
      setSeeding(false);
    }
  };

  // --- Schedule Activation Handler ---
  const handleActivateSchedule = async (scheduleId) => {
    setActivating(true);
    try {
      const res = await fetch(`${API_BASE}/schedules/${scheduleId}/activate`, { method: 'POST' });
      if (!res.ok) throw new Error("Failed to activate schedule");
      setSaveSuccessMsg(`✓ Schedule ${scheduleId} is now SET AS ACTIVE PRODUCTION SCHEDULE!`);
      await fetchDashboardData();
      setTimeout(() => setSaveSuccessMsg(""), 5000);
    } catch (err) {
      alert("Activation Error: " + err.message);
    } finally {
      setActivating(false);
    }
  };

  // --- CRUD Handlers ---
  const handleOpenEditJob = (job) => {
    setEditingJob({
      job_id: job.Job_ID,
      product_id: job.Product_ID,
      quantity: job.Quantity,
      priority: job.Priority,
      release_date: job.Release_Date,
      due_date: job.Due_Date
    });
    setEditModalOpen(true);
  };

  const handleSaveJobEdit = async (e) => {
    e.preventDefault();
    setSavingJob(true);
    try {
      const res = await fetch(`${API_BASE}/jobs/${editingJob.job_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingJob)
      });
      if (!res.ok) throw new Error("Failed to update order in database");
      
      setSaveSuccessMsg(`✓ Order ${editingJob.job_id} updated in database! Click "PLAN PRODUCTION" to generate a new schedule.`);
      setEditModalOpen(false);
      await fetchDashboardData();
      setTimeout(() => setSaveSuccessMsg(""), 6000);
    } catch (err) {
      alert("Error saving job: " + err.message);
    } finally {
      setSavingJob(false);
    }
  };

  const handleCreateNewOrder = async (e) => {
    e.preventDefault();
    setSavingJob(true);
    try {
      const res = await fetch(`${API_BASE}/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrderData)
      });
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.detail || "Failed to create new order");
      }
      setSaveSuccessMsg(`✓ Order ${newOrderData.job_id} created in SQLite DB!`);
      setNewOrderModalOpen(false);
      await fetchDashboardData();
      setTimeout(() => setSaveSuccessMsg(""), 6000);
    } catch (err) {
      alert("Error creating order: " + err.message);
    } finally {
      setSavingJob(false);
    }
  };

  const handleDeleteJob = async (jobId) => {
    if (!window.confirm(`Are you sure you want to delete order ${jobId}?`)) return;
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("Failed to delete order");
      setSaveSuccessMsg(`✓ Order ${jobId} deleted from database.`);
      await fetchDashboardData();
      setTimeout(() => setSaveSuccessMsg(""), 5000);
    } catch (err) {
      alert("Error deleting job: " + err.message);
    }
  };

  const handlePlanProduction = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/plan-production`, { method: 'POST' });
      if (!res.ok) throw new Error("Production planning failed");
      const json = await res.json();
      await fetchDashboardData();
      setActiveTab('plan');
      alert(`✓ New Draft Schedule ${json.schedule_id} generated! Review and click "SET AS ACTIVE SCHEDULE".`);
    } catch (err) {
      alert("Planning Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRunReplan = async () => {
    setReplanning(true);
    try {
      const res = await fetch(`${API_BASE}/reoptimize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machine_id: selectedIncidentMachine,
          breakdown_start: parseFloat(breakdownStart),
          breakdown_end: parseFloat(breakdownEnd),
          reason: "Unscheduled Machine Breakdown"
        })
      });
      if (!res.ok) throw new Error("Re-plan failed");
      const json = await res.json();
      setReplanResult(json);
      await fetchDashboardData();
    } catch (err) {
      alert("Re-plan Error: " + err.message);
    } finally {
      setReplanning(false);
    }
  };

  const { forecast, jobs, machines, simulation, ai_insights } = data || {};

  // --- Simulation STEP & Play Controls ---
  const fullEventStream = simulation?.event_stream || [];

  const handleStartSim = () => {
    setSimState('Running');
  };

  useEffect(() => {
    let interval = null;
    if (simState === 'Running') {
      interval = setInterval(() => {
        setSimStepIndex(prev => {
          if (prev + 1 >= fullEventStream.length) {
            setSimState('Completed');
            return fullEventStream.length - 1;
          }
          return prev + 1;
        });
      }, simSpeed);
    }
    return () => clearInterval(interval);
  }, [simState, simSpeed, fullEventStream.length]);

  const handlePauseSim = () => setSimState('Paused');
  const handleResetSim = () => { setSimState('Ready'); setSimStepIndex(0); };
  const handleStepSim = () => {
    if (simStepIndex + 1 < fullEventStream.length) {
      setSimStepIndex(prev => prev + 1);
    } else {
      setSimState('Completed');
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950 text-slate-100 font-sans">
        <div className="text-center p-8 bg-slate-900 rounded-xl border border-slate-800 shadow-2xl">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-indigo-500 border-t-transparent mx-auto mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-1">Loading Plant Control System</h2>
          <p className="text-xs text-slate-400">Connecting to SQLite Database & Active Production Schedule...</p>
        </div>
      </div>
    );
  }

  const testResults = forecast?.test_results || [];
  const activeSchedData = activeSchedule?.schedule || [];
  const activeMakespan = activeSchedule?.makespan || 0;

  const currentEvent = fullEventStream[simStepIndex] || null;
  const visibleEvents = fullEventStream.slice(0, simStepIndex + 1);

  const utilizationChartData = simulation?.machine_utilization
    ? Object.entries(simulation.machine_utilization).map(([m, val]) => ({
        machine: m,
        utilization: val
      }))
    : [];

  const reoptUtilizationChartData = replanResult?.simulation?.machine_utilization
    ? Object.entries(replanResult.simulation.machine_utilization).map(([m, val]) => ({
        machine: m,
        utilization: val
      }))
    : [];

  const avgUtilization = machines?.length
    ? (Object.values(simulation?.machine_utilization || {}).reduce((a, b) => a + b, 0) / machines.length).toFixed(1)
    : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased">
      {/* Industrial Top Control Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex flex-wrap justify-between items-center gap-4 sticky top-0 z-40">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🏭</span>
            <h1 className="text-lg font-bold text-white tracking-wide uppercase">
              Smart Electronics Manufacturing Control Center
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">Plant: Electronics Assembly Line 1 • Smartphone Manufacturing Platform</p>
        </div>

        {/* Global Active Schedule Indicator */}
        <div className="flex items-center gap-3">
          {activeSchedule ? (
            <div className="bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <div>
                <p className="text-slate-400 text-[10px] uppercase font-bold">Active Plan</p>
                <p className="font-bold text-emerald-300">{activeSchedule.schedule_id} <span className="text-slate-400 font-normal">({activeSchedule.makespan} hrs)</span></p>
              </div>
            </div>
          ) : (
            <div className="bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-lg text-xs text-amber-300 font-bold">
              ⚠ NO ACTIVE PLAN
            </div>
          )}
          <button onClick={handlePlanProduction} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-md transition shadow flex items-center gap-1.5">
            <span>⚡</span> PLAN PRODUCTION
          </button>
        </div>
      </header>

      {/* Success Notification Banner */}
      {saveSuccessMsg && (
        <div className="bg-emerald-500/20 border-b border-emerald-500/40 px-6 py-2.5 text-xs text-emerald-300 font-semibold flex justify-between items-center">
          <span>{saveSuccessMsg}</span>
          <button onClick={() => setSaveSuccessMsg("")} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Primary Industrial Navigation */}
      <nav className="bg-slate-900/80 border-b border-slate-800 px-6 flex gap-1 overflow-x-auto">
        {[
          { id: 'overview', label: 'PLANT OVERVIEW' },
          { id: 'orders', label: 'PRODUCTION ORDERS' },
          { id: 'forecast', label: 'DEMAND FORECAST' },
          { id: 'plan', label: 'PRODUCTION PLAN' },
          { id: 'history', label: '📋 PLAN HISTORY' },
          { id: 'schedule', label: 'FACTORY SCHEDULE' },
          { id: 'monitoring', label: 'MACHINE MONITORING' },
          { id: 'twin', label: 'DIGITAL TWIN' },
          { id: 'incidents', label: 'INCIDENTS' },
          { id: 'assistant', label: 'AI ASSISTANT' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-xs font-bold transition border-b-2 whitespace-nowrap ${
              activeTab === tab.id
                ? 'border-indigo-500 text-indigo-400 bg-slate-800/80'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Main Body */}
      <main className="p-6 max-w-7xl mx-auto space-y-6">

        {/* 1. PLANT OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 shadow">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Active Orders</p>
                <p className="text-2xl font-black text-white mt-1">{jobs?.length || 0}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">SQLite DB Orders</p>
              </div>
              <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 shadow">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Workstations</p>
                <p className="text-2xl font-black text-white mt-1">{machines?.length || 0}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Cell Workstations</p>
              </div>
              <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 shadow">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Active Makespan</p>
                <p className="text-2xl font-black text-emerald-400 mt-1">{activeMakespan} <span className="text-xs font-normal text-slate-400">hrs</span></p>
                <p className="text-[10px] text-emerald-500/80 mt-0.5">{activeSchedule?.schedule_id || 'N/A'}</p>
              </div>
              <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 shadow">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Completed Units</p>
                <p className="text-2xl font-black text-indigo-400 mt-1">{simulation?.completed_jobs || 0} <span className="text-xs font-normal text-slate-400">/ {jobs?.length}</span></p>
                <p className="text-[10px] text-indigo-400/80 mt-0.5">Digital Twin Measured</p>
              </div>
              <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 shadow">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">On-Time Rate</p>
                <p className="text-2xl font-black text-emerald-400 mt-1">100%</p>
                <p className="text-[10px] text-slate-500 mt-0.5">0 Delayed Orders</p>
              </div>
              <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 shadow">
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Current Bottleneck</p>
                <p className="text-xl font-bold text-amber-400 mt-1 truncate">{simulation?.bottleneck_machine || 'N/A'}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Highest Workload</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wide">Active Production Schedule: {activeSchedule?.schedule_id || 'None'}</h3>
                  <span className="px-2.5 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold rounded">
                    ● ACTIVE IN DIGITAL TWIN
                  </span>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Planned Schedule Completion</span>
                    <span className="text-emerald-400 font-bold">{activeMakespan} Hours</span>
                  </div>
                  <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-3 rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-400 mb-2 uppercase">Cell Workstations</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {machines?.map(m => (
                      <div key={m.Machine_ID} className="bg-slate-800 p-3 rounded border border-slate-700">
                        <p className="text-xs font-bold text-white truncate">{m.Machine_ID} — {m.Machine_Name}</p>
                        <span className="inline-block mt-1 px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold rounded">
                          ● AVAILABLE
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>🤖</span> AI Production Assistant
                </h3>
                {ai_insights && ai_insights.length > 0 ? (
                  <div className="bg-slate-800 p-4 rounded border border-slate-700 space-y-2 text-xs">
                    <span className="px-2 py-0.5 bg-amber-500/20 text-amber-400 font-bold rounded text-[10px]">
                      {ai_insights[0].category}
                    </span>
                    <p className="font-bold text-white mt-1">{ai_insights[0].title}</p>
                    <p className="text-slate-400">{ai_insights[0].reason}</p>
                    <p className="text-indigo-400 font-semibold text-[11px] mt-2">👉 {ai_insights[0].recommendation}</p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No critical alerts detected.</p>
                )}
                <button onClick={() => setActiveTab('assistant')} className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded transition">
                  View All Production Recommendations →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. PRODUCTION ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">Production Orders (SQLite Database Source of Truth)</h2>
              <button onClick={() => setNewOrderModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded transition shadow">
                + NEW PRODUCTION ORDER
              </button>
            </div>

            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 overflow-x-auto shadow">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-800 text-slate-400 uppercase">
                  <tr>
                    <th className="p-3">Order ID</th>
                    <th className="p-3">Product ID</th>
                    <th className="p-3">Quantity</th>
                    <th className="p-3">Priority</th>
                    <th className="p-3">Release Date</th>
                    <th className="p-3">Due Date</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {jobs?.map(j => (
                    <tr key={j.Job_ID} className="hover:bg-slate-800/50">
                      <td className="p-3 font-bold text-indigo-400">{j.Job_ID}</td>
                      <td className="p-3 text-white">{j.Product_ID === 'P01' ? 'Smartphone X1' : j.Product_ID === 'P02' ? 'Smartphone X2' : 'Smartphone X3'} ({j.Product_ID})</td>
                      <td className="p-3 font-bold text-white">{j.Quantity} units</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${j.Priority === 'High' ? 'bg-red-500/20 text-red-400' : j.Priority === 'Medium' ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-300'}`}>
                          {j.Priority}
                        </span>
                      </td>
                      <td className="p-3 text-slate-400">{j.Release_Date}</td>
                      <td className="p-3 text-slate-400">{j.Due_Date}</td>
                      <td className="p-3 flex gap-2">
                        <button onClick={() => handleOpenEditJob(j)} className="bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white px-2.5 py-1 rounded text-[11px] font-semibold border border-indigo-500/40 transition">
                          Edit DB
                        </button>
                        <button onClick={() => handleDeleteJob(j.Job_ID)} className="bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white px-2.5 py-1 rounded text-[11px] font-semibold border border-red-500/30 transition">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. DEMAND FORECAST */}
        {activeTab === 'forecast' && (() => {
          const exp = forecast?.explanation;
          const opFc = forecast?.operational_forecast;
          const schedFc = opFc?.schedule_forecast;
          const macUtilFc = opFc?.machine_utilization_forecast || [];
          const prodExp = exp?.product_explanations || {};

          return (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">
                  Demand Forecast, Machine Utilisation &amp; Schedule Projection
                </h2>
                {exp && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded font-bold">
                      Model Accuracy (R²): {exp.model_accuracy_r2}%
                    </span>
                    <span className="px-2.5 py-1 bg-slate-800 text-slate-300 border border-slate-700 rounded font-bold">
                      Avg Error: ±{exp.model_accuracy_mae} units
                    </span>
                  </div>
                )}
              </div>

              {/* Plain-English Overall Forecast Summary */}
              {exp?.overall_summary && (
                <div className="bg-indigo-950/40 border border-indigo-500/30 p-4 rounded-lg space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="text-xl">🧠</span>
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-indigo-300 uppercase">What This Forecast Means (Plain-English Summary)</p>
                      <p className="text-xs text-slate-200 leading-relaxed">{exp.overall_summary}</p>
                    </div>
                  </div>
                  {exp.top_3_drivers?.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-indigo-500/20">
                      {exp.top_3_drivers.map((d, idx) => (
                        <div key={d.feature} className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-slate-300 font-bold">#{idx + 1} {d.label}</span>
                            <span className="text-emerald-400 font-bold">{d.importance}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, d.importance)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Product Demand Cards with Plain-English Explanation */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {forecast?.future_forecast && Object.entries(forecast.future_forecast).map(([prod, val]) => {
                  const pe = prodExp[prod];
                  const prodLabel = prod === 'P01' ? 'Smartphone X1 (P01)' : prod === 'P02' ? 'Smartphone X2 (P02)' : 'Smartphone X3 (P03)';
                  return (
                    <div key={prod} className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-400 uppercase">{prodLabel}</p>
                          <p className="text-3xl font-black text-indigo-400 mt-1">{val} units</p>
                        </div>
                        {pe && (
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            pe.trend_icon === '↑' ? 'bg-emerald-500/20 text-emerald-400' :
                            pe.trend_icon === '↓' ? 'bg-rose-500/20 text-rose-400' :
                            'bg-slate-800 text-slate-300'
                          }`}>
                            {pe.trend_icon} {pe.trend_direction.split(' ')[0]}
                          </span>
                        )}
                      </div>

                      {pe ? (
                        <>
                          <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-800/70 p-2.5 rounded">
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase">Last Actual</span>
                              <span className="font-bold text-white">{pe.last_actual_demand} units</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase">7-Day Avg</span>
                              <span className="font-bold text-sky-400">{pe.rolling_7day_avg} units</span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">{pe.narrative}</p>
                        </>
                      ) : (
                        <p className="text-[10px] text-slate-500">Forecasted Demand Horizon</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Schedule Forecast Section */}
              {schedFc && (
                <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <h3 className="text-sm font-bold text-white uppercase">📅 Schedule Forecast (Impact on Production Plan)</h3>
                    <span className="text-[11px] text-slate-400">Projected via Calendar-Aware CP-SAT Solver</span>
                  </div>

                  <p className="text-xs text-slate-200 bg-slate-800/80 p-3.5 rounded border border-slate-700 leading-relaxed">
                    {schedFc.summary}
                  </p>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div className="bg-slate-800 p-3.5 rounded border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase block">Projected Makespan</span>
                      <span className="text-xl font-black text-emerald-400">{schedFc.projected_makespan_hrs} hrs</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Current: {schedFc.current_makespan_hrs} hrs ({schedFc.makespan_delta_hrs >= 0 ? `+${schedFc.makespan_delta_hrs}` : schedFc.makespan_delta_hrs}h)
                      </span>
                    </div>
                    <div className="bg-slate-800 p-3.5 rounded border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase block">Projected Jobs &amp; Ops</span>
                      <span className="text-xl font-black text-white">{schedFc.projected_jobs_count} jobs</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">{schedFc.projected_operations_count} operations ({schedFc.total_forecasted_units} units)</span>
                    </div>
                    <div className="bg-slate-800 p-3.5 rounded border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase block">Total Machine Work</span>
                      <span className="text-xl font-black text-sky-400">{schedFc.projected_total_work_hours} hrs</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">~{schedFc.estimated_calendar_days} calendar days</span>
                    </div>
                    <div className="bg-slate-800 p-3.5 rounded border border-slate-700">
                      <span className="text-[10px] text-slate-400 uppercase block">Forecasted Bottleneck</span>
                      <span className="text-xl font-black text-amber-400">{schedFc.projected_bottleneck_machine}</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Avg Floor Util: {schedFc.projected_avg_utilization_pct}%</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Machine Utilisation Forecast (Chart + Table) */}
              {macUtilFc.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                    <h3 className="text-sm font-bold text-white">Forecasted vs Current Machine Utilisation (%)</h3>
                    <p className="text-[11px] text-slate-400">
                      Compares how busy each workstation cell is today against the predicted demand workload.
                    </p>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={macUtilFc}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="machine_id" stroke="#94a3b8" fontSize={11} />
                          <YAxis stroke="#94a3b8" fontSize={11} unit="%" />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="current_utilization_pct" name="Current Utilisation %" fill="#64748b" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="projected_utilization_pct" name="Forecasted Utilisation %" fill="#10b981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-6 bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                    <h3 className="text-sm font-bold text-white">Machine Capacity &amp; Load Outlook</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-800 text-slate-400 uppercase text-[10px]">
                          <tr>
                            <th className="p-2.5">Machine</th>
                            <th className="p-2.5">Work</th>
                            <th className="p-2.5">Current</th>
                            <th className="p-2.5">Forecast</th>
                            <th className="p-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {macUtilFc.map(m => (
                            <tr key={m.machine_id} className="hover:bg-slate-800/50">
                              <td className="p-2.5">
                                <p className="font-bold text-white">{m.machine_id} — {m.machine_name}</p>
                                <p className="text-[10px] text-slate-400">{m.machine_type} · {m.projected_operations_count} ops</p>
                              </td>
                              <td className="p-2.5 text-sky-400 font-bold">{m.projected_workload_hours} hrs</td>
                              <td className="p-2.5 text-slate-400">{m.current_utilization_pct}%</td>
                              <td className="p-2.5 font-bold text-emerald-400">
                                {m.projected_utilization_pct}%
                                <span className={`ml-1 text-[10px] ${m.utilization_delta_pct >= 0 ? 'text-amber-400' : 'text-sky-400'}`}>
                                  ({m.utilization_delta_pct >= 0 ? `+${m.utilization_delta_pct}` : m.utilization_delta_pct}%)
                                </span>
                              </td>
                              <td className="p-2.5">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  m.load_status === 'High Load' ? 'bg-amber-500/20 text-amber-300' :
                                  m.load_status === 'Moderate Load' ? 'bg-indigo-500/20 text-indigo-300' :
                                  m.load_status === 'Light Load' ? 'bg-emerald-500/20 text-emerald-300' :
                                  'bg-slate-800 text-slate-400'
                                }`}>
                                  {m.load_status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Historical vs Random Forest Demand Chart */}
              <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4 shadow">
                <div>
                  <h3 className="text-sm font-bold text-white">Historical Demand vs Random Forest Predicted Demand</h3>
                  <p className="text-[11px] text-slate-400">Backtest comparison showing how closely the AI model tracks actual historical orders.</p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={testResults.slice(0, 30)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="Date" stroke="#64748b" tick={{ fontSize: 10 }} />
                      <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line type="monotone" dataKey="Historical_Demand" name="Actual Historical Demand" stroke="#f59e0b" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="RF_Prediction" name="Random Forest Demand Forecast" stroke="#10b981" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 4. PRODUCTION PLAN */}
        {activeTab === 'plan' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">Production Planning & Schedule Versions</h2>
              <button onClick={handlePlanProduction} className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2 rounded transition">
                + GENERATE NEW PRODUCTION PLAN
              </button>
            </div>

            {/* Schedules Versions Table & Activation Controls */}
            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4 shadow">
              <h3 className="text-xs font-bold text-slate-300 uppercase">Production Schedule Versions</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800 text-slate-400 uppercase">
                    <tr>
                      <th className="p-3">Schedule ID</th>
                      <th className="p-3">Created At</th>
                      <th className="p-3">Makespan</th>
                      <th className="p-3">Source Engine</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {schedulesList.map(s => (
                      <tr key={s.schedule_id} className={s.status === 'ACTIVE' ? 'bg-emerald-500/10 font-bold' : ''}>
                        <td className="p-3 text-indigo-400 font-bold">{s.schedule_id}</td>
                        <td className="p-3 text-slate-400">{s.created_at}</td>
                        <td className="p-3 text-emerald-400">{s.makespan} hrs</td>
                        <td className="p-3 text-slate-400">{s.source}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'}`}>
                            ● {s.status}
                          </span>
                        </td>
                        <td className="p-3">
                          {s.status === 'ACTIVE' ? (
                            <span className="text-emerald-400 font-bold text-[11px]">✓ ACTIVE PLAN</span>
                          ) : (
                            <button
                              onClick={() => handleActivateSchedule(s.schedule_id)}
                              disabled={activating}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] px-3 py-1 rounded shadow transition"
                            >
                              SET AS ACTIVE SCHEDULE
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. FACTORY SCHEDULE (GANTT) */}
        {activeTab === 'schedule' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">Active Factory Schedule Timeline (Gantt)</h2>
              {activeSchedule && (
                <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs px-3 py-1 rounded font-bold">
                  ACTIVE: {activeSchedule.schedule_id} ({activeSchedule.makespan} hrs)
                </span>
              )}
            </div>

            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4 shadow">
              <div className="space-y-3">
                {machines?.map(m => {
                  const mTasks = activeSchedData.filter(t => t.Machine_ID === m.Machine_ID);
                  return (
                    <div key={m.Machine_ID} className="bg-slate-800 p-3 rounded border border-slate-700">
                      <div className="flex justify-between items-center mb-1 text-xs">
                        <span className="font-bold text-white">{m.Machine_ID} — {m.Machine_Name}</span>
                        <span className="text-slate-400">{mTasks.length} operations</span>
                      </div>
                      <div className="relative h-8 bg-slate-900 rounded overflow-hidden flex items-center">
                        {mTasks.map(t => (
                          <div
                            key={t.Operation_ID}
                            className="absolute h-6 rounded bg-indigo-600 border border-indigo-400 flex items-center justify-center text-[10px] font-bold text-white px-1 shadow truncate"
                            style={{
                              left: `${(t.Start_Time / Math.max(1, activeMakespan)) * 100}%`,
                              width: `${(t.Processing_Time / Math.max(1, activeMakespan)) * 100}%`
                            }}
                            title={`${t.Job_ID} (${t.Operation_ID}) [${t.Start_Time}h - ${t.End_Time}h]`}
                          >
                            {t.Job_ID}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 6. MACHINE MONITORING */}
        {activeTab === 'monitoring' && (() => {
          const monSummary = machineMonitoring?.summary;
          const monMachines = machineMonitoring?.machines || [];
          const selectedMachine = monMachines.find(m => m.machine_id === selectedMachineId) || monMachines[0] || null;
          const effTrendData = selectedMachine
            ? [...(selectedMachine.schedule_history || [])].reverse().map((s, idx) => ({
                run: `#${idx + 1}`,
                schedule_id: s.schedule_id,
                efficiency: s.efficiency_pct,
                workload: s.workload_hours,
              }))
            : [];

          return (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">
                  Machine Monitoring, Efficiencies, Workloads &amp; History
                </h2>
                <button
                  onClick={fetchMachineMonitoring}
                  disabled={monitoringLoading}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded border border-slate-700 transition"
                >
                  {monitoringLoading ? 'Refreshing...' : '↻ Refresh Telemetry'}
                </button>
              </div>

              {/* Summary KPIs */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-900 p-4 rounded-lg border border-slate-800">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Workstation Cells</p>
                  <p className="text-2xl font-black text-white mt-1">{monSummary?.total_machines ?? machines?.length ?? 0}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Active Schedule: {monSummary?.active_schedule_id || 'N/A'}</p>
                </div>
                <div className="bg-slate-900 p-4 rounded-lg border border-slate-800">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Total Active Workload</p>
                  <p className="text-2xl font-black text-indigo-400 mt-1">{monSummary?.total_active_workload_hours ?? 0} hrs</p>
                  <p className="text-[11px] text-slate-400 mt-1">Makespan: {monSummary?.active_makespan ?? 0} hrs</p>
                </div>
                <div className="bg-slate-900 p-4 rounded-lg border border-slate-800">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Avg Machine Efficiency</p>
                  <p className="text-2xl font-black text-emerald-400 mt-1">{monSummary?.avg_active_efficiency_pct ?? 0}%</p>
                  <p className="text-[11px] text-slate-400 mt-1">Across active floor cells</p>
                </div>
                <div className="bg-slate-900 p-4 rounded-lg border border-slate-800">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Bottleneck &amp; Events</p>
                  <p className="text-2xl font-black text-amber-400 mt-1">{monSummary?.bottleneck_machine_id || 'N/A'}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {monSummary?.total_maintenance_events ?? 0} Maint · {monSummary?.total_disruptions ?? 0} Breakdowns
                  </p>
                </div>
              </div>

              {/* Charts Row: Efficiency & Workload */}
              {monMachines.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-slate-900 p-5 rounded-lg border border-slate-800">
                    <h3 className="text-xs font-bold text-white uppercase mb-3">
                      Machine Efficiency (Active vs Historical Avg %)
                    </h3>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={monMachines}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="machine_id" stroke="#94a3b8" fontSize={11} />
                          <YAxis stroke="#94a3b8" fontSize={11} unit="%" />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="active_efficiency_pct" name="Active Efficiency %" fill="#10b981" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="avg_efficiency_pct" name="Historical Avg %" fill="#6366f1" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-slate-900 p-5 rounded-lg border border-slate-800">
                    <h3 className="text-xs font-bold text-white uppercase mb-3">
                      Machine Workload Distribution (Active vs Queued Hours)
                    </h3>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={monMachines}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="machine_id" stroke="#94a3b8" fontSize={11} />
                          <YAxis stroke="#94a3b8" fontSize={11} unit="h" />
                          <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="active_workload_hours" name="Active Workload (hrs)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="queued_workload_hours" name="Queued Workload (hrs)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* Workstation Cells List + Selected Machine Deep-Dive */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Machine Cards */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                    <h3 className="text-sm font-bold text-white uppercase">Workstation Cells (Select to Inspect)</h3>
                    <div className="space-y-2.5 text-xs">
                      {monMachines.map(m => {
                        const isSelected = selectedMachine?.machine_id === m.machine_id;
                        const isBottleneck = monSummary?.bottleneck_machine_id === m.machine_id;
                        return (
                          <button
                            key={m.machine_id}
                            type="button"
                            onClick={() => setSelectedMachineId(m.machine_id)}
                            className={`w-full text-left p-3.5 rounded-lg border transition ${
                              isSelected
                                ? 'bg-indigo-950/60 border-indigo-500 shadow-lg'
                                : 'bg-slate-800/80 border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            <div className="flex justify-between items-start gap-2">
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-bold text-white">{m.machine_id} — {m.machine_name}</p>
                                  {isBottleneck && (
                                    <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 rounded text-[9px] font-bold uppercase">
                                      Bottleneck
                                    </span>
                                  )}
                                </div>
                                <p className="text-slate-400 text-[10px] mt-0.5">{m.machine_type} Workstation · Cap: {m.capacity}</p>
                              </div>
                              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded font-bold text-[10px] shrink-0">
                                ● {m.availability_status}
                              </span>
                            </div>

                            <p className="text-slate-300 text-[11px] mt-2 line-clamp-2">{m.description}</p>

                            <div className="grid grid-cols-3 gap-2 mt-3 pt-2 border-t border-slate-700/70 text-[11px]">
                              <div>
                                <span className="text-slate-400 block text-[9px] uppercase">Efficiency</span>
                                <span className="font-bold text-emerald-400">{m.active_efficiency_pct}%</span>
                                <span className="text-slate-500 text-[10px]"> (avg {m.avg_efficiency_pct}%)</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block text-[9px] uppercase">Workload</span>
                                <span className="font-bold text-sky-400">{m.active_workload_hours} hrs</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block text-[9px] uppercase">Ops / Share</span>
                                <span className="font-bold text-slate-200">{m.active_operations_count} ops ({m.workload_share_pct}%)</span>
                              </div>
                            </div>

                            <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden mt-2">
                              <div
                                className={`h-1.5 rounded-full ${isBottleneck ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                style={{ width: `${Math.min(100, m.active_efficiency_pct)}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Factory Availability Rules */}
                  <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                    <h3 className="text-sm font-bold text-white uppercase">Factory Availability Rules</h3>
                    <div className="bg-slate-800 p-4 rounded text-xs space-y-2 text-slate-300">
                      <p>⏱️ <strong>Shift Hours:</strong> 09:00 AM – 17:00 PM (Mon–Fri)</p>
                      <p>🍱 <strong>Lunch Break:</strong> 13:00 PM – 14:00 PM (Daily)</p>
                      <p>🔧 <strong>Maintenance MT001:</strong> M02 (15:00–16:00)</p>
                    </div>
                  </div>
                </div>

                {/* Right Column: Selected Machine Deep-Dive & History */}
                <div className="lg:col-span-7 space-y-4">
                  {selectedMachine ? (
                    <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-5">
                      <div className="flex flex-wrap justify-between items-start gap-3 border-b border-slate-800 pb-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded text-xs font-bold">
                              {selectedMachine.machine_id}
                            </span>
                            <h3 className="text-base font-bold text-white">{selectedMachine.machine_name}</h3>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">
                            Type: <strong className="text-slate-200">{selectedMachine.machine_type}</strong> · Status:{' '}
                            <strong className="text-emerald-400">{selectedMachine.availability_status}</strong> · Capacity:{' '}
                            <strong className="text-slate-200">{selectedMachine.capacity} unit</strong>
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] uppercase text-slate-400 block">Peak Efficiency</span>
                          <span className="text-lg font-black text-emerald-400">{selectedMachine.peak_efficiency_pct}%</span>
                        </div>
                      </div>

                      {/* Machine Description */}
                      <div className="bg-slate-800/70 p-4 rounded-lg border border-slate-700/80">
                        <p className="text-[10px] font-bold uppercase text-indigo-400 mb-1">Machine Description &amp; Role</p>
                        <p className="text-xs text-slate-200 leading-relaxed">{selectedMachine.description}</p>
                      </div>

                      {/* Efficiency & Workload Stats */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase block">Active Efficiency</span>
                          <span className="text-lg font-black text-emerald-400">{selectedMachine.active_efficiency_pct}%</span>
                        </div>
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase block">Historical Avg</span>
                          <span className="text-lg font-black text-indigo-400">{selectedMachine.avg_efficiency_pct}%</span>
                        </div>
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase block">Active Workload</span>
                          <span className="text-lg font-black text-sky-400">{selectedMachine.active_workload_hours} hrs</span>
                        </div>
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase block">Active Ops / Jobs</span>
                          <span className="text-lg font-black text-white">
                            {selectedMachine.active_operations_count} / {selectedMachine.active_jobs_count}
                          </span>
                        </div>
                      </div>

                      {/* Efficiency & Workload Trend Chart */}
                      {effTrendData.length > 0 && (
                        <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-800">
                          <h4 className="text-xs font-bold text-slate-300 uppercase mb-3">
                            Efficiency Trend Across Schedule Runs ({selectedMachine.machine_id})
                          </h4>
                          <div className="h-44">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={effTrendData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                <XAxis dataKey="run" stroke="#94a3b8" fontSize={11} />
                                <YAxis stroke="#94a3b8" fontSize={11} unit="%" />
                                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '12px' }} />
                                <Line type="monotone" dataKey="efficiency" name="Efficiency %" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}

                      {/* History Sub-tabs */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
                          <button
                            type="button"
                            onClick={() => setMachineHistoryTab('runs')}
                            className={`px-3 py-1.5 rounded text-xs font-bold transition ${
                              machineHistoryTab === 'runs' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            Schedule Run History ({selectedMachine.schedule_history?.length || 0})
                          </button>
                          <button
                            type="button"
                            onClick={() => setMachineHistoryTab('maintenance')}
                            className={`px-3 py-1.5 rounded text-xs font-bold transition ${
                              machineHistoryTab === 'maintenance' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            Maintenance &amp; Breakdowns ({(selectedMachine.maintenance_history?.length || 0) + (selectedMachine.disruption_history?.length || 0)})
                          </button>
                          <button
                            type="button"
                            onClick={() => setMachineHistoryTab('operations')}
                            className={`px-3 py-1.5 rounded text-xs font-bold transition ${
                              machineHistoryTab === 'operations' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            Active Operations ({selectedMachine.active_operations?.length || 0})
                          </button>
                        </div>

                        {machineHistoryTab === 'runs' && (
                          <div className="overflow-x-auto max-h-64 overflow-y-auto border border-slate-800 rounded">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-800 text-slate-400 uppercase text-[10px] sticky top-0">
                                <tr>
                                  <th className="p-2.5">Schedule</th>
                                  <th className="p-2.5">Source</th>
                                  <th className="p-2.5">Status</th>
                                  <th className="p-2.5">Workload</th>
                                  <th className="p-2.5">Ops</th>
                                  <th className="p-2.5">Efficiency</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800">
                                {selectedMachine.schedule_history?.map(h => (
                                  <tr key={h.schedule_id} className="hover:bg-slate-800/50">
                                    <td className="p-2.5 font-mono text-slate-200">{h.schedule_id}</td>
                                    <td className="p-2.5 text-slate-300">{h.source}</td>
                                    <td className="p-2.5">
                                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                        h.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-300'
                                      }`}>
                                        {h.status}
                                      </span>
                                    </td>
                                    <td className="p-2.5 text-sky-400 font-bold">{h.workload_hours} hrs</td>
                                    <td className="p-2.5 text-slate-300">{h.operations_count}</td>
                                    <td className="p-2.5 text-emerald-400 font-bold">{h.efficiency_pct}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {machineHistoryTab === 'maintenance' && (
                          <div className="space-y-3 text-xs">
                            <div>
                              <h5 className="text-[11px] font-bold text-slate-300 uppercase mb-1.5">Scheduled Maintenance</h5>
                              {selectedMachine.maintenance_history?.length ? (
                                <div className="space-y-1.5">
                                  {selectedMachine.maintenance_history.map(mt => (
                                    <div key={mt.maintenance_id} className="bg-slate-800 p-3 rounded border border-slate-700 flex justify-between items-center">
                                      <div>
                                        <p className="font-bold text-white">{mt.maintenance_id} — {mt.reason}</p>
                                        <p className="text-slate-400 text-[11px]">{mt.start_datetime} → {mt.end_datetime}</p>
                                      </div>
                                      <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded text-[10px] font-bold">Planned</span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-slate-500 italic">No scheduled maintenance records for {selectedMachine.machine_id}.</p>
                              )}
                            </div>

                            <div>
                              <h5 className="text-[11px] font-bold text-slate-300 uppercase mb-1.5">Breakdown / Disruption History</h5>
                              {selectedMachine.disruption_history?.length ? (
                                <div className="space-y-1.5">
                                  {selectedMachine.disruption_history.map(d => (
                                    <div key={d.id} className="bg-rose-950/30 p-3 rounded border border-rose-500/30 flex justify-between items-center">
                                      <div>
                                        <p className="font-bold text-rose-300">{d.reason}</p>
                                        <p className="text-slate-400 text-[11px]">
                                          Window: {d.breakdown_start}h → {d.breakdown_end}h ({d.duration_hours} hrs)
                                        </p>
                                      </div>
                                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        d.resolved ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-300'
                                      }`}>
                                        {d.resolved ? 'Resolved' : 'Logged'}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-slate-500 italic">No breakdown disruptions logged for {selectedMachine.machine_id}.</p>
                              )}
                            </div>
                          </div>
                        )}

                        {machineHistoryTab === 'operations' && (
                          <div className="overflow-x-auto max-h-64 overflow-y-auto border border-slate-800 rounded">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-800 text-slate-400 uppercase text-[10px] sticky top-0">
                                <tr>
                                  <th className="p-2.5">Op ID</th>
                                  <th className="p-2.5">Job ID</th>
                                  <th className="p-2.5">Seq</th>
                                  <th className="p-2.5">Start (h)</th>
                                  <th className="p-2.5">End (h)</th>
                                  <th className="p-2.5">Duration</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800">
                                {selectedMachine.active_operations?.map(op => (
                                  <tr key={op.operation_id} className="hover:bg-slate-800/50">
                                    <td className="p-2.5 font-mono text-slate-200">{op.operation_id}</td>
                                    <td className="p-2.5 text-indigo-300 font-bold">{op.job_id}</td>
                                    <td className="p-2.5 text-slate-400">#{op.operation_sequence}</td>
                                    <td className="p-2.5 text-slate-300">{op.start_time}</td>
                                    <td className="p-2.5 text-slate-300">{op.end_time}</td>
                                    <td className="p-2.5 text-sky-400 font-bold">{op.processing_time} hrs</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-900 p-8 rounded-lg border border-slate-800 text-center text-slate-400 text-xs">
                      {monitoringLoading ? 'Loading machine telemetry...' : 'Select a machine to inspect its efficiency, workload, and history.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* 7. DIGITAL TWIN */}
        {activeTab === 'twin' && (
          <div className="space-y-6">
            {/* Active Schedule Header Card */}
            {activeSchedule ? (
              <div className="bg-emerald-500/10 border border-emerald-500/30 p-5 rounded-lg flex flex-wrap justify-between items-center gap-4">
                <div>
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 font-bold rounded text-[10px] uppercase">● ACTIVE PRODUCTION SCHEDULE</span>
                  <h3 className="text-lg font-bold text-white mt-1">Executing Schedule: {activeSchedule.schedule_id}</h3>
                  <p className="text-xs text-slate-400">Created: {activeSchedule.created_at} | Source: {activeSchedule.source} | Planned Makespan: <span className="text-emerald-400 font-bold">{activeMakespan} hrs</span></p>
                </div>
                <button onClick={() => setActiveTab('plan')} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded border border-slate-700">
                  CHANGE SCHEDULE
                </button>
              </div>
            ) : (
              <div className="bg-amber-500/10 border border-amber-500/30 p-5 rounded-lg flex justify-between items-center text-amber-300">
                <div>
                  <p className="font-bold text-sm">⚠ NO ACTIVE PRODUCTION SCHEDULE</p>
                  <p className="text-xs text-amber-400/80">Activate a production schedule before running the digital twin.</p>
                </div>
                <button onClick={() => setActiveTab('plan')} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded">
                  GO TO PRODUCTION PLAN
                </button>
              </div>
            )}

            {/* Interactive Simulation Controls */}
            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-bold">Simulation Controls:</span>
                  <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${simState === 'Running' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-800 text-slate-300'}`}>
                    ● {simState}
                  </span>
                </div>
                <div className="flex gap-2 items-center">
                  <button onClick={handleStartSim} disabled={simState === 'Running' || !activeSchedule} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white font-bold text-xs rounded transition shadow">
                    ▶ START
                  </button>
                  <button onClick={handlePauseSim} disabled={simState !== 'Running'} className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 text-white font-bold text-xs rounded transition">
                    ⏸ PAUSE
                  </button>
                  <button onClick={handleStepSim} disabled={!activeSchedule} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white font-bold text-xs rounded transition">
                    ⏯ STEP
                  </button>
                  <button onClick={handleResetSim} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs rounded transition">
                    ↻ RESET
                  </button>
                  
                  {/* Speed Selector */}
                  <select
                    value={simSpeed}
                    onChange={e => setSimSpeed(Number(e.target.value))}
                    className="bg-slate-800 border border-slate-700 text-white text-xs px-2 py-1.5 rounded"
                  >
                    <option value={600}>Slow Speed</option>
                    <option value={200}>Normal Speed</option>
                    <option value={50}>Fast Speed</option>
                  </select>
                </div>
              </div>

              {/* Step Progress Display */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Event Stream Clock</span>
                  <span className="text-indigo-400 font-bold">{simStepIndex + 1} / {fullEventStream.length} Events Executed</span>
                </div>
                <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-500 h-2.5 transition-all duration-200" style={{ width: `${((simStepIndex + 1) / Math.max(1, fullEventStream.length)) * 100}%` }}></div>
                </div>
              </div>
            </div>

            {/* Digital Factory Floor Machine Cards */}
            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase">Digital Factory Floor Workstation Cells</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {machines?.map(m => {
                  const isRunningOnM = currentEvent && currentEvent.machine_id === m.Machine_ID && currentEvent.event === 'OP_START';
                  return (
                    <div key={m.Machine_ID} className={`p-4 rounded-lg border transition ${isRunningOnM ? 'bg-indigo-900/30 border-indigo-500' : 'bg-slate-800 border-slate-700'}`}>
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-bold text-white text-xs">{m.Machine_ID}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isRunningOnM ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-900 text-slate-400'}`}>
                          {isRunningOnM ? '● RUNNING' : '● IDLE'}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-300 truncate">{m.Machine_Name}</p>
                      {isRunningOnM && (
                        <p className="text-[11px] text-indigo-400 font-bold mt-2">Processing: {currentEvent.job_id} ({currentEvent.operation_id})</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live SimPy Event Stream */}
            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-slate-300 uppercase">Live SimPy Simulation Event Stream Log</h3>
              <div className="h-48 overflow-y-auto space-y-1 bg-slate-950 p-3 rounded text-xs font-mono">
                {visibleEvents.map((evt, idx) => (
                  <p key={idx} className="text-slate-300">
                    <span className="text-indigo-400 font-bold">[{evt.formatted_time}]</span> {evt.message}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 8. INCIDENTS & RE-PLANNING */}
        {activeTab === 'incidents' && (
          <div className="space-y-6">
            <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">Machine Incident & Automatic Re-Planning</h2>
            
            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1">Workstation Machine</label>
                  <select
                    value={selectedIncidentMachine}
                    onChange={e => setSelectedIncidentMachine(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  >
                    {machines?.map(m => (
                      <option key={m.Machine_ID} value={m.Machine_ID}>{m.Machine_ID} — {m.Machine_Name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1">Downtime Start (Hour)</label>
                  <input
                    type="number"
                    value={breakdownStart}
                    onChange={e => setBreakdownStart(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1">Downtime End (Hour)</label>
                  <input
                    type="number"
                    value={breakdownEnd}
                    onChange={e => setBreakdownEnd(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
                <button
                  onClick={handleRunReplan}
                  disabled={replanning}
                  className="w-full py-2 bg-red-600 hover:bg-red-500 disabled:bg-slate-800 text-white font-bold text-xs rounded transition shadow"
                >
                  {replanning ? 'Re-planning CP-SAT...' : 'REPLAN PRODUCTION'}
                </button>
              </div>

              {replanResult && (
                <div className="p-4 bg-slate-800 border border-slate-700 rounded text-xs space-y-4 mt-4">
                  <div className="flex justify-between items-center border-b border-slate-700 pb-3">
                    <div>
                      <h4 className="font-bold text-white text-sm">New Draft Schedule Generated: {replanResult.draft_schedule_id}</h4>
                      <p className="text-slate-400 text-[11px]">Source: {replanResult.disruption?.reason} on {replanResult.disruption?.machine_id}</p>
                    </div>
                    <button
                      onClick={() => handleActivateSchedule(replanResult.draft_schedule_id)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded shadow transition"
                    >
                      ACTIVATE NEW SCHEDULE
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-900 p-3 rounded border border-slate-700">
                      <p className="text-slate-400 font-bold">CURRENT ACTIVE SCHEDULE ({replanResult.active_schedule_id})</p>
                      <p className="text-lg font-bold text-white mt-1">Makespan: {replanResult.active_makespan} hrs</p>
                    </div>
                    <div className="bg-slate-900 p-3 rounded border border-slate-700">
                      <p className="text-slate-400 font-bold">NEW RE-PLANNED SCHEDULE ({replanResult.draft_schedule_id})</p>
                      <p className="text-lg font-bold text-emerald-400 mt-1">Makespan: {replanResult.new_makespan} hrs</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-slate-400 font-bold mb-1">Affected Production Orders Impacted:</p>
                    <p className="text-amber-400 font-bold">{replanResult.disruption?.affected_orders?.join(", ") || "None"}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PLAN HISTORY TAB */}
        {activeTab === 'history' && (() => {
          const history = historyData?.history || [];
          const bestMakespanId = historyData?.best_makespan_id;
          const bestEfficiencyId = historyData?.best_efficiency_id;

          // Bar chart data: makespan comparison sorted best → worst
          const chartData = [...history]
            .filter(h => h.makespan > 0)
            .sort((a, b) => a.makespan - b.makespan)
            .map(h => ({
              id: h.schedule_id,
              makespan: h.makespan,
              efficiency: h.efficiency,
              fill: h.schedule_id === bestMakespanId ? '#10b981' : h.status === 'ACTIVE' ? '#6366f1' : '#334155',
            }));

          const sortedByEff = [...history].filter(h => h.efficiency > 0).sort((a, b) => b.efficiency - a.efficiency);
          const avgMakespan = history.length ? (history.reduce((s, h) => s + h.makespan, 0) / history.length).toFixed(1) : 0;
          const avgEff = history.length ? (history.reduce((s, h) => s + h.efficiency, 0) / history.length).toFixed(1) : 0;
          const bestPlan = history.find(h => h.schedule_id === bestMakespanId);
          const worstMakespan = history.length ? Math.max(...history.map(h => h.makespan)) : 0;
          const improvement = bestPlan && worstMakespan > 0 ? (((worstMakespan - bestPlan.makespan) / worstMakespan) * 100).toFixed(1) : 0;

          return (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex justify-between items-center">
                <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">
                  Production Plan History &amp; Optimality Comparison
                </h2>
                <button
                  onClick={fetchHistory}
                  disabled={historyLoading}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold text-xs px-4 py-2 rounded transition"
                >
                  {historyLoading ? '⟳ Refreshing...' : '⟳ REFRESH'}
                </button>
              </div>

              {/* Seed Banner */}
              <div className="bg-slate-900 border border-dashed border-amber-500/40 rounded-lg p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <p className="text-sm font-bold text-white">🌱 Generate Diverse Schedule Variants</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Creates 5 clearly different plans — FCFS Baseline · CP-SAT Quick · M01 Breakdown · M03 Breakdown · Full Optimal — so you can compare makespans &amp; efficiencies side-by-side.
                  </p>
                </div>
                <button
                  onClick={handleSeedHistory}
                  disabled={seeding || historyLoading}
                  className="bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 text-white font-bold text-xs px-5 py-2.5 rounded transition shadow whitespace-nowrap"
                >
                  {seeding ? '⚙ Generating Plans...' : '🌱 SEED DIVERSE HISTORY'}
                </button>
              </div>

              {historyLoading && (
                <div className="flex items-center justify-center h-32 text-slate-400 text-sm">
                  <div className="animate-spin rounded-full h-8 w-8 border-4 border-indigo-500 border-t-transparent mr-3"></div>
                  Loading plan history...
                </div>
              )}

              {!historyLoading && history.length === 0 && (
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-10 text-center text-slate-500 text-sm space-y-3">
                  <p>No schedule history found.</p>
                  <p className="text-xs">Click <span className="text-amber-400 font-bold">🌱 SEED DIVERSE HISTORY</span> above to generate 5 different variants instantly.</p>
                </div>
              )}

              {!historyLoading && history.length > 0 && (
                <>
                  {/* KPI Summary Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-slate-900 p-4 rounded-lg border border-slate-800">
                      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Total Plans</p>
                      <p className="text-2xl font-black text-white mt-1">{historyData.total_schedules}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">All generated versions</p>
                    </div>
                    <div className="bg-slate-900 p-4 rounded-lg border border-emerald-500/30">
                      <p className="text-emerald-400 text-[10px] font-bold uppercase tracking-wider">🏆 Best Makespan</p>
                      <p className="text-2xl font-black text-emerald-400 mt-1">{bestPlan?.makespan ?? '—'} <span className="text-xs font-normal text-slate-400">hrs</span></p>
                      <p className="text-[10px] text-emerald-500/80 mt-0.5">{bestMakespanId}</p>
                    </div>
                    <div className="bg-slate-900 p-4 rounded-lg border border-slate-800">
                      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Avg Makespan</p>
                      <p className="text-2xl font-black text-indigo-400 mt-1">{avgMakespan} <span className="text-xs font-normal text-slate-400">hrs</span></p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Across all plans</p>
                    </div>
                    <div className="bg-slate-900 p-4 rounded-lg border border-amber-500/30">
                      <p className="text-amber-400 text-[10px] font-bold uppercase tracking-wider">Best vs Worst</p>
                      <p className="text-2xl font-black text-amber-400 mt-1">{improvement}%</p>
                      <p className="text-[10px] text-slate-500 mt-0.5">Makespan improvement</p>
                    </div>
                  </div>

                  {/* Makespan Bar Chart */}
                  <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3 shadow">
                    <h3 className="text-sm font-bold text-white">Makespan Comparison — All Plans <span className="text-xs text-slate-400 font-normal">(lower = better · 🟢 Best · 🔵 Active)</span></h3>
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 4, right: 10, left: 0, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="id" stroke="#64748b" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" />
                          <YAxis stroke="#64748b" tick={{ fontSize: 10 }} unit=" h" />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: 11 }}
                            formatter={(val, name) => [`${val} hrs`, 'Makespan']}
                          />
                          <Bar dataKey="makespan" radius={[3, 3, 0, 0]}>
                            {chartData.map((entry, index) => (
                              <Cell key={index} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Efficiency Bar Chart */}
                  <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3 shadow">
                    <h3 className="text-sm font-bold text-white">Machine Efficiency Comparison <span className="text-xs text-slate-400 font-normal">(higher = better · total processing time / makespan × machines)</span></h3>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={[...chartData].sort((a, b) => b.efficiency - a.efficiency)} margin={{ top: 4, right: 10, left: 0, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                          <XAxis dataKey="id" stroke="#64748b" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" />
                          <YAxis stroke="#64748b" tick={{ fontSize: 10 }} unit="%" domain={[0, 100]} />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: 11 }}
                            formatter={(val) => [`${val}%`, 'Efficiency']}
                          />
                          <Bar dataKey="efficiency" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Full History Table */}
                  <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 shadow space-y-3">
                    <h3 className="text-sm font-bold text-white">Full Schedule History Log</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-300">
                        <thead className="bg-slate-800 text-slate-400 uppercase text-[10px]">
                          <tr>
                            <th className="p-3">Rank</th>
                            <th className="p-3">Schedule ID</th>
                            <th className="p-3">Created At</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Source</th>
                            <th className="p-3">Makespan</th>
                            <th className="p-3">Efficiency</th>
                            <th className="p-3">Total Proc. Time</th>
                            <th className="p-3">Ops</th>
                            <th className="p-3">Machines</th>
                            <th className="p-3">Badges</th>
                            <th className="p-3">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {[...history].sort((a, b) => a.makespan - b.makespan).map((h, idx) => (
                            <tr
                              key={h.schedule_id}
                              className={
                                h.is_best_makespan
                                  ? 'bg-emerald-500/10 border-l-2 border-emerald-500'
                                  : h.status === 'ACTIVE'
                                  ? 'bg-indigo-500/10 border-l-2 border-indigo-500'
                                  : 'hover:bg-slate-800/50'
                              }
                            >
                              <td className="p-3 font-black text-slate-300">#{idx + 1}</td>
                              <td className="p-3 font-bold text-indigo-400">{h.schedule_id}</td>
                              <td className="p-3 text-slate-400">{h.created_at}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  h.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                  : h.status === 'DRAFT' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                                  : 'bg-slate-800 text-slate-400'}`}>
                                  ● {h.status}
                                </span>
                              </td>
                              <td className="p-3 text-slate-400 max-w-[160px] truncate" title={h.source}>{h.source}</td>
                              <td className="p-3">
                                <span className={`font-black text-sm ${h.is_best_makespan ? 'text-emerald-400' : 'text-white'}`}>
                                  {h.makespan}
                                </span>
                                <span className="text-slate-500 text-[10px] ml-1">hrs</span>
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-16 bg-slate-800 rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className={`h-1.5 rounded-full ${h.efficiency >= 70 ? 'bg-emerald-500' : h.efficiency >= 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                                      style={{ width: `${Math.min(100, h.efficiency)}%` }}
                                    />
                                  </div>
                                  <span className={`font-bold text-xs ${h.is_best_efficiency ? 'text-amber-400' : 'text-slate-300'}`}>
                                    {h.efficiency}%
                                  </span>
                                </div>
                              </td>
                              <td className="p-3 text-slate-400">{h.total_processing_time} hrs</td>
                              <td className="p-3 text-slate-300">{h.operations_count}</td>
                              <td className="p-3 text-slate-300">{h.machines_used}</td>
                              <td className="p-3 space-x-1">
                                {h.is_best_makespan && (
                                  <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded text-[10px] font-bold">🏆 BEST</span>
                                )}
                                {h.is_best_efficiency && (
                                  <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded text-[10px] font-bold">⚡ TOP EFF</span>
                                )}
                                {h.status === 'ACTIVE' && (
                                  <span className="px-1.5 py-0.5 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded text-[10px] font-bold">● LIVE</span>
                                )}
                              </td>
                              <td className="p-3">
                                {h.status !== 'ACTIVE' ? (
                                  <button
                                    onClick={() => handleActivateSchedule(h.schedule_id)}
                                    disabled={activating}
                                    className="bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[10px] px-3 py-1 rounded shadow transition whitespace-nowrap"
                                  >
                                    SET ACTIVE
                                  </button>
                                ) : (
                                  <span className="text-emerald-400 font-bold text-[10px]">✓ ACTIVE PLAN</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Per-Plan Machine Utilization Breakdown */}
                  {bestPlan && (
                    <div className="bg-slate-900 p-5 rounded-lg border border-emerald-500/20 shadow space-y-3">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        🏆 Best Plan Deep-Dive — <span className="text-emerald-400">{bestMakespanId}</span>
                        <span className="text-xs text-slate-400 font-normal">Lowest makespan · {bestPlan.efficiency}% efficiency</span>
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <p className="text-slate-400 font-bold uppercase text-[10px]">Makespan</p>
                          <p className="text-xl font-black text-emerald-400 mt-1">{bestPlan.makespan} hrs</p>
                        </div>
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <p className="text-slate-400 font-bold uppercase text-[10px]">Efficiency</p>
                          <p className="text-xl font-black text-amber-400 mt-1">{bestPlan.efficiency}%</p>
                        </div>
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <p className="text-slate-400 font-bold uppercase text-[10px]">Operations</p>
                          <p className="text-xl font-black text-white mt-1">{bestPlan.operations_count}</p>
                        </div>
                        <div className="bg-slate-800 p-3 rounded border border-slate-700">
                          <p className="text-slate-400 font-bold uppercase text-[10px]">Source</p>
                          <p className="text-sm font-bold text-indigo-400 mt-1 leading-tight">{bestPlan.source}</p>
                        </div>
                      </div>
                      {bestPlan.machine_utilization && Object.keys(bestPlan.machine_utilization).length > 0 && (
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase font-bold mb-2">Machine Utilization in Best Plan</p>
                          <div className="space-y-1.5">
                            {Object.entries(bestPlan.machine_utilization).sort((a, b) => b[1] - a[1]).map(([m, util]) => (
                              <div key={m} className="flex items-center gap-3 text-xs">
                                <span className="w-10 font-bold text-slate-300">{m}</span>
                                <div className="flex-1 bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <div
                                    className={`h-2 rounded-full ${util >= 70 ? 'bg-emerald-500' : util >= 40 ? 'bg-amber-500' : 'bg-red-400'}`}
                                    style={{ width: `${Math.min(100, util)}%` }}
                                  />
                                </div>
                                <span className="w-14 text-right font-bold text-slate-300">{util}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })()}

        {/* 9. AI ASSISTANT */}
        {activeTab === 'assistant' && (
          <div className="space-y-6">
            <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">AI Production Assistant Recommendations</h2>
            <div className="space-y-4">
              {ai_insights?.map((ins, idx) => (
                <div key={idx} className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-400 font-bold rounded text-[10px] uppercase">{ins.category}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${ins.severity === 'CRITICAL' || ins.severity === 'HIGH' ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>{ins.severity}</span>
                  </div>
                  <h3 className="font-bold text-white text-sm mt-1">{ins.title}</h3>
                  <p className="text-xs text-slate-400">{ins.reason}</p>
                  <p className="text-xs text-indigo-400 font-semibold mt-2">👉 Action Recommendation: {ins.recommendation}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* EDIT JOB MODAL DIALOG */}
      {editModalOpen && editingJob && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">Edit Production Order: {editingJob.job_id}</h3>
            <form onSubmit={handleSaveJobEdit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1 font-bold">Quantity (Units)</label>
                <input
                  type="number"
                  value={editingJob.quantity}
                  onChange={e => setEditingJob({ ...editingJob, quantity: parseInt(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white font-bold"
                  required
                  min="1"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1 font-bold">Priority</label>
                <select
                  value={editingJob.priority}
                  onChange={e => setEditingJob({ ...editingJob, priority: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1 font-bold">Due Date</label>
                <input
                  type="text"
                  value={editingJob.due_date}
                  onChange={e => setEditingJob({ ...editingJob, due_date: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={savingJob} className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded transition">
                  {savingJob ? 'Saving to Database...' : 'SAVE TO DATABASE'}
                </button>
                <button type="button" onClick={() => setEditModalOpen(false)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded">
                  CANCEL
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW ORDER MODAL DIALOG */}
      {newOrderModalOpen && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">Create New Production Order</h3>
            <form onSubmit={handleCreateNewOrder} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1 font-bold">Order ID</label>
                <input
                  type="text"
                  value={newOrderData.job_id}
                  onChange={e => setNewOrderData({ ...newOrderData, job_id: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white font-bold"
                  required
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1 font-bold">Product</label>
                <select
                  value={newOrderData.product_id}
                  onChange={e => setNewOrderData({ ...newOrderData, product_id: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                >
                  <option value="P01">Smartphone X1 (P01)</option>
                  <option value="P02">Smartphone X2 (P02)</option>
                  <option value="P03">Smartphone X3 (P03)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 block mb-1 font-bold">Quantity (Units)</label>
                <input
                  type="number"
                  value={newOrderData.quantity}
                  onChange={e => setNewOrderData({ ...newOrderData, quantity: parseInt(e.target.value) })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                  required
                  min="1"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1 font-bold">Priority</label>
                <select
                  value={newOrderData.priority}
                  onChange={e => setNewOrderData({ ...newOrderData, priority: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={savingJob} className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded transition">
                  {savingJob ? 'Creating...' : 'CREATE ORDER IN DATABASE'}
                </button>
                <button type="button" onClick={() => setNewOrderModalOpen(false)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded">
                  CANCEL
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
