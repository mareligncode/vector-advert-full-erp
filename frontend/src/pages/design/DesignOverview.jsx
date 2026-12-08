import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Palette, ArrowRight } from 'lucide-react';
import { designService } from '../../services/designService';

export default function DesignOverview() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    designService
      .getDesignTasks({ limit: 100 })
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setTasks(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const total = tasks.length;
  const inProgress = tasks.filter((t) =>
    ['assigned', 'in_progress', 'revision_requested'].includes(t.status)
  ).length;
  const approved = tasks.filter((t) =>
    ['approved', 'locked_for_production'].includes(t.status)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Design Overview</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Summary of created design tasks
          </p>
        </div>
        <Link
          to="/design/tasks"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-black hover:bg-[#00b8bb] transition-all"
        >
          <Palette className="w-4 h-4" />
          View Design Tasks
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Design Tasks
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {loading ? '—' : total}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Active / In Progress
          </div>
          <div className="text-2xl font-black text-[#00ced1] mt-1">
            {loading ? '—' : inProgress}
          </div>
        </div>
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Approved / Locked
          </div>
          <div className="text-2xl font-black text-emerald-500 mt-1">
            {loading ? '—' : approved}
          </div>
        </div>
      </div>
    </div>
  );
}
