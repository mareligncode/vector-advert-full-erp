import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  Activity,
  Printer,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ArrowRight
} from 'lucide-react';
import machineService from '../../services/machineService';

export default function MachineDashboard() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    jobOrders: [],
    productionRequests: [],
    machines: [],
    schedules: [],
    repairs: []
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [joRes, prRes, mRes, schedRes, repRes] = await Promise.allSettled([
        machineService.getJobOrders({ limit: 50 }),
        machineService.getProductionRequests({ limit: 50 }),
        machineService.getMachines({ limit: 50 }),
        machineService.getMaintenanceSchedules({ limit: 50 }),
        machineService.getRepairOrders({ limit: 50 })
      ]);

      const extractList = (res) => {
        if (res.status !== 'fulfilled') return [];
        const d = res.value;
        if (Array.isArray(d)) return d;
        return d?.data || d?.items || d?.rows || d?.jobOrders || d?.machines || d?.requests || d?.schedules || d?.repairs || [];
      };

      setStats({
        jobOrders: extractList(joRes),
        productionRequests: extractList(prRes),
        machines: extractList(mRes),
        schedules: extractList(schedRes),
        repairs: extractList(repRes)
      });
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የማሽን መረጃ መጫን አልተቻለም' : 'Failed to load machine module overview'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeJobs = stats.jobOrders.filter((j) => ['queued', 'in_progress', 'pending'].includes(j.status)).length;
  const completedJobs = stats.jobOrders.filter((j) => j.status === 'completed').length;
  const operationalMachines = stats.machines.filter((m) => m.status === 'operational' || m.status === 'busy').length;
  const maintenanceOrBreakdown = stats.machines.filter((m) => m.status === 'maintenance' || m.status === 'breakdown').length;
  const openRepairs = stats.repairs.filter((r) => r.status !== 'completed' && r.status !== 'closed').length;

  const cards = [
    {
      title: isAmharic ? 'ንቁ የስራ ትዕዛዞች' : 'Active Job Orders',
      value: activeJobs,
      sub: isAmharic ? `${completedJobs} የተጠናቀቁ` : `${completedJobs} completed`,
      icon: ClipboardList,
      to: '/machine/job-orders'
    },
    {
      title: isAmharic ? 'የምርት ጥያቄዎች' : 'Production Requests',
      value: stats.productionRequests.length,
      sub: isAmharic
        ? `${stats.productionRequests.filter((p) => p.status === 'in_production').length} በምርት ላይ`
        : `${stats.productionRequests.filter((p) => p.status === 'in_production').length} in production`,
      icon: Activity,
      to: '/machine/production-status'
    },
    {
      title: isAmharic ? 'የማሽኖች ብዛት' : 'Machines Fleet',
      value: stats.machines.length,
      sub: isAmharic
        ? `${operationalMachines} የሚሰሩ · ${maintenanceOrBreakdown} በጥገና/ብልሽት`
        : `${operationalMachines} operational · ${maintenanceOrBreakdown} down/maint`,
      icon: Printer,
      to: '/machine/machines'
    },
    {
      title: isAmharic ? 'ክፍት የጥገና ትዕዛዞች' : 'Open Repair Orders',
      value: openRepairs,
      sub: isAmharic ? `${stats.schedules.length} የጥገና መርሃ ግብሮች` : `${stats.schedules.length} maintenance schedules`,
      icon: Wrench,
      to: '/machine/maintenance'
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isAmharic ? 'የማሽን እና ምርት አጠቃላይ እይታ' : 'Machine & Production Overview'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የስራ ትዕዛዞችን፣ የምርት ስራ ሁኔታን፣ ማሽኖችን እና የጥገና መርሃ ግብሮችን ይከታተሉ።'
              : 'Monitor shop-floor job orders, production work status, machine fleet, and maintenance schedules.'}
          </p>
        </div>
        <button
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {isAmharic ? 'አድስ' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm hover:shadow-md hover:border-[#00ced1]/50 transition-all"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {card.title}
                  </p>
                  <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2">
                    {loading ? '—' : card.value}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{card.sub}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#00ced1]/10 text-[#00ced1] group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-[#00ced1]">
                <span>{isAmharic ? 'ዝርዝር ይመልከቱ' : 'View details'}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Job Orders */}
        <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#00ced1]" />
              {isAmharic ? 'የቅርብ ጊዜ የስራ ትዕዛዞች' : 'Recent Job Orders'}
            </h2>
            <Link to="/machine/job-orders" className="text-xs font-semibold text-[#00ced1] hover:underline">
              {isAmharic ? 'ሁሉንም ይመልከቱ' : 'View all'}
            </Link>
          </div>
          {stats.jobOrders.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              {isAmharic ? 'ምንም የስራ ትዕዛዝ አልተገኘም።' : 'No job orders found.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.jobOrders.slice(0, 5).map((job) => (
                <div key={job.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {job.jobNumber || job.job_number || `JO-${job.id}`}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {job.title || job.description || (isAmharic ? 'የምርት ስራ ትዕዛዝ' : 'Production Job Order')}
                    </p>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold capitalize bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {(job.status || 'pending').replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Machine Fleet Status */}
        <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Printer className="w-4 h-4 text-[#00ced1]" />
              {isAmharic ? 'የማሽኖች ሁኔታ' : 'Machine Fleet Status'}
            </h2>
            <Link to="/machine/machines" className="text-xs font-semibold text-[#00ced1] hover:underline">
              {isAmharic ? 'ማሽኖችን ያስተዳድሩ' : 'Manage fleet'}
            </Link>
          </div>
          {stats.machines.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              {isAmharic ? 'ምንም የተመዘገበ ማሽን የለም።' : 'No machines registered.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.machines.slice(0, 5).map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {m.name || m.machineName || `Machine #${m.id}`}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {(m.type || m.machineType || 'Equipment').replace(/_/g, ' ')} · {m.serialNumber || m.serial_number || 'N/A'}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                      m.status === 'operational'
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : m.status === 'breakdown'
                        ? 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300'
                        : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {m.status === 'operational' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {(m.status || 'operational').replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
