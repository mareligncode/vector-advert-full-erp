import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Truck,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import finishingService from '../../services/finishingService';

export default function FinishingDashboard() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [installations, setInstallations] = useState([]);
  const [jobOrders, setJobOrders] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [instRes, joRes] = await Promise.allSettled([
        finishingService.getInstallations({ limit: 50 }),
        finishingService.getJobOrders({ limit: 50 })
      ]);

      const extract = (r) => {
        if (r.status !== 'fulfilled') return [];
        const d = r.value;
        if (Array.isArray(d)) return d;
        return d?.data || d?.items || d?.installations || d?.jobOrders || [];
      };

      setInstallations(extract(instRes));
      setJobOrders(extract(joRes));
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የማጠናቀቂያ መረጃ መጫን አልተቻለም' : 'Failed to load finishing overview'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const qcPending = installations.filter((i) => i.status === 'qc_pending' || !i.qcPassed).length;
  const dispatchedCount = installations.filter((i) => i.status === 'dispatched' || i.status === 'in_progress').length;
  const completedInstallations = installations.filter((i) => i.status === 'completed').length;
  const readyJobs = jobOrders.filter((j) => j.status === 'completed').length;

  const cards = [
    {
      title: isAmharic ? 'የጥራት ቁጥጥር በመጠባበቅ ላይ' : 'Pending Quality Check',
      value: qcPending,
      sub: isAmharic ? `${readyJobs} የተጠናቀቁ የስራ ትዕዛዞች` : `${readyJobs} completed job orders`,
      icon: ShieldCheck,
      to: '/finishing/quality-checking'
    },
    {
      title: isAmharic ? 'በመጓጓዣ / በተከላ ላይ' : 'Dispatched & Installing',
      value: dispatchedCount,
      sub: isAmharic ? 'ንቁ የመስክ ቡድኖች' : 'Active field crews',
      icon: Truck,
      to: '/finishing/delivery-installation'
    },
    {
      title: isAmharic ? 'የተጠናቀቁ ተከላዎች' : 'Completed Installations',
      value: completedInstallations,
      sub: isAmharic ? `ከጠቅላላ ${installations.length}` : `of ${installations.length} total`,
      icon: CheckCircle2,
      to: '/finishing/delivery-installation'
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isAmharic ? 'ማጠናቀቂያ፣ የጥራት ቁጥጥር እና ተከላ' : 'Finishing, QC & Delivery Overview'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የጥራት ቁጥጥርን፣ የማድረስ ጉዞዎችን እና የቦታ ተከላ ርክክቦችን ይከታተሉ።'
              : 'Monitor quality checking checklists, delivery dispatches, and site installation handovers.'}
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors"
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

      {/* Recent Installations */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#00ced1]" />
            {isAmharic ? 'የቅርብ ጊዜ ማድረስ እና ተከላዎች' : 'Recent Deliveries & Installations'}
          </h2>
          <Link to="/finishing/delivery-installation" className="text-xs font-semibold text-[#00ced1] hover:underline">
            {isAmharic ? 'ሁሉንም ይመልከቱ' : 'View all'}
          </Link>
        </div>
        {installations.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
            {isAmharic ? 'ምንም የተመዘገበ ተከላ የለም።' : 'No installations scheduled yet.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {installations.slice(0, 5).map((inst) => (
              <div key={inst.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {inst.siteLocation || inst.location || `Installation #${inst.id}`}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {inst.scheduledDate ? new Date(inst.scheduledDate).toLocaleDateString() : '—'}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold capitalize bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <Clock className="w-3 h-3" />
                  {(inst.status || 'scheduled').replace(/_/g, ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
