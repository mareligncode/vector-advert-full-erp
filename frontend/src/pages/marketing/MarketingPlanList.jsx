import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  Search,
  Paperclip,
  MessageSquare,
  ShieldCheck,
  Trash2,
  Edit2,
  Eye,
  X,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import {
  hasAnyRole,
  MARKETING_LEAD_ROLES,
  MARKETING_EXECUTIVE_APPROVERS
} from '../../utils/rbac';
import {
  StatusBadge,
  ApprovalActionModal,
  ApprovalHistoryList,
  DetailModal,
  formatDate,
  formatBirr,
  formatEmpName,
  translateMarketingEnum,
  computeClientPlanAchievement
} from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const emptySubtask = () => ({
  title: '',
  description: '',
  status: 'pending',
  startDate: '',
  endDate: ''
});

const emptyTask = (num = 1) => ({
  taskNumber: num,
  title: '',
  description: '',
  subtasks: []
});

const emptyGoal = (num = 1) => ({
  goalNumber: num,
  title: '',
  description: '',
  mainTasks: [emptyTask(1)]
});

const emptyKpi = () => ({
  name: '',
  measurementUnit: 'count',
  performanceRating: 0,
  targetNumber: 0,
  actualNumber: 0,
  planAchieved: 0,
  revenueGenerated: 0
});

const todayDateStr = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  planID: '',
  planType: 'digital',
  periodType: 'monthly',
  createdDate: todayDateStr(),
  startDate: '',
  endDate: '',
  budget: 0,
  priority: 'medium',
  status: 'draft',
  remark: '',
  note: '',
  goal: [emptyGoal(1)],
  kpi: [emptyKpi()]
};

export default function MarketingPlanList() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);
  const canApprovePlan = hasAnyRole(user, MARKETING_EXECUTIVE_APPROVERS);

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [planTypeFilter, setPlanTypeFilter] = useState('');
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailTarget, setDetailTarget] = useState(null);
  const [approvalTarget, setApprovalTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);
  const [openAccordions, setOpenAccordions] = useState({ 'g-0': true, 't-0-0': true, 's-0-0': true });

  const toggleAccordion = (key) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const fetchPlans = useCallback(async () => {
    try {
      setLoading(true);
      const res = await marketingService.plans.list({
        search: search || undefined,
        planType: planTypeFilter || undefined
      });
      if (res.success) setPlans(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load marketing plans');
    } finally {
      setLoading(false);
    }
  }, [search, planTypeFilter]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const openCreate = () => {
    setEditingPlan(null);
    setForm({ ...EMPTY_FORM, createdDate: todayDateStr() });
    setModalOpen(true);
  };

  const openEdit = (plan) => {
    setEditingPlan(plan);
    setForm({
      planID: plan.planID || '',
      planType: plan.planType || 'digital',
      periodType: plan.periodType || 'monthly',
      createdDate: (plan.createdDate || plan.createdAt) ? String(plan.createdDate || plan.createdAt).slice(0, 10) : todayDateStr(),
      startDate: plan.startDate ? plan.startDate.slice(0, 10) : '',
      endDate: plan.endDate ? plan.endDate.slice(0, 10) : '',
      budget: plan.budget || 0,
      priority: plan.priority || 'medium',
      status: plan.status || 'draft',
      remark: plan.remark || '',
      note: '',
      goal:
        Array.isArray(plan.goal) && plan.goal.length > 0
          ? plan.goal.map((g, gi) => ({
              goalNumber: g.goalNumber || gi + 1,
              title: g.title || '',
              description: g.description || '',
              mainTasks: (g.mainTasks || []).map((t, ti) => ({
                taskNumber: t.taskNumber || ti + 1,
                title: t.title || '',
                description: t.description || '',
                subtasks: (t.subtasks || []).map((s) => ({
                  title: s.title || '',
                  description: s.description || '',
                  status: s.status || 'pending',
                  startDate: s.startDate ? s.startDate.slice(0, 10) : '',
                  endDate: s.endDate ? s.endDate.slice(0, 10) : ''
                }))
              }))
            }))
          : [emptyGoal(1)],
      kpi:
        Array.isArray(plan.kpi) && plan.kpi.length > 0
          ? plan.kpi.map((k) => ({
              name: k.name || '',
              measurementUnit: k.measurementUnit || 'count',
              performanceRating: k.performanceRating ?? 0,
              targetNumber: k.targetNumber ?? 0,
              actualNumber: k.actualNumber ?? 0,
              planAchieved: k.planAchieved ?? 0,
              revenueGenerated: k.revenueGenerated ?? 0
            }))
          : [emptyKpi()]
    });
    setModalOpen(true);
  };

  const updateGoal = (gi, patch) => {
    setForm((p) => ({
      ...p,
      goal: p.goal.map((g, idx) => (idx === gi ? { ...g, ...patch } : g))
    }));
  };

  const updateTask = (gi, ti, patch) => {
    setForm((p) => ({
      ...p,
      goal: p.goal.map((g, gIdx) =>
        gIdx === gi
          ? {
              ...g,
              mainTasks: g.mainTasks.map((t, tIdx) => (tIdx === ti ? { ...t, ...patch } : t))
            }
          : g
      )
    }));
  };

  const updateSubtask = (gi, ti, si, patch) => {
    setForm((p) => ({
      ...p,
      goal: p.goal.map((g, gIdx) =>
        gIdx === gi
          ? {
              ...g,
              mainTasks: g.mainTasks.map((t, tIdx) =>
                tIdx === ti
                  ? {
                      ...t,
                      subtasks: t.subtasks.map((s, sIdx) => (sIdx === si ? { ...s, ...patch } : s))
                    }
                  : t
              )
            }
          : g
      )
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError('');
      const payload = {
        ...(form.planID ? { planID: form.planID } : {}),
        planType: form.planType,
        periodType: form.periodType,
        createdDate: form.createdDate || undefined,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
        budget: Number(form.budget || 0),
        priority: form.priority,
        status: form.status,
        remark: form.remark,
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
        goal: form.goal
          .filter((g) => g.title.trim())
          .map((g, gi) => ({
            goalNumber: Number(g.goalNumber || gi + 1),
            title: g.title.trim(),
            description: g.description,
            mainTasks: (g.mainTasks || [])
              .filter((t) => t.title.trim())
              .map((t, ti) => ({
                taskNumber: Number(t.taskNumber || ti + 1),
                title: t.title.trim(),
                description: t.description,
                subtasks: (t.subtasks || [])
                  .filter((s) => s.title.trim())
                  .map((s) => ({
                    title: s.title.trim(),
                    description: s.description,
                    status: s.status || 'pending',
                    startDate: s.startDate || undefined,
                    endDate: s.endDate || undefined
                  }))
              }))
          })),
        kpi: form.kpi
          .filter((k) => k.name.trim())
          .map((k) => ({
            name: k.name.trim(),
            measurementUnit: k.measurementUnit,
            performanceRating: Number(k.performanceRating || 0),
            targetNumber: Number(k.targetNumber || 0),
            actualNumber: Number(k.actualNumber || 0),
            planAchieved: Number(k.planAchieved || 0),
            revenueGenerated: Number(k.revenueGenerated || 0)
          }))
      };

      if (editingPlan) {
        await marketingService.plans.update(editingPlan._id, payload);
      } else {
        await marketingService.plans.create(payload);
      }
      setModalOpen(false);
      fetchPlans();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save marketing plan');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (plan) => {
    const res = await marketingService.plans.get(plan._id);
    if (res.success) {
      setDetailTarget({ ...res.data, _achievementSummary: res.achievementSummary });
    }
  };

  const openComments = async (plan) => {
    const res = await marketingService.plans.get(plan._id);
    if (res.success) setCommentTarget(res.data);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {t('marketing.nav.plans', 'Marketing Plans')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.plans.subtitle', 'Physical & digital plans with goals, tasks, subtasks, KPIs, COO approval & Evidence')}
          </p>
        </div>
        {isLead && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('marketing.plans.newBtn', 'New Marketing Plan')}</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-3 bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.plans.searchPlaceholder', 'Search plan number, planID, or remark...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={planTypeFilter}
          onChange={(e) => setPlanTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
        >
          <option value="">{t('marketing.common.allChannels', 'All Channels')}</option>
          <option value="digital">{t('marketing.common.digital', 'Digital')}</option>
          <option value="physical">{t('marketing.common.physical', 'Physical')}</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.plans.planCol', 'Plan #')}</th>
                <th className="py-3 px-4">{t('marketing.plans.typePeriodCol', 'Type / Period')}</th>
                <th className="py-3 px-4">{t('marketing.plans.goalsKpisCol', 'Goals & KPIs')}</th>
                <th className="py-3 px-4">{t('marketing.plans.budgetCol', 'Budget')}</th>
                <th className="py-3 px-4">{t('marketing.common.priority', 'Priority')}</th>
                <th className="py-3 px-4">{t('marketing.common.approval', 'Approval')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4">{t('marketing.common.createdBy', 'Created By')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                plans.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {p.planNumber}
                      {p.planID && p.planID !== p.planNumber && (
                        <div className="text-[10px] text-slate-400">{p.planID}</div>
                      )}
                      <div className="text-[10px] font-normal text-slate-400">
                        {t('marketing.plans.createdDate', 'Created')}: {formatDate(p.createdDate || p.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                      {p.planType} • {p.periodType}
                      <div className="text-[10px] text-slate-400">
                        {formatDate(p.startDate)} – {formatDate(p.endDate)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[240px]">
                      <div className="truncate font-semibold">{p.goal?.[0]?.title || '—'}</div>
                      <div className="text-[10px] text-slate-400">
                        {p.goal?.length || 0} goals • {p.kpi?.length || 0} KPIs
                      </div>
                      {Array.isArray(p.kpi) && p.kpi.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {p.kpi.slice(0, 3).map((k, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#00ced1]/15 text-[#008b8e] dark:text-[#00ced1] text-[10px] font-bold"
                            >
                              <span>
                                {k.name}
                                {k.targetNumber
                                  ? `: ${k.actualNumber || 0}/${k.targetNumber} (${
                                      k.planAchieved ??
                                      Math.round(((k.actualNumber || 0) / k.targetNumber) * 100)
                                    }%)`
                                  : ''}
                              </span>
                              {Number(k.performanceRating) > 0 && (
                                <span className="px-1 rounded bg-amber-400/20 text-amber-600 dark:text-amber-300">
                                  ★ {k.performanceRating}/5
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {formatBirr(p.budget)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={p.priority} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={p.approvalStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {formatEmpName(p.createdBy)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(p)}
                          title={t('marketing.common.viewDetails', 'View Details')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isLead && (
                          <>
                            <button
                              type="button"
                              onClick={() => setApprovalTarget(p)}
                              title={t('marketing.common.approvalWorkflow', 'Approval Workflow')}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 cursor-pointer"
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEvidenceTarget(p)}
                              title={t('marketing.common.evidence', 'Evidence (Attachments & Notes)')}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                            >
                              <Paperclip className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openComments(p)}
                              title={t('marketing.common.comments', 'Comments')}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              title={t('marketing.common.edit', 'Edit')}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {canApprovePlan && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm(t('marketing.plans.deleteConfirm', 'Delete this marketing plan?'))) {
                                await marketingService.plans.remove(p._id);
                                fetchPlans();
                              }
                            }}
                            title="Delete"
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
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-[#0e1626] z-10">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingPlan
                  ? t('marketing.plans.editTitle', { number: editingPlan.planNumber })
                  : t('marketing.plans.createTitle', 'Create Marketing Plan')}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.plans.planIdLabel', 'Plan ID (Optional)')}
                  </label>
                  <input
                    type="text"
                    placeholder={t('marketing.plans.planIdLabel', 'Plan ID (Optional)')}
                    value={form.planID}
                    onChange={(e) => setForm({ ...form, planID: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.plans.planTypeLabel', 'Plan Type')}
                  </label>
                  <select
                    value={form.planType}
                    onChange={(e) => setForm({ ...form, planType: e.target.value })}
                    className="brand-input"
                  >
                    <option value="digital">{t('marketing.common.digital', 'Digital')}</option>
                    <option value="physical">{t('marketing.common.physical', 'Physical')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.plans.periodTypeLabel', 'Period Type')}
                  </label>
                  <select
                    value={form.periodType}
                    onChange={(e) => setForm({ ...form, periodType: e.target.value })}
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
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.status', 'Status')}
                  </label>
                  {canApprovePlan ? (
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="brand-input"
                    >
                      {['draft', 'pending', 'started', 'in_progress', 'completed', 'cancelled'].map(
                        (s) => (
                          <option key={s} value={s}>
                            {translateMarketingEnum(s, i18n.language)}
                          </option>
                        )
                      )}
                    </select>
                  ) : (
                    <div className="brand-input bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 cursor-not-allowed">
                      {translateMarketingEnum(editingPlan ? form.status : 'draft', i18n.language)}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.priority', 'Priority')}
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="brand-input"
                  >
                    {['urgent', 'critical', 'high', 'medium', 'low'].map((pr) => (
                      <option key={pr} value={pr}>
                        {translateMarketingEnum(pr, i18n.language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.plans.createdDate', 'Date Created')}
                  </label>
                  <input
                    type="date"
                    value={form.createdDate}
                    onChange={(e) => setForm({ ...form, createdDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.plans.startDate', 'Start Date')}
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.plans.endDate', 'End Date')}
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.plans.budgetEtb', 'Budget (ETB)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>

              {/* Goals -> Main Tasks -> Subtasks */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#152238] space-y-3 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800 dark:text-slate-200">
                    {t('marketing.plans.goalsSection', 'Goals, Main Tasks & Subtasks')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({ ...p, goal: [...p.goal, emptyGoal(p.goal.length + 1)] }))
                    }
                    className="text-[#00ced1] font-bold hover:underline cursor-pointer"
                  >
                    {t('marketing.plans.addGoal', '+ Add Goal')}
                  </button>
                </div>

                {form.goal.map((g, gi) => {
                  const goalOpen = openAccordions[`g-${gi}`] ?? gi === 0;
                  return (
                  <div
                    key={gi}
                    className="rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <div
                      onClick={() => toggleAccordion(`g-${gi}`)}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50/80 dark:bg-[#152238]/70 cursor-pointer select-none hover:bg-slate-100/80 dark:hover:bg-[#152238]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {goalOpen ? (
                          <ChevronDown className="w-4 h-4 text-[#00ced1] shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="font-bold text-[#00ced1] shrink-0">
                          {t('marketing.plans.goalLabel', { num: gi + 1 })}
                        </span>
                        {g.title && (
                          <span className="text-slate-700 dark:text-slate-200 font-semibold truncate">
                            — {g.title}
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300 shrink-0">
                          {(g.mainTasks || []).length} {t('marketing.plans.mainTasks', 'Tasks')}
                        </span>
                      </div>
                      {form.goal.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setForm((p) => ({
                              ...p,
                              goal: p.goal.filter((_, idx) => idx !== gi)
                            }));
                          }}
                          className="text-rose-500 text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          {t('marketing.plans.removeGoal', 'Remove Goal')}
                        </button>
                      )}
                    </div>

                    {goalOpen && (
                    <div className="p-3 space-y-2.5">
                    <div className="space-y-2">
                      <input
                        type="text"
                        placeholder={t('marketing.plans.goalTitle', 'Goal Title')}
                        value={g.title}
                        onChange={(e) => updateGoal(gi, { title: e.target.value })}
                        className="brand-input"
                      />
                      <textarea
                        rows={2}
                        placeholder={t('marketing.plans.goalDesc', 'Goal Description')}
                        value={g.description}
                        onChange={(e) => updateGoal(gi, { description: e.target.value })}
                        className="brand-input"
                      />
                    </div>

                    <div className="pl-3 border-l-2 border-[#00ced1]/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500">
                          {t('marketing.plans.mainTasks', 'Main Tasks')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = g.mainTasks.length;
                            updateGoal(gi, {
                              mainTasks: [...g.mainTasks, emptyTask(nextIdx + 1)]
                            });
                            setOpenAccordions((prev) => ({ ...prev, [`t-${gi}-${nextIdx}`]: true }));
                          }}
                          className="text-[11px] text-[#00ced1] font-bold cursor-pointer"
                        >
                          {t('marketing.plans.addTask', '+ Add Task')}
                        </button>
                      </div>

                      {g.mainTasks.map((tItem, ti) => {
                        const taskOpen = openAccordions[`t-${gi}-${ti}`] ?? ti === 0;
                        const subsOpen = openAccordions[`s-${gi}-${ti}`] ?? true;
                        return (
                        <div
                          key={ti}
                          className="rounded-lg bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800 overflow-hidden"
                        >
                          <div
                            onClick={() => toggleAccordion(`t-${gi}-${ti}`)}
                            className="flex items-center justify-between gap-2 px-2.5 py-2 cursor-pointer select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {taskOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 text-[#00ced1] shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                                {t('marketing.plans.mainTasks', 'Task')} #{ti + 1}
                              </span>
                              {tItem.title && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  — {tItem.title}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-[#0e1626] text-slate-500 shrink-0">
                              {(tItem.subtasks || []).length} {t('marketing.plans.subtasks', 'Subtasks')}
                            </span>
                          </div>

                          {taskOpen && (
                          <div className="p-2.5 pt-1 space-y-2">
                          <div className="space-y-2">
                            <input
                              type="text"
                              placeholder={`${t('marketing.plans.mainTasks', 'Task')} #${ti + 1}`}
                              value={tItem.title}
                              onChange={(e) => updateTask(gi, ti, { title: e.target.value })}
                              className="brand-input"
                            />
                            <textarea
                              rows={2}
                              placeholder={t('marketing.plans.goalDesc', 'Description')}
                              value={tItem.description}
                              onChange={(e) => updateTask(gi, ti, { description: e.target.value })}
                              className="brand-input"
                            />
                          </div>

                          <div className="pl-3 border-l border-slate-300 dark:border-slate-700 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => toggleAccordion(`s-${gi}-${ti}`)}
                                className="flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                              >
                                {subsOpen ? (
                                  <ChevronDown className="w-3 h-3 text-[#00ced1]" />
                                ) : (
                                  <ChevronRight className="w-3 h-3" />
                                )}
                                <span>
                                  {t('marketing.plans.subtasks', 'Subtasks')} ({(tItem.subtasks || []).length})
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  updateTask(gi, ti, {
                                    subtasks: [...(tItem.subtasks || []), emptySubtask()]
                                  });
                                  setOpenAccordions((prev) => ({ ...prev, [`s-${gi}-${ti}`]: true }));
                                }}
                                className="text-[10px] text-[#00ced1] font-bold cursor-pointer"
                              >
                                {t('marketing.plans.addSubtask', '+ Add Subtask')}
                              </button>
                            </div>
                            {subsOpen && (tItem.subtasks || []).map((s, si) => (
                              <div key={si} className="space-y-1.5 p-2 rounded-lg bg-white/70 dark:bg-[#0e1626]/70 border border-slate-200/60 dark:border-slate-800">
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
                                  <input
                                    type="text"
                                    placeholder={t('marketing.plans.subtaskTitle', 'Subtask Title')}
                                    value={s.title}
                                    onChange={(e) =>
                                      updateSubtask(gi, ti, si, { title: e.target.value })
                                    }
                                    className="brand-input"
                                  />
                                  {canApprovePlan ? (
                                    <select
                                      value={s.status}
                                      onChange={(e) =>
                                        updateSubtask(gi, ti, si, { status: e.target.value })
                                      }
                                      className="brand-input"
                                    >
                                      {['pending', 'started', 'in_progress', 'completed'].map((st) => (
                                        <option key={st} value={st}>
                                          {translateMarketingEnum(st, i18n.language)}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <div className="brand-input bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 cursor-not-allowed">
                                      {translateMarketingEnum('pending', i18n.language)}
                                    </div>
                                  )}
                                  <input
                                    type="date"
                                    value={s.startDate}
                                    onChange={(e) =>
                                      updateSubtask(gi, ti, si, { startDate: e.target.value })
                                    }
                                    className="brand-input"
                                  />
                                  <input
                                    type="date"
                                    value={s.endDate}
                                    onChange={(e) =>
                                      updateSubtask(gi, ti, si, { endDate: e.target.value })
                                    }
                                    className="brand-input"
                                  />
                                </div>
                                <textarea
                                  rows={2}
                                  placeholder={t('marketing.plans.goalDesc', 'Description')}
                                  value={s.description || ''}
                                  onChange={(e) =>
                                    updateSubtask(gi, ti, si, { description: e.target.value })
                                  }
                                  className="brand-input"
                                />
                              </div>
                            ))}
                          </div>
                          </div>
                          )}
                        </div>
                        );
                      })}
                    </div>
                    </div>
                    )}
                  </div>
                  );
                })}
              </div>

              {/* KPIs */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#152238] space-y-3 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800 dark:text-slate-200">
                    {t('marketing.plans.kpiSection', 'Plan KPIs (Key Performance Indicators)')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, kpi: [...p.kpi, emptyKpi()] }))}
                    className="text-[#00ced1] font-bold hover:underline cursor-pointer"
                  >
                    {t('marketing.plans.addKpi', '+ Add KPI')}
                  </button>
                </div>
                {form.kpi.map((k, ki) => (
                  <div
                    key={ki}
                    className="p-3 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#00ced1]">KPI #{ki + 1}</span>
                      {form.kpi.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              kpi: p.kpi.filter((_, idx) => idx !== ki)
                            }))
                          }
                          className="text-[11px] font-bold text-rose-500 cursor-pointer"
                        >
                          {t('marketing.common.remove', 'Remove')}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          {t('marketing.plans.kpiName', 'KPI Name *')}
                        </label>
                        <input
                          type="text"
                          placeholder={t('marketing.plans.kpiNamePlaceholder', 'e.g. Monthly Qualified Leads')}
                          value={k.name}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              kpi: p.kpi.map((item, idx) =>
                                idx === ki ? { ...item, name: e.target.value } : item
                              )
                            }))
                          }
                          className="brand-input border-[#00ced1]/50"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          {t('marketing.plans.measurementUnit', 'Measurement Unit')}
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. leads, %, ETB"
                          value={k.measurementUnit}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              kpi: p.kpi.map((item, idx) =>
                                idx === ki ? { ...item, measurementUnit: e.target.value } : item
                              )
                            }))
                          }
                          className="brand-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          {t('marketing.plans.rating', 'Rating (0–5)')}
                        </label>
                        {canApprovePlan ? (
                          <input
                            type="number"
                            min="0"
                            max="5"
                            step="0.5"
                            value={k.performanceRating}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                kpi: p.kpi.map((item, idx) =>
                                  idx === ki ? { ...item, performanceRating: e.target.value } : item
                                )
                              }))
                            }
                            className="brand-input"
                          />
                        ) : (
                          <div className="brand-input bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 cursor-not-allowed">
                            {k.performanceRating ? `${k.performanceRating} / 5` : 'COO'}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          {t('marketing.plans.targetNumber', 'Target Number')}
                        </label>
                        <input
                          type="number"
                          value={k.targetNumber}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              kpi: p.kpi.map((item, idx) =>
                                idx === ki ? { ...item, targetNumber: e.target.value } : item
                              )
                            }))
                          }
                          className="brand-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          {t('marketing.plans.planAchieved', 'Plan Achieved (%)')}
                        </label>
                        <input
                          type="number"
                          value={k.planAchieved}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              kpi: p.kpi.map((item, idx) =>
                                idx === ki ? { ...item, planAchieved: e.target.value } : item
                              )
                            }))
                          }
                          className="brand-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                          {t('marketing.plans.revenueGenerated', 'Revenue Generated (ETB)')}
                        </label>
                        <input
                          type="number"
                          value={k.revenueGenerated}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              kpi: p.kpi.map((item, idx) =>
                                idx === ki ? { ...item, revenueGenerated: e.target.value } : item
                              )
                            }))
                          }
                          className="brand-input"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.remark', 'Remark')}
                  </label>
                  <textarea
                    rows={2}
                    value={form.remark}
                    onChange={(e) => setForm({ ...form, remark: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.evidenceNote', 'Evidence Note (Saved to Evidence Table)')}
                  </label>
                  <textarea
                    rows={2}
                    placeholder={t('marketing.common.evidenceNote', 'Optional note stored in Evidence...')}
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    className="brand-input"
                  />
                </div>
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
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                >
                  {saving
                    ? t('marketing.common.saving', 'Saving...')
                    : t('marketing.plans.savePlan', 'Save Plan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`${t('marketing.common.viewDetails', 'Plan Details')} • ${detailTarget?.planNumber || ''}`}
      >
        {detailTarget && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">{t('marketing.plans.typePeriodCol', 'Channel / Period')}</span>
                <span className="font-bold capitalize">
                  {translateMarketingEnum(detailTarget.planType, i18n.language)} • {translateMarketingEnum(detailTarget.periodType, i18n.language)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.plans.budgetCol', 'Budget')}</span>
                <span className="font-bold">{formatBirr(detailTarget.budget)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.common.approval', 'Approval')}</span>
                <StatusBadge value={detailTarget.approvalStatus} />
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.common.status', 'Status')}</span>
                <StatusBadge value={detailTarget.status} />
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.plans.createdDate', 'Date Created')}</span>
                <span className="font-bold">{formatDate(detailTarget.createdDate || detailTarget.createdAt)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.common.dates', 'Dates')}</span>
                <span className="font-bold">
                  {formatDate(detailTarget.startDate)} – {formatDate(detailTarget.endDate)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.common.priority', 'Priority')}</span>
                <StatusBadge value={detailTarget.priority} />
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.common.createdBy', 'Created By')}</span>
                <span className="font-bold">{formatEmpName(detailTarget.createdBy)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{t('marketing.common.reviewedBy', 'Approved By')}</span>
                <span className="font-bold">{formatEmpName(detailTarget.planApproval?.approvedBy)}</span>
              </div>
            </div>

            {detailTarget.remark && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800">
                <span className="text-slate-400 block font-bold mb-0.5">
                  {t('marketing.common.remark', 'Remark')}
                </span>
                <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{detailTarget.remark}</p>
              </div>
            )}

            <div>
              <h4 className="font-extrabold text-slate-800 dark:text-slate-200 mb-2">
                {t('marketing.plans.goalsSection', 'Goals & Tasks')}
              </h4>
              {(detailTarget.goal || []).map((g, gi) => (
                <div key={gi} className="mb-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div>
                    <div className="font-bold text-[#00ced1]">
                      {t('marketing.plans.goalLabel', { num: g.goalNumber || gi + 1 })}: {g.title}
                    </div>
                    {g.description && (
                      <p className="text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                        {g.description}
                      </p>
                    )}
                  </div>
                  {(g.mainTasks || []).map((tItem, ti) => (
                    <div key={ti} className="mt-2 pl-3 border-l-2 border-[#00ced1] space-y-1.5">
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          {t('marketing.plans.mainTasks', 'Task')} #{tItem.taskNumber || ti + 1}: {tItem.title}
                        </div>
                        {tItem.description && (
                          <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5 whitespace-pre-wrap">
                            {tItem.description}
                          </p>
                        )}
                      </div>
                      {(tItem.subtasks || []).map((s, si) => (
                        <div
                          key={si}
                          className="mt-1 p-2 rounded-lg bg-slate-50 dark:bg-[#152238] text-[11px] space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <StatusBadge value={s.status} />
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {s.title}
                              </span>
                            </div>
                            {(s.startDate || s.endDate) && (
                              <span className="text-[10px] text-slate-400">
                                {formatDate(s.startDate)} – {formatDate(s.endDate)}
                              </span>
                            )}
                          </div>
                          {s.description && (
                            <p className="text-slate-600 dark:text-slate-300 pl-1 whitespace-pre-wrap">
                              {s.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {(() => {
              const summary =
                detailTarget._achievementSummary || computeClientPlanAchievement(detailTarget);
              return (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-800 dark:text-slate-200">
                      {t('marketing.kpi.planSummaryTitle', 'Plan Achievement Rollup')}
                    </span>
                    <span className="font-extrabold text-[#00ced1]">
                      {t('marketing.kpi.overallAchieved', 'Final Achieved')}: {summary.overallAchievedPct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#00ced1] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, summary.overallAchievedPct))}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {t('marketing.kpi.kpiAchieved', 'KPI Achieved')}: <strong>{summary.kpiAchievedPct}%</strong>
                    </span>
                    <span>
                      {t('marketing.kpi.tasksCompleted', 'Subtasks Completed')}:{' '}
                      <strong>
                        {summary.completedSubtasks}/{summary.totalSubtasks} ({summary.taskCompletionPct}%)
                      </strong>
                    </span>
                    <span>
                      {t('marketing.kpi.revenueEtb', 'Revenue Generated (ETB)')}:{' '}
                      <strong>{formatBirr(summary.revenueTotal)}</strong>
                    </span>
                  </div>
                </div>
              );
            })()}

            {detailTarget.kpi?.length > 0 && (
              <div>
                <h4 className="font-extrabold text-slate-800 dark:text-slate-200 mb-2">
                  {t('marketing.plans.kpiSection', 'KPIs')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detailTarget.kpi.map((k, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{k.name}</span>
                        <span className="text-[11px] font-extrabold text-[#00ced1]">
                          {k.planAchieved ??
                            (k.targetNumber > 0
                              ? Number(((Number(k.actualNumber || 0) / k.targetNumber) * 100).toFixed(2))
                              : 0)}
                          %
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {t('marketing.kpi.plannedCol', 'Target')}: {k.targetNumber} {k.measurementUnit} •{' '}
                        {t('marketing.kpi.actualCol', 'Actual')}: {k.actualNumber} •{' '}
                        {t('marketing.kpi.ratingCol', 'Rating')}: {k.performanceRating || 0}/5 •{' '}
                        {formatBirr(k.revenueGenerated)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="font-extrabold text-slate-800 dark:text-slate-200 mb-2">
                {t('marketing.common.approvalHistory', 'Approval History')}
              </h4>
              <ApprovalHistoryList history={detailTarget.planApproval?.approvalHistory} />
            </div>
          </>
        )}
      </DetailModal>

      <ApprovalActionModal
        isOpen={Boolean(approvalTarget)}
        onClose={() => setApprovalTarget(null)}
        title={`Plan Approval: ${approvalTarget?.planNumber || ''}`}
        canDecide={canApprovePlan}
        kpis={approvalTarget?.kpi || []}
        onSubmit={async ({ action, comment, kpiRatings }) => {
          await marketingService.plans.approve(approvalTarget._id, { action, comment, kpiRatings });
          fetchPlans();
        }}
      />

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType="MarketingPlan"
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.planNumber}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Plan Discussion • ${commentTarget?.planNumber || ''}`}
        comments={commentTarget?.planApproval?.comments || []}
        onAddComment={async (message) => {
          const res = await marketingService.plans.addComment(commentTarget._id, { message });
          if (res.success) {
            setCommentTarget((prev) => ({
              ...prev,
              planApproval: { ...prev.planApproval, comments: res.comments }
            }));
          }
        }}
        onEditComment={async (commentId, message) => {
          await marketingService.plans.editComment(commentTarget._id, commentId, { message });
          const refreshed = await marketingService.plans.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}
