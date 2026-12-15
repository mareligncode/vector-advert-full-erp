import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  FileSpreadsheet,
  Activity,
  CheckSquare,
  ClipboardCheck,
  Search,
  Lightbulb,
  Target,
  Wallet,
  Package,
  Gavel,
  Landmark,
  ArrowUpRight,
  RefreshCw
} from 'lucide-react';
import { marketingService } from '../../services/marketingService';

export default function MarketingDashboard() {
  const { t } = useTranslation();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await marketingService.getDashboard();
      if (res.success) setStats(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load marketing dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const cards = [
    {
      title: t('marketing.nav.plans', 'Marketing Plans'),
      value: stats?.plans?.total ?? 0,
      sub: t('marketing.cards.plansSub', {
        approved: stats?.plans?.approved ?? 0,
        pending: stats?.plans?.pendingApproval ?? 0
      }),
      to: '/marketing/plans',
      icon: FileSpreadsheet,
      color: 'text-cyan-500 bg-cyan-500/10'
    },
    {
      title: t('marketing.nav.activities', 'Activities'),
      value: stats?.activities?.total ?? 0,
      sub: t('marketing.cards.activitiesSub', { active: stats?.activities?.active ?? 0 }),
      to: '/marketing/activities',
      icon: Activity,
      color: 'text-blue-500 bg-blue-500/10'
    },
    {
      title: t('marketing.nav.approvals', 'Approval Requests'),
      value: stats?.activityApprovals?.pending ?? 0,
      sub: t('marketing.cards.approvalsSub', 'Pending Marketing Head review'),
      to: '/marketing/approvals',
      icon: CheckSquare,
      color: 'text-amber-500 bg-amber-500/10'
    },
    {
      title: t('marketing.nav.reports', 'Activity Reports'),
      value: stats?.reports?.total ?? 0,
      sub: t('marketing.cards.reportsSub', 'Submitted & reviewed reports'),
      to: '/marketing/reports',
      icon: ClipboardCheck,
      color: 'text-emerald-500 bg-emerald-500/10'
    },
    {
      title: t('marketing.nav.research', 'Market Research'),
      value: stats?.research?.total ?? 0,
      sub: t('marketing.cards.researchSub', 'Field & competitor studies'),
      to: '/marketing/research',
      icon: Search,
      color: 'text-violet-500 bg-violet-500/10'
    },
    {
      title: t('marketing.nav.proposals', 'Proposals'),
      value: stats?.proposals?.total ?? 0,
      sub: t('marketing.cards.proposalsSub', 'Campaign & sponsorship proposals'),
      to: '/marketing/proposals',
      icon: Lightbulb,
      color: 'text-pink-500 bg-pink-500/10'
    },
    {
      title: t('marketing.nav.kpi', 'KPI Tracker'),
      value: stats?.kpiTrackers?.total ?? 0,
      sub: t('marketing.cards.kpiSub', 'Planned vs actual variance'),
      to: '/marketing/kpi',
      icon: Target,
      color: 'text-teal-500 bg-teal-500/10'
    },
    {
      title: t('marketing.nav.budgets', 'Budget Requests'),
      value: stats?.budgetRequests?.total ?? 0,
      sub: t('marketing.cards.budgetsSub', { pending: stats?.budgetRequests?.pendingApproval ?? 0 }),
      to: '/marketing/budgets',
      icon: Wallet,
      color: 'text-orange-500 bg-orange-500/10'
    },
    {
      title: t('marketing.nav.products', 'Product Snapshots'),
      value: stats?.productSnapshots?.total ?? 0,
      sub: t('marketing.cards.productsSub', 'Stock & VAT pricing snapshots'),
      to: '/marketing/products',
      icon: Package,
      color: 'text-indigo-500 bg-indigo-500/10'
    },
    {
      title: t('marketing.nav.tenders', 'Tenders'),
      value: stats?.tenders?.total ?? 0,
      sub: t('marketing.cards.tendersSub', { won: stats?.tenders?.won ?? 0 }),
      to: '/marketing/tenders',
      icon: Gavel,
      color: 'text-rose-500 bg-rose-500/10'
    },
    {
      title: t('marketing.nav.cpo', 'CPO Records'),
      value: stats?.cpoRecords?.total ?? 0,
      sub: t('marketing.cards.cpoSub', 'Bank CPO tracking'),
      to: '/marketing/cpo',
      icon: Landmark,
      color: 'text-sky-500 bg-sky-500/10'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {t('marketing.title', 'Marketing Command Center')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.subtitle', 'Plans, digital/physical activities, approvals, KPIs, budgets, tenders, and Evidence tracking')}
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#00ced1] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('marketing.refresh', 'Refresh')}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 hover:border-[#00ced1] transition-all shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#00ced1] transition-colors" />
              </div>
              <div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {loading ? '—' : card.value}
                </div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mt-0.5">
                  {card.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{card.sub}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
