import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Palette, Printer, RefreshCw, Search, Sparkles } from 'lucide-react';
import { designService } from '../../services/designService';
import EvidenceButton from '../../components/common/EvidenceButton';
import StatusBadge from '../../components/hr/StatusBadge';

export default function DesignListPage() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await designService.getDesignTasks({ limit: 100 });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setTasks(list);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load design tasks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const filtered = tasks.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      t.taskCode?.toLowerCase().includes(q) ||
      t.briefTitle?.toLowerCase().includes(q) ||
      t.orderId?.orderCode?.toLowerCase().includes(q) ||
      t.clientId?.displayName?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">Design</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Created design tasks and studio access
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, title, order..."
              className="pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
            />
          </div>
          <button
            type="button"
            onClick={loadTasks}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#00ced1] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading design tasks...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">No design tasks found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#111c30] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-bold">Task Code</th>
                  <th className="px-4 py-3 font-bold">Brief Title</th>
                  <th className="px-4 py-3 font-bold">Order / Client</th>
                  <th className="px-4 py-3 font-bold">Priority</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                  <th className="px-4 py-3 font-bold">Target Date</th>
                  <th className="px-4 py-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {filtered.map((task) => (
                  <tr
                    key={task._id}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#111c30]/60 transition-colors"
                  >
                    <td className="px-4 py-3 font-black text-[#00ced1] whitespace-nowrap">
                      {task.taskCode}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                      {task.briefTitle}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      <div>{task.orderId?.orderCode || '—'}</div>
                      <div className="text-[11px] text-slate-400">
                        {task.clientId?.displayName || task.clientId?.legalName || ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px] uppercase">
                        {task.priority || 'normal'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={task.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {task.targetCompletionDate
                        ? new Date(task.targetCompletionDate).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <EvidenceButton entityType="DesignTask" entityId={task._id} entityTitle={`Design Task — ${task.taskNumber || task.title || task._id}`} />
                        {(task.orderId?.spawnedJobOrderId || task.spawnedJobOrderId) && (
                          <button
                            type="button"
                            onClick={() => navigate(`/design/tasks/${task._id}?tab=production`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-black hover:bg-emerald-500/25 cursor-pointer transition-all"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Send to Production
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate(`/design/tasks/${task._id}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 font-black hover:bg-[#00b8bb] cursor-pointer transition-all"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Open Studio
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
