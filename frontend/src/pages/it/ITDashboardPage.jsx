import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Download,
  AlertTriangle,
  Laptop,
  ShieldAlert,
  Clock,
  CheckCircle2,
  ArrowRight,
  Cpu
} from 'lucide-react';
import itService from '../../services/itService';
import ITRequestDetailModal from './ITRequestDetailModal';
import {
  IT_STATUS_STYLES,
  IT_PRIORITY_STYLES,
  formatITLabel,
  getSubcategoryLabel
} from './itConstants';

const escapeCsvCell = (val) => {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export default function ITDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedRequestId, setSelectedRequestId] = useState(null);

  const refreshDashboard = () => {
    itService
      .getDashboard()
      .then((res) => {
        if (res?.success) setData(res.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    itService
      .getDashboard()
      .then((res) => {
        if (active && res?.success) setData(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = data?.summary || {};
  const breakdowns = data?.breakdowns || {};
  const recentRequests = data?.recentRequests || [];

  const totalCategoryRequests = (breakdowns.byCategory || []).reduce(
    (acc, item) => acc + (item.count || 0),
    0
  );

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value'],
      ['Open Requests', summary.openRequests ?? 0],
      ['Completed Requests', summary.completedRequests ?? 0],
      ['Pending Approvals', summary.pendingApprovals ?? 0],
      ['Waiting Requests', summary.waitingRequests ?? 0],
      ['SLA Breaches (Open)', summary.slaBreachedOpen ?? 0],
      ['Outstanding Software Requests', summary.outstandingSoftware ?? 0],
      ['Outstanding Security Requests', summary.outstandingSecurity ?? 0],
      ['Avg Resolution Hours (MTTR)', summary.avgResolutionHours ?? 0],
      ['Assets In Use', summary.assetsInUse ?? 0],
      ['Assets In Stock', summary.assetsInStock ?? 0],
      ['Assets Under Maintenance', summary.assetsInMaintenance ?? 0],
      ['Warranties Expiring (30d)', summary.expiringWarranties ?? 0],
      ['Scheduled Checkups', summary.scheduledCheckups ?? 0],
      [],
      ['Request No', 'Title', 'Category', 'Subcategory', 'Priority', 'Status', 'Date'],
      ...recentRequests.map((r) => [
        r.requestNo,
        r.title,
        r.category,
        r.subcategory,
        r.priority,
        r.status,
        r.requestDate ? new Date(r.requestDate).toISOString() : ''
      ])
    ];

    const csvContent = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `it-management-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const kpiCards = [
    {
      label: 'Open Requests',
      value: summary.openRequests ?? 0,
      sub: `${summary.waitingRequests ?? 0} waiting • ${summary.pendingApprovals ?? 0} pending approval`,
      icon: Clock,
      accent: 'text-[#00ced1] bg-[#00ced1]/15'
    },
    {
      label: 'Completed / Closed',
      value: summary.completedRequests ?? 0,
      sub: `Avg resolution: ${summary.avgResolutionHours ?? 0}h (MTTR)`,
      icon: CheckCircle2,
      accent: 'text-emerald-500 bg-emerald-500/15'
    },
    {
      label: 'Hardware Status',
      value: `${summary.assetsInUse ?? 0} / ${summary.assetsInMaintenance ?? 0}`,
      sub: `In Use / Maintenance (${summary.assetsInStock ?? 0} in stock)`,
      icon: Laptop,
      accent: 'text-sky-500 bg-sky-500/15'
    },
    {
      label: 'Software & Security Open',
      value: `${summary.outstandingSoftware ?? 0} / ${summary.outstandingSecurity ?? 0}`,
      sub: 'Outstanding Software / Security',
      icon: Cpu,
      accent: 'text-indigo-500 bg-indigo-500/15'
    },
    {
      label: 'SLA Breaches (Open)',
      value: summary.slaBreachedOpen ?? 0,
      sub: `${summary.expiringWarranties ?? 0} warranties expiring in 30d`,
      icon: AlertTriangle,
      accent:
        (summary.slaBreachedOpen ?? 0) > 0
          ? 'text-rose-500 bg-rose-500/15'
          : 'text-slate-500 bg-slate-500/15'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#00ced1]" />
            <span>IT Management Dashboard &amp; Reports</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Service demand, SLA performance, hardware condition, and recurring problem hotspots
          </p>
        </div>

        <button
          type="button"
          disabled={!data}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 hover:border-[#00ced1] text-xs font-bold cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-[#00ced1]" />
          <span>Export Report (CSV)</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 space-y-2 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white">
                {loading ? '—' : card.value}
              </div>
              <div className="text-[11px] text-slate-400">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Breakdowns Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Category Distribution */}
        <section className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            Requests by Service Area
          </h2>
          {(breakdowns.byCategory || []).length === 0 ? (
            <p className="text-xs text-slate-500">No service requests recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {(breakdowns.byCategory || []).map((item) => {
                const pct =
                  totalCategoryRequests > 0
                    ? Math.round((item.count / totalCategoryRequests) * 100)
                    : 0;
                return (
                  <div key={item.category} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="uppercase">{item.category}</span>
                      <span>
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#00ced1] rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-black text-slate-700 dark:text-slate-200">
              Top Subcategories
            </h3>
            <div className="space-y-1.5 text-xs">
              {(breakdowns.topSubcategories || []).map((sub) => (
                <div
                  key={`${sub.category}-${sub.subcategory}`}
                  className="flex items-center justify-between text-slate-600 dark:text-slate-300"
                >
                  <span className="truncate">
                    {formatITLabel(sub.category)} • {getSubcategoryLabel(sub.category, sub.subcategory)}
                  </span>
                  <span className="font-black text-slate-900 dark:text-white">{sub.count}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Department Demand & Recurring Assets */}
        <section className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            Demand by Department
          </h2>
          {(breakdowns.byDepartment || []).length === 0 ? (
            <p className="text-xs text-slate-500">No departmental data yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {(breakdowns.byDepartment || []).map((d) => (
                <div
                  key={d.department || 'unknown'}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e]"
                >
                  <span className="font-bold truncate">{d.department || 'Unspecified'}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]">
                    {d.count}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-700 dark:text-slate-200">
                Recurring Problem Assets
              </h3>
              <Link to="/it/assets" className="text-[11px] font-bold text-[#00ced1] hover:underline">
                Assets
              </Link>
            </div>
            {(breakdowns.recurringAssets || []).length === 0 ? (
              <p className="text-xs text-slate-500">No repeated asset tickets recorded.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {(breakdowns.recurringAssets || []).map((ra) => (
                  <div
                    key={ra._id}
                    className="flex items-center justify-between text-slate-600 dark:text-slate-300"
                  >
                    <span className="truncate">
                      {ra.assetTag || 'Asset'} — {ra.name || 'Unnamed'}
                    </span>
                    <span className="font-black text-amber-500">{ra.count} tickets</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Requests */}
        <section className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 dark:text-white">
              Recent IT Requests
            </h2>
            <Link
              to="/it/queue"
              className="text-xs font-bold text-[#00ced1] hover:underline inline-flex items-center gap-1"
            >
              <span>Queue</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {recentRequests.length === 0 ? (
            <p className="text-xs text-slate-500">No recent requests.</p>
          ) : (
            <div className="space-y-2">
              {recentRequests.map((reqItem) => (
                <button
                  key={reqItem._id}
                  type="button"
                  onClick={() => setSelectedRequestId(reqItem._id)}
                  className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-[#121c2e] hover:border-[#00ced1]/50 border border-transparent transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-black text-[#008182] dark:text-[#00ced1]">
                      {reqItem.requestNo}
                    </span>
                    <div className="flex items-center gap-1">
                      {reqItem.isConfidential && (
                        <ShieldAlert className="w-3 h-3 text-rose-500" />
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full font-black uppercase ${
                          IT_PRIORITY_STYLES[reqItem.priority] || ''
                        }`}
                      >
                        {reqItem.priority}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-black uppercase ${
                          IT_STATUS_STYLES[reqItem.status] || ''
                        }`}
                      >
                        {formatITLabel(reqItem.status)}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {reqItem.title}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <ITRequestDetailModal
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        onUpdated={refreshDashboard}
      />
    </div>
  );
}
