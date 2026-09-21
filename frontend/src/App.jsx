import React, { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';

const API_BASE = "http://127.0.0.1:8000/api";

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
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
        {activeTab === 'forecast' && (
          <div className="space-y-6">
            <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">Demand Forecast & Product Requirements</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {forecast?.future_forecast && Object.entries(forecast.future_forecast).map(([prod, val]) => (
                <div key={prod} className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-2">
                  <p className="text-xs font-bold text-slate-400 uppercase">{prod === 'P01' ? 'Smartphone X1 (P01)' : prod === 'P02' ? 'Smartphone X2 (P02)' : 'Smartphone X3 (P03)'}</p>
                  <p className="text-3xl font-black text-indigo-400">{val} units</p>
                  <p className="text-[10px] text-slate-500">Forecasted Demand Horizon</p>
                </div>
              ))}
            </div>

            <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-4 shadow">
              <h3 className="text-sm font-bold text-white">Historical Demand vs Random Forest Predicted Demand</h3>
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
        )}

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
        {activeTab === 'monitoring' && (
          <div className="space-y-6">
            <h2 className="text-base font-bold text-white border-l-4 border-indigo-500 pl-3">Workstation Cells & Factory Calendar</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-white uppercase">Workstation Cells</h3>
                <div className="space-y-2 text-xs">
                  {machines?.map(m => (
                    <div key={m.Machine_ID} className="bg-slate-800 p-3 rounded border border-slate-700 flex justify-between items-center">
                      <div>
                        <p className="font-bold text-white">{m.Machine_ID} — {m.Machine_Name}</p>
                        <p className="text-slate-400 text-[10px]">{m.Machine_Type} Workstation</p>
                      </div>
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded font-bold text-[10px]">
                        ● {m.Availability_Status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900 p-5 rounded-lg border border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-white uppercase">Factory Availability Rules</h3>
                <div className="bg-slate-800 p-4 rounded text-xs space-y-2 text-slate-300">
                  <p>⏱️ <strong>Shift Hours:</strong> 09:00 AM – 17:00 PM (Mon–Fri)</p>
                  <p>🍱 <strong>Lunch Break:</strong> 13:00 PM – 14:00 PM (Daily)</p>
                  <p>🔧 <strong>Maintenance MT001:</strong> M02 (15:00–16:00)</p>
                </div>
              </div>
            </div>
          </div>
        )}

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
