import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Paperclip, MessageSquare, Trash2, Edit2, Eye, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import {
  StatusBadge,
  DetailModal,
  formatDate,
  formatBirr,
  formatEmpName,
  translateMarketingEnum
} from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';

const EMPTY_REPORT_KPI = () => ({
  planKpiId: '',
  kpiName: '',
  measurementUnit: '',
  targetNumber: 0,
  actualValue: 0,
  achievedPercentage: 0,
  amountBirr: 0
});

const EMPTY_FORM = {
  reportCode: '',
  planID: '',
  activityID: '',
  planType: 'monthly',
  channelType: 'digital',
  isOutOfPlan: false,
  mainActivityNumber: '',
  reportDate: '',
  periodStart: '',
  periodEnd: '',
  locationAddress: '',
  timeSpentHours: 0,
  costBirr: 0,
  taskDescription: '',
  challengesProblems: '',
  correctiveAction: '',
  remark: '',
  managementComments: '',
  note: '',
  status: 'submitted',
  kpi: [EMPTY_REPORT_KPI()]
};

export default function MarketingReportList() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [plans, setPlans] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [channelFilter, setChannelFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailTarget, setDetailTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const [rptRes, planRes, actRes] = await Promise.all([
        marketingService.reports.list({ limit: 500 }),
        marketingService.plans.list({ limit: 100 }),
        marketingService.activities.list({ limit: 100 })
      ]);
      if (rptRes.success) setItems(rptRes.data || []);
      if (planRes.success) setPlans(planRes.data || []);
      if (actRes.success) setActivities(actRes.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const filteredItems = items.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (channelFilter !== 'all' && item.channelType !== channelFilter) return false;
    return true;
  });

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems,
    totalItems
  } = useSearchPagination(filteredItems, {
    searchExtractor: (it) =>
      [
        it.reportNumber,
        it.reportCode,
        it.taskDescription,
        it.locationAddress,
        it.channelType,
        it.planType,
        it.status,
        formatEmpName(it.createdBy)
      ].join(' ')
  });

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      reportCode: form.reportCode || undefined,
      planID: form.planID || undefined,
      activityID: form.activityID || undefined,
      mainActivityNumber: form.mainActivityNumber ? Number(form.mainActivityNumber) : undefined,
      reportDate: form.reportDate || undefined,
      periodStart: form.periodStart || undefined,
      periodEnd: form.periodEnd || undefined,
      timeSpentHours: Number(form.timeSpentHours || 0),
      costBirr: Number(form.costBirr || 0),
      kpi: (form.kpi || [])
        .filter((k) => k.measurementUnit?.trim() || k.kpiName?.trim() || k.planKpiId)
        .map((k) => ({
          planKpiId: k.planKpiId || null,
          kpiName: k.kpiName || undefined,
          measurementUnit: k.measurementUnit || '',
          targetNumber: Number(k.targetNumber || 0),
          actualValue: Number(k.actualValue || 0),
          achievedPercentage: Number(k.achievedPercentage || 0),
          amountBirr: Number(k.amountBirr || 0)
        })),
      ...(form.note.trim() ? { note: form.note.trim() } : {})
    };
    if (editing) {
      await marketingService.reports.update(editing._id, payload);
    } else {
      await marketingService.reports.create(payload);
    }
    setModalOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    fetchItems();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {t('marketing.nav.reports', 'Activity Reports')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.reports.subtitle', 'Execution reports, period dates, KPIs, hours, cost (ETB) & Evidence attachments')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm(EMPTY_FORM);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('marketing.reports.newBtn', 'New Activity Report')}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t('marketing.reports.searchPlaceholder', 'Search report number, location, or description...')}
          className="flex-1"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <option value="all">{t('marketing.common.allStatuses', 'All Statuses')}</option>
          {['started', 'in_progress', 'completed', 'submitted', 'reviewed'].map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          value={channelFilter}
          onChange={(e) => {
            setChannelFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs font-semibold"
        >
          <option value="all">{t('marketing.common.allChannels', 'All Channels')}</option>
          {['digital', 'offline', 'event', 'pr', 'outbound', 'other'].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.reports.reportCol', 'Report #')}</th>
                <th className="py-3 px-4">{t('marketing.common.channel', 'Channel')}</th>
                <th className="py-3 px-4">{t('marketing.reports.descriptionCol', 'Description')}</th>
                <th className="py-3 px-4">{t('marketing.reports.hoursCol', 'Hours')}</th>
                <th className="py-3 px-4">{t('marketing.reports.costCol', 'Cost')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4">{t('marketing.common.createdBy', 'Created By')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item.reportNumber}
                      <div className="text-[10px] text-slate-400">{formatDate(item.reportDate)}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                      {item.channelType || '—'} • {item.planType || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[220px] truncate">
                      {item.taskDescription || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {item.timeSpentHours || 0}h
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {formatBirr(item.costBirr)}
                    </td>
                    <td className="py-3 px-4">
                      {isLead ? (
                        <select
                          value={item.status}
                          onChange={async (e) => {
                            await marketingService.reports.updateStatus(item._id, {
                              status: e.target.value
                            });
                            fetchItems();
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
                        >
                          {['started', 'in_progress', 'completed', 'submitted', 'reviewed'].map((s) => (
                            <option key={s} value={s}>
                              {s.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge value={item.status} />
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {formatEmpName(item.createdBy)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.reports.get(item._id);
                            if (res.success) setDetailTarget(res.data);
                          }}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(item)}
                          title="Evidence"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.reports.get(item._id);
                            if (res.success) setCommentTarget(res.data);
                          }}
                          title="Comments"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setForm({
                              reportCode: item.reportCode || '',
                              planID: item.planID?._id || item.planID || '',
                              activityID: item.activityID?._id || item.activityID || '',
                              planType: item.planType || 'monthly',
                              channelType: item.channelType || 'digital',
                              isOutOfPlan: Boolean(item.isOutOfPlan),
                              mainActivityNumber: item.mainActivityNumber ?? '',
                              reportDate: item.reportDate ? item.reportDate.slice(0, 10) : '',
                              periodStart: item.periodStart ? item.periodStart.slice(0, 10) : '',
                              periodEnd: item.periodEnd ? item.periodEnd.slice(0, 10) : '',
                              locationAddress: item.locationAddress || '',
                              timeSpentHours: item.timeSpentHours ?? 0,
                              costBirr: item.costBirr ?? 0,
                              taskDescription: item.taskDescription || '',
                              challengesProblems: item.challengesProblems || '',
                              correctiveAction: item.correctiveAction || '',
                              remark: item.remark || '',
                              managementComments: item.managementComments || '',
                              note: '',
                              status: item.status || 'submitted',
                              kpi:
                                item.kpi?.length > 0
                                  ? item.kpi.map((k) => ({
                                      planKpiId: k.planKpiId || '',
                                      kpiName: k.kpiName || '',
                                      measurementUnit: k.measurementUnit || '',
                                      targetNumber: k.targetNumber ?? 0,
                                      actualValue: k.actualValue ?? 0,
                                      achievedPercentage: k.achievedPercentage ?? 0,
                                      amountBirr: k.amountBirr ?? 0
                                    }))
                                  : [EMPTY_REPORT_KPI()]
                            });
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isLead && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm('Delete report?')) {
                                await marketingService.reports.remove(item._id);
                                fetchItems();
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={totalItems}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
          className="px-4 pb-4 mt-0"
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.reportNumber}` : 'New Activity Report'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.linkedPlan', 'Linked Plan (Optional)')}
                  </label>
                  <select
                    value={form.planID}
                    onChange={(e) => {
                      const nextPlanId = e.target.value;
                      const chosenPlan = plans.find((p) => String(p._id) === String(nextPlanId));
                      setForm((p) => ({
                        ...p,
                        planID: nextPlanId,
                        planType: chosenPlan?.periodType || p.planType,
                        channelType: chosenPlan?.planType || p.channelType
                      }));
                    }}
                    className="brand-input"
                  >
                    <option value="">{t('marketing.common.none', 'None')}</option>
                    {plans.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.planNumber} ({translateMarketingEnum(p.planType, i18n.language)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.linkedActivity', 'Linked Activity (Optional)')}
                  </label>
                  <select
                    value={form.activityID}
                    onChange={(e) => {
                      const nextActId = e.target.value;
                      const act = activities.find((a) => String(a._id) === String(nextActId));
                      if (!act) {
                        setForm((p) => ({ ...p, activityID: '' }));
                        return;
                      }
                      const actPlanId = act.planID?._id || act.planID || '';
                      const actPlan = plans.find((pl) => String(pl._id) === String(actPlanId));
                      const linkedKpi = act.planKpiId
                        ? (actPlan?.kpi || []).find((k) => String(k._id) === String(act.planKpiId))
                        : null;

                      setForm((p) => {
                        const nextKpis = [...(p.kpi || [EMPTY_REPORT_KPI()])];
                        if (linkedKpi && !nextKpis[0]?.planKpiId) {
                          nextKpis[0] = {
                            ...EMPTY_REPORT_KPI(),
                            ...nextKpis[0],
                            planKpiId: linkedKpi._id,
                            kpiName: linkedKpi.name || '',
                            measurementUnit: linkedKpi.measurementUnit || nextKpis[0]?.measurementUnit || '',
                            targetNumber: Number(linkedKpi.targetNumber || 0)
                          };
                        }
                        return {
                          ...p,
                          activityID: nextActId,
                          planID: actPlanId || p.planID,
                          planType: act.planType || actPlan?.periodType || p.planType,
                          channelType: act.channelType || p.channelType,
                          isOutOfPlan: Boolean(act.isOutOfPlan),
                          mainActivityNumber: act.mainActivityNumber ?? p.mainActivityNumber,
                          kpi: nextKpis
                        };
                      });
                    }}
                    className="brand-input"
                  >
                    <option value="">{t('marketing.common.none', 'None')}</option>
                    {activities.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.activityNumber} {a.taskDetail ? `• ${a.taskDetail.slice(0, 28)}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.reportCode', 'Report Code (Optional)')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. RPT-001"
                    value={form.reportCode}
                    onChange={(e) => setForm({ ...form, reportCode: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.channelType', 'Channel Type')}
                  </label>
                  <select
                    value={form.channelType}
                    onChange={(e) => setForm({ ...form, channelType: e.target.value })}
                    className="brand-input"
                  >
                    <option value="digital">Digital</option>
                    <option value="physical">Physical</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.periodType', 'Period Type')}
                  </label>
                  <select
                    value={form.planType}
                    onChange={(e) => setForm({ ...form, planType: e.target.value })}
                    className="brand-input"
                  >
                    {['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'].map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.mainActivityNum', 'Main Activity #')}
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 1"
                    value={form.mainActivityNumber}
                    onChange={(e) => setForm({ ...form, mainActivityNumber: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 py-2">
                  <input
                    type="checkbox"
                    checked={form.isOutOfPlan}
                    onChange={(e) => setForm({ ...form, isOutOfPlan: e.target.checked })}
                  />
                  {t('marketing.common.outOfPlan', 'Out of Plan')}
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.reportDate', 'Report Date')}
                  </label>
                  <input
                    type="date"
                    value={form.reportDate}
                    onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.periodStart', 'Period Start')}
                  </label>
                  <input
                    type="date"
                    value={form.periodStart}
                    onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.periodEnd', 'Period End')}
                  </label>
                  <input
                    type="date"
                    value={form.periodEnd}
                    onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.locationAddress', 'Location Address')}
                  </label>
                  <input
                    type="text"
                    placeholder="Enter location / channel"
                    value={form.locationAddress}
                    onChange={(e) => setForm({ ...form, locationAddress: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.timeSpentHours', 'Time Spent (Hours)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.timeSpentHours}
                    onChange={(e) => setForm({ ...form, timeSpentHours: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.costBirr', 'Cost (ETB)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.costBirr}
                    onChange={(e) => setForm({ ...form, costBirr: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.reports.taskDescription', 'Task Description *')}
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Describe completed work and deliverables"
                  value={form.taskDescription}
                  onChange={(e) => setForm({ ...form, taskDescription: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.challengesProblems', 'Challenges / Problems')}
                  </label>
                  <input
                    type="text"
                    placeholder="Any blockers or challenges"
                    value={form.challengesProblems}
                    onChange={(e) => setForm({ ...form, challengesProblems: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.correctiveAction', 'Corrective Action')}
                  </label>
                  <input
                    type="text"
                    placeholder="Actions taken to resolve"
                    value={form.correctiveAction}
                    onChange={(e) => setForm({ ...form, correctiveAction: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <div>
                    <span>{t('marketing.reports.reportKpis', 'Report KPIs')}</span>
                    <p className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                      {t(
                        'marketing.kpi.reportSyncHint',
                        'Completed or submitted report KPIs automatically update KPI Tracker and Marketing Plan achievement.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        kpi: [...p.kpi, EMPTY_REPORT_KPI()]
                      }))
                    }
                    className="text-[#00ced1] cursor-pointer"
                  >
                    {t('marketing.plans.addKpi', '+ Add KPI')}
                  </button>
                </div>
                {(() => {
                  const linkedPlan = plans.find((pl) => String(pl._id) === String(form.planID));
                  const planKpis = linkedPlan?.kpi || [];
                  return form.kpi.map((k, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200/70 dark:border-slate-800 space-y-2"
                    >
                      {planKpis.length > 0 && (
                        <select
                          value={k.planKpiId || ''}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            const matched = planKpis.find((pk) => String(pk._id) === String(nextId));
                            setForm((p) => ({
                              ...p,
                              kpi: p.kpi.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      planKpiId: nextId,
                                      kpiName: matched?.name || '',
                                      measurementUnit:
                                        matched?.measurementUnit || item.measurementUnit || '',
                                      targetNumber: matched
                                        ? Number(matched.targetNumber || 0)
                                        : item.targetNumber
                                    }
                                  : item
                              )
                            }));
                          }}
                          className="brand-input"
                        >
                          <option value="">
                            {t('marketing.kpi.selectPlanKpi', 'Select Plan KPI (Optional)')}
                          </option>
                          {planKpis.map((pk) => (
                            <option key={pk._id} value={pk._id}>
                              {pk.name} ({pk.targetNumber || 0} {pk.measurementUnit || ''})
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                            {t('marketing.kpi.kpiName', 'KPI Name')}
                          </label>
                          <input
                            type="text"
                            placeholder="KPI Name"
                            value={k.kpiName}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.map((item, i) =>
                                  i === idx ? { ...item, kpiName: e.target.value } : item
                                )
                              }))
                            }
                            className="brand-input"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                            {t('marketing.kpi.measurementUnit', 'Unit')}
                          </label>
                          <input
                            type="text"
                            placeholder={t('marketing.kpi.measurementUnit', 'Unit')}
                            value={k.measurementUnit}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.map((item, i) =>
                                  i === idx ? { ...item, measurementUnit: e.target.value } : item
                                )
                              }))
                            }
                            className="brand-input"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                            {t('marketing.kpi.plannedCol', 'Target')}
                          </label>
                          <input
                            type="number"
                            placeholder={t('marketing.kpi.plannedCol', 'Target')}
                            value={k.targetNumber}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.map((item, i) => {
                                  if (i !== idx) return item;
                                  const nextTarget = Number(e.target.value || 0);
                                  const nextActual = Number(item.actualValue || 0);
                                  return {
                                    ...item,
                                    targetNumber: e.target.value,
                                    achievedPercentage:
                                      nextTarget > 0 && nextActual > 0
                                        ? Number(((nextActual / nextTarget) * 100).toFixed(2))
                                        : item.achievedPercentage
                                  };
                                })
                              }))
                            }
                            className="brand-input"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                            {t('marketing.kpi.actualCol', 'Actual')}
                          </label>
                          <input
                            type="number"
                            placeholder={t('marketing.kpi.actualCol', 'Actual')}
                            value={k.actualValue}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.map((item, i) => {
                                  if (i !== idx) return item;
                                  const target = Number(item.targetNumber || 0);
                                  const actual = Number(e.target.value || 0);
                                  return {
                                    ...item,
                                    actualValue: e.target.value,
                                    achievedPercentage:
                                      target > 0
                                        ? Number(((actual / target) * 100).toFixed(2))
                                        : item.achievedPercentage
                                  };
                                })
                              }))
                            }
                            className="brand-input"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                            {t('marketing.kpi.achievedCol', 'Achieved %')}
                          </label>
                          <input
                            type="number"
                            placeholder={t('marketing.kpi.achievedCol', 'Achieved %')}
                            value={k.achievedPercentage}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.map((item, i) => {
                                  if (i !== idx) return item;
                                  const target = Number(item.targetNumber || 0);
                                  const pct = Number(e.target.value || 0);
                                  return {
                                    ...item,
                                    achievedPercentage: e.target.value,
                                    actualValue:
                                      target > 0
                                        ? Number(((target * pct) / 100).toFixed(2))
                                        : item.actualValue
                                  };
                                })
                              }))
                            }
                            className="brand-input"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                            {t('marketing.kpi.revenueEtb', 'Amount ETB')}
                          </label>
                          <input
                            type="number"
                            placeholder={t('marketing.kpi.revenueEtb', 'Amount ETB')}
                            value={k.amountBirr}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.map((item, i) =>
                                  i === idx ? { ...item, amountBirr: e.target.value } : item
                                )
                              }))
                            }
                            className="brand-input"
                          />
                        </div>
                        {form.kpi.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.filter((_, i) => i !== idx)
                              }))
                            }
                            className="text-rose-500 font-bold text-xs hover:underline cursor-pointer pb-2"
                          >
                            {t('marketing.common.remove', 'Remove')}
                          </button>
                        )}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.status', 'Status')}
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="brand-input"
                  >
                    {(isLead
                      ? ['started', 'in_progress', 'completed', 'submitted', 'reviewed']
                      : ['started', 'in_progress', 'completed', 'submitted']
                    ).map((s) => (
                      <option key={s} value={s}>
                        {translateMarketingEnum(s, i18n.language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.remark', 'Remark')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('marketing.common.remark', 'Remark')}
                    value={form.remark}
                    onChange={(e) => setForm({ ...form, remark: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.evidenceNote', 'Evidence Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('marketing.common.evidenceNote', 'Evidence Note (optional)')}
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              {isLead && (
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.reports.managementComments', 'Management Comments')}
                  </label>
                  <input
                    type="text"
                    placeholder="Enter management feedback"
                    value={form.managementComments}
                    onChange={(e) => setForm({ ...form, managementComments: e.target.value })}
                    className="brand-input"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                >
                  Save Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Activity Report • ${detailTarget?.reportNumber || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">Period</span>
                <span className="font-bold">
                  {formatDate(detailTarget.periodStart)} – {formatDate(detailTarget.periodEnd)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Location</span>
                <span className="font-bold">{detailTarget.locationAddress || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Hours / Cost</span>
                <span className="font-bold">
                  {detailTarget.timeSpentHours}h • {formatBirr(detailTarget.costBirr)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Status</span>
                <StatusBadge value={detailTarget.status} />
              </div>
            </div>
            <div>
              <span className="text-slate-400 block">Task Description</span>
              <p>{detailTarget.taskDescription || '—'}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-slate-400 block">Challenges / Problems</span>
                <p>{detailTarget.challengesProblems || '—'}</p>
              </div>
              <div>
                <span className="text-slate-400 block">Corrective Action</span>
                <p>{detailTarget.correctiveAction || '—'}</p>
              </div>
            </div>
            {detailTarget.kpi?.length > 0 && (
              <div>
                <span className="text-slate-400 block mb-1.5 font-bold">
                  {t('marketing.reports.reportKpis', 'Report KPIs')}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detailTarget.kpi.map((k, idx) => (
                    <div
                      key={k._id || idx}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span>{k.kpiName || k.measurementUnit || `KPI #${idx + 1}`}</span>
                        <span className="text-[#00ced1]">{k.achievedPercentage ?? 0}%</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {t('marketing.kpi.actualCol', 'Actual')}: {k.actualValue ?? 0} /{' '}
                        {t('marketing.kpi.plannedCol', 'Target')}: {k.targetNumber ?? 0}{' '}
                        {k.measurementUnit} • {formatBirr(k.amountBirr)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {detailTarget.managementComments && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30">
                <span className="text-amber-700 dark:text-amber-300 font-bold block">
                  Management Comments
                </span>
                <p>{detailTarget.managementComments}</p>
              </div>
            )}
          </div>
        )}
      </DetailModal>

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType="MarketingActivityReport"
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.reportNumber}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Report Comments • ${commentTarget?.reportNumber || ''}`}
        comments={commentTarget?.comments || []}
        onAddComment={async (message) => {
          const res = await marketingService.reports.addComment(commentTarget._id, { message });
          if (res.success) setCommentTarget((p) => ({ ...p, comments: res.comments }));
        }}
        onEditComment={async (cid, message) => {
          await marketingService.reports.editComment(commentTarget._id, cid, { message });
          const refreshed = await marketingService.reports.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}
