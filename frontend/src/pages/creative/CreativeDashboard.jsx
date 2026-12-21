import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Lightbulb,
  PenTool,
  Boxes,
  Hammer,
  AlertTriangle,
  ArrowUpRight,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import { creativeService } from '../../services/creativeService';

export default function CreativeDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await creativeService.getDashboard();
      if (res?.success) setStats(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Creative Department dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadDashboard();
    });
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      title: 'Product Ideas',
      value: stats?.ideas?.total ?? 0,
      sub: `${stats?.ideas?.approved ?? 0} approved · ${stats?.ideas?.in_review ?? 0} in review`,
      to: '/creative/ideas',
      icon: Lightbulb,
      color: 'text-amber-500 bg-amber-500/10'
    },
    {
      title: 'Product Designs',
      value: stats?.designs?.total ?? 0,
      sub: `${stats?.designs?.approved ?? 0} approved · ${stats?.designs?.submitted ?? 0} submitted`,
      to: '/creative/designs',
      icon: PenTool,
      color: 'text-cyan-500 bg-cyan-500/10'
    },
    {
      title: 'Prototypes & BOM',
      value: stats?.prototypes?.total ?? 0,
      sub: `${stats?.prototypes?.in_fabrication ?? 0} in fabrication · ${stats?.prototypes?.withBomShortages ?? 0} w/ shortages`,
      to: '/creative/prototypes',
      icon: Boxes,
      color: 'text-indigo-500 bg-indigo-500/10'
    },
    {
      title: 'Fabrication Runs',
      value: stats?.fabrications?.total ?? 0,
      sub: `${stats?.fabrications?.completed ?? 0} completed · ${stats?.fabrications?.testing ?? 0} testing`,
      to: '/creative/fabrications',
      icon: Hammer,
      color: 'text-emerald-500 bg-emerald-500/10'
    }
  ];

  const pipelineBreakdown = [
    {
      stage: '1. Ideation',
      items: [
        { label: 'Draft', val: stats?.ideas?.draft ?? 0 },
        { label: 'In Review', val: stats?.ideas?.in_review ?? 0 },
        { label: 'Approved', val: stats?.ideas?.approved ?? 0 },
        { label: 'Rejected', val: stats?.ideas?.rejected ?? 0 }
      ]
    },
    {
      stage: '2. Design & CAD',
      items: [
        { label: 'In Progress', val: stats?.designs?.in_progress ?? 0 },
        { label: 'Submitted', val: stats?.designs?.submitted ?? 0 },
        { label: 'Revision Req.', val: stats?.designs?.revision_required ?? 0 },
        { label: 'Approved', val: stats?.designs?.approved ?? 0 }
      ]
    },
    {
      stage: '3. Prototyping',
      items: [
        { label: 'In Review', val: stats?.prototypes?.in_review ?? 0 },
        { label: 'Approved', val: stats?.prototypes?.approved ?? 0 },
        { label: 'In Fabrication', val: stats?.prototypes?.in_fabrication ?? 0 },
        { label: 'Completed', val: stats?.prototypes?.completed ?? 0 }
      ]
    },
    {
      stage: '4. Fabrication',
      items: [
        { label: 'Planned', val: stats?.fabrications?.planned ?? 0 },
        { label: 'In Progress', val: stats?.fabrications?.in_progress ?? 0 },
        { label: 'Testing / Rework', val: (stats?.fabrications?.testing ?? 0) + (stats?.fabrications?.rework ?? 0) },
        { label: 'Completed', val: stats?.fabrications?.completed ?? 0 }
      ]
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            Creative &amp; Product R&amp;D Hub
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            End-to-end innovation pipeline: Product Ideas, CAD Designs &amp; Versions, Prototype BOMs, and Fabrication Runs
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#00ced1] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div
          role="status"
          className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-600 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 hover:border-[#00ced1] transition-all shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#00ced1] transition-colors" />
              </div>
              <div className="mt-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {card.title}
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                  {loading ? '—' : card.value}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.sub}</div>
              </div>
            </Link>
          );
        })}
      </div>

      {(stats?.prototypes?.withBomShortages ?? 0) > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <p className="text-xs font-black text-amber-900 dark:text-amber-200">
                {stats.prototypes.withBomShortages} Prototype(s) with BOM Stock Shortages
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300/80">
                Review stock availability and raise Workshop Staff Requests or Purchase Requests from Prototypes &amp; BOM.
              </p>
            </div>
          </div>
          <Link
            to="/creative/prototypes"
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black"
          >
            Inspect Prototypes
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {pipelineBreakdown.map((sec) => (
          <div
            key={sec.stage}
            className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00ced1]" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">{sec.stage}</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {sec.items.map((it) => (
                <div
                  key={it.label}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/60 dark:border-slate-800"
                >
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {it.label}
                  </div>
                  <div className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {loading ? '—' : it.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
