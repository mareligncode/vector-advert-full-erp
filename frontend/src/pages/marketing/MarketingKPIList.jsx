import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Trash2, Edit2, Eye, X, TrendingUp, Paperclip } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import {
  StatusBadge,
  DetailModal,
  formatDate,
  formatBirr,
  formatEmpName,
  translateMarketingEnum,
  computeClientPlanAchievement
} from './components/MarketingBadges';

const EMPTY_FORM = {
  planID: '',
  planKpiId: '',
  kpiName: '',
  measurementUnit: '',
  planType: 'monthly',
  customDate: '',
  recordedDate: '',
  mainTask: '',
  plannedValue: 0,
  actualValue: 0,
  revenueGenerated: 0,
  activityStatus: 'good',
  analysisNotes: ''
};

export default function MarketingKPIList() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [plans, setPlans] = useState([]);
  const [planSummaries, setPlanSummaries] = useState([]);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailTarget, setDetailTarget] = useState(null);
  const [error, setError] = useState('');

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const [kpiRes, planRes, summaryRes] = await Promise.all([
        marketingService.kpiTrackers.list({
          search: search || undefined,
          planID: planFilter || undefined
        }),
        marketingService.plans.list({ limit: 100 }),
        marketingService.kpiTrackers.getSummary({
          planID: planFilter || undefined
        })
      ]);
      if (kpiRes.success) setItems(kpiRes.data || []);
      if (planRes.success) setPlans(planRes.data || []);
      if (summaryRes.success) setPlanSummaries(summaryRes.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, planFilter]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const selectedPlan = useMemo(
    () => plans.find((p) => String(p._id) === String(form.planID)) || null,
    [plans, form.planID]
  );

  const selectedPlanTasks = useMemo(() => {
    if (!selectedPlan || !Array.isArray(selectedPlan.goal)) return [];
    const list = [];
    selectedPlan.goal.forEach((g, gi) => {
      (g.mainTasks || []).forEach((mt, ti) => {
        if (mt?.title) {
          list.push({
            key: `${gi}-${ti}`,
            label: `${g.goalNumber || gi + 1}.${mt.taskNumber || ti + 1} ${mt.title}`,
            title: mt.title
          });
        }
      });
    });
    return list;
  }, [selectedPlan]);

  const handlePlanSelect = (nextPlanId) => {
    const plan = plans.find((p) => String(p._id) === String(nextPlanId));
    setForm((prev) => ({
      ...prev,
      planID: nextPlanId,
      planKpiId: '',
      kpiName: '',
      measurementUnit: '',
      planType: plan?.periodType || prev.planType
    }));
  };

  const handlePlanKpiSelect = (nextKpiId) => {
    const kpi = (selectedPlan?.kpi || []).find((k) => String(k._id) === String(nextKpiId));
    if (!kpi) {
      setForm((prev) => ({ ...prev, planKpiId: '', kpiName: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      planKpiId: kpi._id,
      kpiName: kpi.name || '',
      measurementUnit: kpi.measurementUnit || prev.measurementUnit,
      plannedValue: Number(kpi.targetNumber || 0),
      mainTask: prev.mainTask.trim() ? prev.mainTask : kpi.name || ''
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setError('');
      const payload = {
        planID: form.planID ? form.planID : editing ? null : undefined,
        planKpiId: form.planKpiId || null,
        kpiName: form.kpiName || undefined,
        measurementUnit: form.measurementUnit || undefined,
        planType: form.planType,
        customDate: form.customDate || undefined,
        recordedDate: form.recordedDate || undefined,
        mainTask: form.mainTask,
        plannedValue: Number(form.plannedValue || 0),
        actualValue: Number(form.actualValue || 0),
        revenueGenerated: Number(form.revenueGenerated || 0),
        activityStatus: form.activityStatus,
        analysisNotes: form.analysisNotes
      };
      if (editing) {
        await marketingService.kpiTrackers.update(editing._id, payload);
      } else {
        await marketingService.kpiTrackers.create(payload);
      }
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      fetchItems();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to save KPI tracker');
    }
  };

  const livePlanned = Number(form.plannedValue || 0);
  const liveActual = Number(form.actualValue || 0);
  const liveVariance = liveActual - livePlanned;
  const liveAchievedPct =
    livePlanned > 0 ? Number(((liveActual / livePlanned) * 100).toFixed(2)) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {t('marketing.nav.kpi', 'Marketing KPI Tracker')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.kpi.subtitle', 'Track planned vs actual metrics with automatic variance calculation')}
          </p>
        </div>
        {isLead && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setError('');
              setForm({
                ...EMPTY_FORM,
                planID: planFilter || '',
                planType:
                  plans.find((p) => String(p._id) === String(planFilter))?.periodType || 'monthly'
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('marketing.kpi.newBtn', 'Record KPI')}</span>
          </button>
        )}
      </div>

      {!isLead && (
        <div className="p-3.5 rounded-2xl bg-[#00ced1]/10 border border-[#00ced1]/30 text-xs font-semibold text-slate-700 dark:text-slate-200">
          {t(
            'marketing.kpi.staffAutoNotice',
            'Marketing staff KPIs are automatically generated from your completed/submitted Activity Reports.'
          )}
        </div>
      )}

      {/* Connected Plan Achievement Overview */}
      <div className="bg-white dark:bg-[#0e1626] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00ced1]" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {t('marketing.kpi.planAchievement', 'Plan Achievement Overview')}
            </h2>
          </div>
          {planFilter && (
            <button
              type="button"
              onClick={() => setPlanFilter('')}
              className="text-[11px] font-bold text-[#00ced1] hover:underline cursor-pointer"
            >
              {t('marketing.kpi.allPlans', 'All Plans')}
            </button>
          )}
        </div>

        {planSummaries.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('marketing.kpi.noPlanKpis', 'Create or link a Marketing Plan with KPIs to track final achievement.')}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {planSummaries.slice(0, 6).map((planRow) => {
              const summary = planRow.summary || computeClientPlanAchievement(planRow);
              const isSelected = String(planFilter) === String(planRow._id);
              return (
                <button
                  key={planRow._id}
                  type="button"
                  onClick={() =>
                    setPlanFilter((prev) => (String(prev) === String(planRow._id) ? '' : planRow._id))
                  }
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-2.5 ${
                    isSelected
                      ? 'border-[#00ced1] bg-[#00ced1]/5'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238]/60 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white font-mono">
                        {planRow.planNumber}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {translateMarketingEnum(planRow.planType, i18n.language)} •{' '}
                        {translateMarketingEnum(planRow.periodType, i18n.language)} •{' '}
                        {t('marketing.kpi.trackerEntries', {
                          count: planRow.trackerStats?.entriesCount || 0
                        })}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-black text-[#00ced1]">
                        {summary.overallAchievedPct}%
                      </div>
                      <StatusBadge value={planRow.status} />
                    </div>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#00ced1] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, summary.overallAchievedPct))}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                    <span>
                      {t('marketing.kpi.kpiAchieved', 'KPI Achieved')}:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {summary.kpiAchievedPct}%
                      </strong>
                    </span>
                    <span>
                      {t('marketing.kpi.tasksCompleted', 'Subtasks Completed')}:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {summary.completedSubtasks}/{summary.totalSubtasks} ({summary.taskCompletionPct}%)
                      </strong>
                    </span>
                  </div>

                  {Array.isArray(planRow.kpi) && planRow.kpi.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {planRow.kpi.slice(0, 3).map((k, idx) => (
                        <span
                          key={k._id || idx}
                          className="px-1.5 py-0.5 rounded bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {k.name}: {k.actualNumber || 0}/{k.targetNumber || 0} (
                          {k.planAchieved ?? 0}%)
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-3 bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.kpi.searchPlaceholder', 'Search tracker number, main task, or notes...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
        >
          <option value="">{t('marketing.kpi.allPlans', 'All Plans')}</option>
          {plans.map((p) => (
            <option key={p._id} value={p._id}>
              {p.planNumber} ({translateMarketingEnum(p.planType, i18n.language)})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.kpi.trackerCol', 'Tracker #')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.planPeriodCol', 'Plan / Period')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.mainTaskCol', 'Main Task')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.sourceCol', 'Source')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.plannedCol', 'Planned')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.actualCol', 'Actual')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.varianceCol', 'Variance')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.achievedCol', 'Achieved %')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.ratingCol', 'Rating')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.recordedByCol', 'Recorded By')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const pct =
                    item.achievedPercentage !== undefined
                      ? Number(item.achievedPercentage)
                      : Number(item.plannedValue) > 0
                      ? Number(((Number(item.actualValue || 0) / Number(item.plannedValue)) * 100).toFixed(2))
                      : 0;
                  return (
                    <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                        {item.trackerNumber}
                        <div className="text-[10px] text-slate-400">{formatDate(item.recordedDate)}</div>
                      </td>
                      <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">
                        {translateMarketingEnum(item.planType, i18n.language) || '—'}
                        <div className="text-[10px] text-slate-400">
                          {item.planID?.planNumber || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                        <div>{item.mainTask || '—'}</div>
                        {item.kpiName && item.kpiName !== item.mainTask && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-[#00ced1]/10 text-[#008b8e] dark:text-[#00ced1] text-[10px] font-bold">
                            {item.kpiName}
                          </span>
                        )}
                        {item.analysisNotes && (
                          <div className="text-[10px] text-slate-400 truncate max-w-[200px]">
                            {item.analysisNotes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {item.sourceType === 'activity_report' || item.reportID ? (
                          <div>
                            <span className="inline-block px-2 py-0.5 rounded-full bg-[#00ced1]/15 text-[#008b8e] dark:text-[#00ced1] text-[10px] font-bold">
                              {t('marketing.kpi.fromReport', {
                                number: item.reportID?.reportNumber || 'Report'
                              })}
                            </span>
                            {item.activityID?.activityNumber && (
                              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                {item.activityID.activityNumber}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                            {t('marketing.kpi.manualEntry', 'Manual (Lead)')}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {item.plannedValue ?? 0}{' '}
                        {item.measurementUnit ? (
                          <span className="text-[10px] text-slate-400">{item.measurementUnit}</span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 font-bold">
                        {item.actualValue ?? 0}{' '}
                        {item.measurementUnit ? (
                          <span className="text-[10px] text-slate-400 font-normal">
                            {item.measurementUnit}
                          </span>
                        ) : null}
                        {Number(item.revenueGenerated) > 0 && (
                          <div className="text-[10px] text-emerald-600 font-semibold">
                            Revenue: {formatBirr(item.revenueGenerated)}
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 font-bold ${
                          (item.varianceValue ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {(item.varianceValue ?? 0) >= 0 ? `+${item.varianceValue}` : item.varianceValue}
                      </td>
                      <td className="py-3 px-4 font-extrabold">
                        <span
                          className={
                            pct >= 100
                              ? 'text-emerald-600'
                              : pct >= 50
                              ? 'text-[#00ced1]'
                              : 'text-amber-600'
                          }
                        >
                          {pct}%
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={item.activityStatus} />
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {formatEmpName(item.createdBy)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(item)}
                            title={t('marketing.common.viewDetails', 'View Details')}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEvidenceTarget(item)}
                            title="Attachments (Evidence)"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                          >
                            <Paperclip className="w-4 h-4" />
                          </button>
                          {isLead && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(item);
                                  setError('');
                                  setForm({
                                    planID: item.planID?._id || item.planID || '',
                                    planKpiId: item.planKpiId || '',
                                    kpiName: item.kpiName || '',
                                    measurementUnit: item.measurementUnit || '',
                                    planType: item.planType || 'monthly',
                                    customDate: item.customDate ? item.customDate.slice(0, 10) : '',
                                    recordedDate: item.recordedDate ? item.recordedDate.slice(0, 10) : '',
                                    mainTask: item.mainTask || '',
                                    plannedValue: item.plannedValue ?? 0,
                                    actualValue: item.actualValue ?? 0,
                                    revenueGenerated: item.revenueGenerated ?? 0,
                                    activityStatus: item.activityStatus || 'good',
                                    analysisNotes: item.analysisNotes || ''
                                  });
                                  setModalOpen(true);
                                }}
                                title={t('marketing.common.edit', 'Edit')}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (window.confirm(t('marketing.kpi.deleteConfirm', 'Delete KPI record?'))) {
                                    await marketingService.kpiTrackers.remove(item._id);
                                    fetchItems();
                                  }
                                }}
                                title={t('marketing.common.delete', 'Delete')}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isLead && modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing
                  ? t('marketing.kpi.editTitle', { number: editing.trackerNumber })
                  : t('marketing.kpi.newBtn', 'Record KPI')}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto">
              {error && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 font-semibold">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  {t('marketing.common.linkedPlan', 'Linked Plan (Optional)')}
                </label>
                <select
                  value={form.planID}
                  onChange={(e) => handlePlanSelect(e.target.value)}
                  className="brand-input"
                >
                  <option value="">{t('marketing.common.linkedPlan', 'Linked Plan (Optional)')}</option>
                  {plans.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.planNumber} ({translateMarketingEnum(p.planType, i18n.language)} •{' '}
                      {translateMarketingEnum(p.periodType, i18n.language)})
                    </option>
                  ))}
                </select>
              </div>

              {selectedPlan && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      {t('marketing.kpi.linkedPlanKpi', 'Linked Plan KPI (Auto-fills Target)')}
                    </label>
                    <select
                      value={form.planKpiId}
                      onChange={(e) => handlePlanKpiSelect(e.target.value)}
                      className="brand-input"
                    >
                      <option value="">
                        {t('marketing.kpi.selectPlanKpi', 'Select Plan KPI (Optional)')}
                      </option>
                      {(selectedPlan.kpi || []).map((k) => (
                        <option key={k._id} value={k._id}>
                          {k.name} ({k.actualNumber || 0}/{k.targetNumber || 0} {k.measurementUnit || ''})
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedPlanTasks.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                        {t('marketing.kpi.selectMainTask', 'Pick Plan Main Task (Optional)')}
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) setForm((p) => ({ ...p, mainTask: e.target.value }));
                        }}
                        className="brand-input"
                      >
                        <option value="">
                          {t('marketing.kpi.selectMainTask', 'Pick Plan Main Task (Optional)')}
                        </option>
                        {selectedPlanTasks.map((mt) => (
                          <option key={mt.key} value={mt.title}>
                            {mt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  {t('marketing.kpi.mainTaskCol', 'Main Task')} *
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('marketing.kpi.mainTaskCol', 'Main Task')}
                  value={form.mainTask}
                  onChange={(e) => setForm({ ...form, mainTask: e.target.value })}
                  className="brand-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.common.period', 'Period')}
                  </label>
                  <select
                    value={form.planType}
                    onChange={(e) => setForm({ ...form, planType: e.target.value })}
                    className="brand-input"
                  >
                    {['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'].map((pt) => (
                      <option key={pt} value={pt}>
                        {translateMarketingEnum(pt, i18n.language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.kpi.ratingCol', 'Rating')}
                  </label>
                  <select
                    value={form.activityStatus}
                    onChange={(e) => setForm({ ...form, activityStatus: e.target.value })}
                    className="brand-input"
                  >
                    {['poor', 'fair', 'good', 'very_good', 'excellent'].map((st) => (
                      <option key={st} value={st}>
                        {translateMarketingEnum(st, i18n.language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.kpi.recordedDate', 'Recorded Date')}
                  </label>
                  <input
                    type="date"
                    value={form.recordedDate}
                    onChange={(e) => setForm({ ...form, recordedDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.kpi.customDate', 'Custom Date')}
                  </label>
                  <input
                    type="date"
                    value={form.customDate}
                    onChange={(e) => setForm({ ...form, customDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.kpi.plannedCol', 'Planned')}
                  </label>
                  <input
                    type="number"
                    value={form.plannedValue}
                    onChange={(e) => setForm({ ...form, plannedValue: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.kpi.actualCol', 'Actual Achieved')} ({form.measurementUnit || 'KPI Unit'})
                  </label>
                  <input
                    type="number"
                    value={form.actualValue}
                    onChange={(e) => setForm({ ...form, actualValue: e.target.value })}
                    className="brand-input"
                  />
                  <span className="block text-[10px] text-slate-400 mt-0.5">
                    Count achieved (used for Variance &amp; %)
                  </span>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.kpi.measurementUnit', 'Measurement Unit')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('marketing.kpi.measurementUnit', 'Measurement Unit')}
                    value={form.measurementUnit}
                    onChange={(e) => setForm({ ...form, measurementUnit: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    {t('marketing.kpi.revenueEtb', 'Revenue Generated (ETB)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.revenueGenerated}
                    onChange={(e) => setForm({ ...form, revenueGenerated: e.target.value })}
                    className="brand-input"
                  />
                  <span className="block text-[10px] text-slate-400 mt-0.5">
                    Total money earned (ETB)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800">
                <span>
                  {t('marketing.kpi.varianceCol', 'Variance')}:{' '}
                  <strong className={liveVariance >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                    {liveVariance >= 0 ? `+${liveVariance}` : liveVariance}
                  </strong>
                </span>
                <span>
                  {t('marketing.kpi.achievedCol', 'Achieved %')}:{' '}
                  <strong className="text-[#00ced1]">{liveAchievedPct}%</strong>
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  {t('marketing.kpi.analysisNotes', 'Analysis Notes')}
                </label>
                <textarea
                  rows={2}
                  placeholder={t('marketing.kpi.analysisNotes', 'Analysis Notes')}
                  value={form.analysisNotes}
                  onChange={(e) => setForm({ ...form, analysisNotes: e.target.value })}
                  className="brand-input"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  {t('marketing.common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                >
                  {t('marketing.kpi.saveKpi', 'Save KPI')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`${detailTarget?.trackerNumber || ''} • ${detailTarget?.mainTask || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.planPeriodCol', 'Plan / Period')}</span>
                <span className="font-bold">
                  {detailTarget.planID?.planNumber || '—'} •{' '}
                  {translateMarketingEnum(detailTarget.planType, i18n.language)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.plannedCol', 'Planned')}</span>
                <span className="font-bold">
                  {detailTarget.plannedValue ?? 0} {detailTarget.measurementUnit || ''}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.actualCol', 'Actual')}</span>
                <span className="font-bold">
                  {detailTarget.actualValue ?? 0} {detailTarget.measurementUnit || ''}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.varianceCol', 'Variance')}</span>
                <span
                  className={`font-bold ${
                    (detailTarget.varianceValue ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {(detailTarget.varianceValue ?? 0) >= 0
                    ? `+${detailTarget.varianceValue}`
                    : detailTarget.varianceValue}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.achievedCol', 'Achieved %')}</span>
                <span className="font-extrabold text-[#00ced1]">
                  {detailTarget.achievedPercentage ?? 0}%
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.ratingCol', 'Rating')}</span>
                <StatusBadge value={detailTarget.activityStatus} />
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.revenueEtb', 'Revenue Generated (ETB)')}</span>
                <span className="font-bold">{formatBirr(detailTarget.revenueGenerated)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.recordedDate', 'Recorded Date')}</span>
                <span className="font-bold">{formatDate(detailTarget.recordedDate)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.recordedByCol', 'Recorded By')}</span>
                <span className="font-bold">{formatEmpName(detailTarget.createdBy)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.kpi.sourceCol', 'Source')}</span>
                <span className="font-bold">
                  {detailTarget.reportID?.reportNumber
                    ? t('marketing.kpi.fromReport', { number: detailTarget.reportID.reportNumber })
                    : t('marketing.kpi.manualEntry', 'Manual (Lead)')}
                </span>
              </div>
              {detailTarget.activityID?.activityNumber && (
                <div>
                  <span className="text-slate-400 block">{t('marketing.kpi.linkedActivity', 'Linked Activity')}</span>
                  <span className="font-bold font-mono">{detailTarget.activityID.activityNumber}</span>
                </div>
              )}
            </div>

            <div>
              <span className="text-slate-400 block">{t('marketing.kpi.analysisNotes', 'Analysis Notes')}</span>
              <p className="whitespace-pre-wrap">{detailTarget.analysisNotes || '—'}</p>
            </div>

            {detailTarget.planID && typeof detailTarget.planID === 'object' && (() => {
              const planSummary = computeClientPlanAchievement(detailTarget.planID);
              return (
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238]/60 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-700 dark:text-slate-200">
                      {t('marketing.kpi.planSummaryTitle', 'Plan Achievement Rollup')} ({detailTarget.planID.planNumber})
                    </span>
                    <span className="font-black text-[#00ced1]">
                      {planSummary.overallAchievedPct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#00ced1]"
                      style={{ width: `${Math.min(100, Math.max(0, planSummary.overallAchievedPct))}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {t('marketing.kpi.kpiAchieved', 'KPI Achieved')}: <strong>{planSummary.kpiAchievedPct}%</strong>
                    </span>
                    <span>
                      {t('marketing.kpi.tasksCompleted', 'Subtasks Completed')}:{' '}
                      <strong>
                        {planSummary.completedSubtasks}/{planSummary.totalSubtasks} ({planSummary.taskCompletionPct}%)
                      </strong>
                    </span>
                    <span>
                      {t('marketing.kpi.revenueEtb', 'Revenue Generated (ETB)')}:{' '}
                      <strong>{formatBirr(planSummary.revenueTotal)}</strong>
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </DetailModal>
      {evidenceTarget && (
        <EvidenceDrawer
          isOpen={Boolean(evidenceTarget)}
          onClose={() => setEvidenceTarget(null)}
          entityType="MarketingKPITracker"
          entityId={evidenceTarget._id}
          entityTitle={`Marketing KPI — ${evidenceTarget.kpiName || evidenceTarget._id}`}
        />
      )}
    </div>
  );
}
