import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Printer, RefreshCw, Search, Plus, X, Sparkles, CheckCircle2 } from 'lucide-react';
import machineService from '../../services/machineService';
import { designService } from '../../services/designService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function DesignProductionPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Create modal state
  const [showModal, setShowModal] = useState(false);
  const [eligibleTasks, setEligibleTasks] = useState([]);
  const [machines, setMachines] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [machineAssignments, setMachineAssignments] = useState([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await machineService.getProductionRequests({ limit: 100 });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRequests(list);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load production orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const openCreateModal = async () => {
    setShowModal(true);
    setModalError('');
    setSelectedTaskId('');
    setMachineAssignments([]);
    setNotes('');
    try {
      const [tasksRes, machinesRes] = await Promise.all([
        designService.getDesignTasks({ limit: 100 }),
        machineService.getMachines({ limit: 100 })
      ]);
      const allTasks = Array.isArray(tasksRes?.data)
        ? tasksRes.data
        : Array.isArray(tasksRes)
          ? tasksRes
          : [];
      const withJobOrder = allTasks.filter(
        (t) => t.orderId?.spawnedJobOrderId || t.spawnedJobOrderId
      );
      setEligibleTasks(withJobOrder);

      const allMachines = Array.isArray(machinesRes?.data)
        ? machinesRes.data
        : Array.isArray(machinesRes)
          ? machinesRes
          : [];
      setMachines(allMachines);
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to load design tasks or machines');
    }
  };

  const toggleMachine = (m) => {
    setMachineAssignments((prev) => {
      const exists = prev.some((a) => a.machineId === m._id);
      if (exists) return prev.filter((a) => a.machineId !== m._id);
      return [
        ...prev,
        {
          machineId: m._id,
          machineName: m.name || m.machineName || m.machineCode || 'Machine',
          notes: ''
        }
      ];
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const task = eligibleTasks.find((t) => t._id === selectedTaskId);
    if (!task) {
      setModalError('Please select a design task with an attached job order.');
      return;
    }
    if (machineAssignments.length === 0) {
      setModalError('Please select at least one machine.');
      return;
    }
    const jobOrderId = task.orderId?.spawnedJobOrderId || task.spawnedJobOrderId;
    setSubmitting(true);
    setModalError('');
    try {
      const assignmentsWithNotes = machineAssignments.map((a) => ({
        ...a,
        notes: notes || a.notes
      }));
      await designService.sendToProduction(task._id, {
        jobOrderId: typeof jobOrderId === 'object' ? jobOrderId._id : jobOrderId,
        assignments: assignmentsWithNotes,
        finishingChecklist: []
      });
      setShowModal(false);
      setSuccessMsg(`Production order created for ${task.taskCode || task.briefTitle}.`);
      await loadRequests();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to create production order');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = requests.filter((req) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (req.requestCode || '').toLowerCase().includes(q) ||
      (req.jobOrderNumber || '').toLowerCase().includes(q) ||
      (req.projectTitle || '').toLowerCase().includes(q) ||
      (req.designTaskId?.taskCode || '').toLowerCase().includes(q) ||
      (req.designTaskId?.briefTitle || '').toLowerCase().includes(q) ||
      (req.status || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
            <Printer className="w-6 h-6 text-[#00ced1]" />
            Production Orders
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            View all production orders and create new ones from designs with an attached job order.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-black hover:bg-[#00b8bb] cursor-pointer transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            New Production Order
          </button>
          <button
            type="button"
            onClick={loadRequests}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#00ced1] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="text-emerald-500 hover:text-emerald-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by request code, job order, design, status..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
        />
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Loading production orders...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No production orders found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#111c30] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-bold">Request Code</th>
                  <th className="px-4 py-3 font-bold">Job Order</th>
                  <th className="px-4 py-3 font-bold">Design / Project</th>
                  <th className="px-4 py-3 font-bold">Machines</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Sent At</th>
                  <th className="px-4 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {filtered.map((req) => {
                  const taskId = req.designTaskId?._id || req.designTaskId;
                  const machineList = Array.isArray(req.machineAssignments)
                    ? req.machineAssignments
                    : [];
                  return (
                    <tr
                      key={req._id}
                      className="hover:bg-slate-50/70 dark:hover:bg-[#111c30]/60 transition-colors"
                    >
                      <td className="px-4 py-3 font-black text-[#00ced1] whitespace-nowrap">
                        {req.requestCode || '—'}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {req.jobOrderNumber || req.jobOrderId?.jobOrderNumber || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {req.designTaskId?.briefTitle || req.projectTitle || '—'}
                        </div>
                        {req.designTaskId?.taskCode && (
                          <div className="text-[11px] text-slate-400">
                            {req.designTaskId.taskCode}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {machineList.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            machineList.map((m, idx) => (
                              <span
                                key={m.machineId || idx}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]"
                              >
                                {m.machineName || m.machineCode || 'Machine'}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={req.status || 'pending'} />
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {req.sentToProductionAt || req.createdAt
                          ? new Date(req.sentToProductionAt || req.createdAt).toLocaleDateString()
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {taskId && (
                          <button
                            type="button"
                            onClick={() => navigate(`/design/tasks/${taskId}?tab=production`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1]/15 text-[#00ced1] font-black hover:bg-[#00ced1]/25 cursor-pointer transition-all"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            Open Studio
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 font-black text-sm text-slate-900 dark:text-white">
                <Printer className="w-4 h-4 text-[#00ced1]" />
                Create Production Order from Design
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4 text-xs">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                  Design Task (with Job Order)
                </label>
                <select
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                  required
                >
                  <option value="">Select a design task...</option>
                  {eligibleTasks.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.taskCode} — {t.briefTitle}
                      {t.orderId?.orderNumber ? ` (${t.orderId.orderNumber})` : ''}
                    </option>
                  ))}
                </select>
                {eligibleTasks.length === 0 && (
                  <p className="text-[11px] text-amber-500 mt-1">
                    No design tasks currently have an attached job order.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                  Select Machines ({machineAssignments.length} selected)
                </label>
                {machines.length === 0 ? (
                  <div className="text-slate-400">No machines available.</div>
                ) : (
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1">
                    {machines.map((m) => {
                      const selected = machineAssignments.some((a) => a.machineId === m._id);
                      return (
                        <button
                          key={m._id}
                          type="button"
                          onClick={() => toggleMachine(m)}
                          className={`px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer ${
                            selected
                              ? 'bg-[#00ced1] text-slate-950 border-[#00ced1]'
                              : 'bg-slate-50 dark:bg-[#111c30] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {m.name || m.machineName || m.machineCode}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                  Production Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Instructions for machine operators..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedTaskId || machineAssignments.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black hover:bg-[#00b8bb] disabled:opacity-50 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {submitting ? 'Creating...' : 'Create Production Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
