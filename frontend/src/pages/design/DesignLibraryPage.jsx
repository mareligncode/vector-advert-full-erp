import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, ExternalLink, RefreshCw, Sparkles, Lock } from 'lucide-react';
import { designService, resolveDesignFileUrl } from '../../services/designService';
import StatusBadge from '../../components/hr/StatusBadge';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'draft_internal', label: 'Draft' },
  { key: 'submitted_to_client', label: 'Submitted' },
  { key: 'revision_requested', label: 'Revision Requested' },
  { key: 'approved_by_client', label: 'Approved' },
  { key: 'locked', label: 'Locked' }
];

export default function DesignLibraryPage() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const tasksRes = await designService.getDesignTasks({ limit: 100 });
      const tasks = Array.isArray(tasksRes?.data)
        ? tasksRes.data
        : Array.isArray(tasksRes)
          ? tasksRes
          : [];

      const populated = await Promise.all(
        tasks.map(async (t) => {
          try {
            const pRes = await designService.getDesignProofsByTask(t._id);
            const proofs = Array.isArray(pRes?.data)
              ? pRes.data
              : Array.isArray(pRes)
                ? pRes
                : [];
            return { task: t, proofs };
          } catch {
            return { task: t, proofs: [] };
          }
        })
      );
      setGroups(populated.filter((g) => g.proofs.length > 0));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load design library');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const filteredGroups = groups
    .map((g) => {
      const proofs = g.proofs.filter((p) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'locked') return Boolean(p.isLockedForProduction);
        return p.status === statusFilter;
      });
      return { ...g, proofs };
    })
    .filter((g) => g.proofs.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">Design Library</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All design proofs grouped by design task
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadLibrary}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#00ced1] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
              statusFilter === tab.key
                ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Loading design library...</div>
      ) : filteredGroups.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-400 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800">
          No design proofs found for this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGroups.map(({ task, proofs }) => (
            <div
              key={task._id}
              className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="px-2 py-0.5 rounded bg-[#00ced1]/15 text-[#00ced1] font-black text-xs">
                    {task.taskCode}
                  </span>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    {task.briefTitle}
                  </h2>
                  {task.orderId?.orderCode && (
                    <span className="text-xs text-slate-400">({task.orderId.orderCode})</span>
                  )}
                </div>
                <Link
                  to={`/design/tasks/${task._id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-black hover:bg-[#00b8bb] transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Open Studio
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {proofs.map((p, idx) => (
                  <div
                    key={p._id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-slate-900 dark:text-white">
                        {p.versionTitle || `v${p.versionNumber || idx + 1}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {p.isLockedForProduction && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-bold text-[10px]">
                            <Lock className="w-3 h-3" /> Locked
                          </span>
                        )}
                        <StatusBadge status={p.status} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Daylight
                        </div>
                        {p.presentationMedia?.daylightMockupImageUrl || p.daylightRenderUrl ? (
                          <a
                            href={resolveDesignFileUrl(
                              p.presentationMedia?.daylightMockupImageUrl || p.daylightRenderUrl
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#00ced1] hover:underline font-bold"
                          >
                            <ExternalLink className="w-3 h-3" /> View
                          </a>
                        ) : (
                          <span className="text-slate-400">Not provided</span>
                        )}
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">Night</div>
                        {p.presentationMedia?.nightIlluminatedMockupImageUrl || p.nightRenderUrl ? (
                          <a
                            href={resolveDesignFileUrl(
                              p.presentationMedia?.nightIlluminatedMockupImageUrl || p.nightRenderUrl
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#00ced1] hover:underline font-bold"
                          >
                            <ExternalLink className="w-3 h-3" /> View
                          </a>
                        ) : (
                          <span className="text-slate-400">Not provided</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
