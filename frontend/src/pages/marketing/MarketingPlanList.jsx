import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  Paperclip,
  MessageSquare,
  ShieldCheck,
  Trash2,
  Edit2,
  Eye,
  X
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
  formatEmpName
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

const EMPTY_FORM = {
  planID: '',
  planType: 'digital',
  periodType: 'monthly',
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
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (plan) => {
    setEditingPlan(plan);
    setForm({
      planID: plan.planID || '',
      planType: plan.planType || 'digital',
      periodType: plan.periodType || 'monthly',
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
    if (res.success) setDetailTarget(res.data);
  };

  const openComments = async (plan) => {
    const res = await marketingService.plans.get(plan._id);
    if (res.success) setCommentTarget(res.data);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">Marketing Plans</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Physical & digital plans with goals, tasks, subtasks, KPIs, COO approval & Evidence
          </p>
        </div>
        {isLead && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Marketing Plan</span>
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
            placeholder="Search plan number, planID, or remark..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={planTypeFilter}
          onChange={(e) => setPlanTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
        >
          <option value="">All Channels</option>
          <option value="digital">Digital</option>
          <option value="physical">Physical</option>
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
                <th className="py-3 px-4">Plan #</th>
                <th className="py-3 px-4">Type / Period</th>
                <th className="py-3 px-4">Goals & KPIs</th>
                <th className="py-3 px-4">Budget</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Approval</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Loading plans...
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No marketing plans found.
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
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                      {p.planType} • {p.periodType}
                      <div className="text-[10px] text-slate-400">
                        {formatDate(p.startDate)} – {formatDate(p.endDate)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[200px]">
                      <div className="truncate font-semibold">{p.goal?.[0]?.title || '—'}</div>
                      <div className="text-[10px] text-slate-400">
                        {p.goal?.length || 0} goals • {p.kpi?.length || 0} KPIs
                      </div>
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
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setApprovalTarget(p)}
                          title="Approval Workflow"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(p)}
                          title="Evidence (Attachments & Notes)"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openComments(p)}
                          title="Comments"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        {isLead && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              title="Edit"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (window.confirm('Delete this marketing plan?')) {
                                  await marketingService.plans.remove(p._id);
                                  fetchPlans();
                                }
                              }}
                              title="Delete"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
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
                {editingPlan ? `Edit ${editingPlan.planNumber}` : 'Create Marketing Plan'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Plan ID (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={form.planID}
                    onChange={(e) => setForm({ ...form, planID: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Plan Type
                  </label>
                  <select
                    value={form.planType}
                    onChange={(e) => setForm({ ...form, planType: e.target.value })}
                    className="brand-input"
                  >
                    <option value="digital">Digital</option>
                    <option value="physical">Physical</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Period Type
                  </label>
                  <select
                    value={form.periodType}
                    onChange={(e) => setForm({ ...form, periodType: e.target.value })}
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
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="brand-input"
                  >
                    {['draft', 'pending', 'started', 'in_progress', 'completed', 'cancelled'].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="brand-input"
                  >
                    {['urgent', 'critical', 'high', 'medium', 'low'].map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Start Date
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
                    End Date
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
                    Budget (ETB)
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
                    Goals, Main Tasks & Subtasks
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({ ...p, goal: [...p.goal, emptyGoal(p.goal.length + 1)] }))
                    }
                    className="text-[#00ced1] font-bold hover:underline cursor-pointer"
                  >
                    + Add Goal
                  </button>
                </div>

                {form.goal.map((g, gi) => (
                  <div
                    key={gi}
                    className="p-3 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#00ced1]">Goal #{gi + 1}</span>
                      {form.goal.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              goal: p.goal.filter((_, idx) => idx !== gi)
                            }))
                          }
                          className="text-rose-500 text-[11px] font-bold cursor-pointer"
                        >
                          Remove Goal
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Goal Title"
                        value={g.title}
                        onChange={(e) => updateGoal(gi, { title: e.target.value })}
                        className="brand-input"
                      />
                      <input
                        type="text"
                        placeholder="Goal Description"
                        value={g.description}
                        onChange={(e) => updateGoal(gi, { description: e.target.value })}
                        className="brand-input"
                      />
                    </div>

                    <div className="pl-3 border-l-2 border-[#00ced1]/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500">Main Tasks</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateGoal(gi, {
                              mainTasks: [...g.mainTasks, emptyTask(g.mainTasks.length + 1)]
                            })
                          }
                          className="text-[11px] text-[#00ced1] font-bold cursor-pointer"
                        >
                          + Add Task
                        </button>
                      </div>

                      {g.mainTasks.map((t, ti) => (
                        <div
                          key={ti}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#152238] space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              placeholder={`Task #${ti + 1} Title`}
                              value={t.title}
                              onChange={(e) => updateTask(gi, ti, { title: e.target.value })}
                              className="brand-input"
                            />
                            <input
                              type="text"
                              placeholder="Task Description"
                              value={t.description}
                              onChange={(e) => updateTask(gi, ti, { description: e.target.value })}
                              className="brand-input"
                            />
                          </div>

                          <div className="pl-3 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-slate-400">Subtasks</span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateTask(gi, ti, {
                                    subtasks: [...(t.subtasks || []), emptySubtask()]
                                  })
                                }
                                className="text-[10px] text-[#00ced1] font-bold cursor-pointer"
                              >
                                + Add Subtask
                              </button>
                            </div>
                            {(t.subtasks || []).map((s, si) => (
                              <div key={si} className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
                                <input
                                  type="text"
                                  placeholder="Subtask Title"
                                  value={s.title}
                                  onChange={(e) =>
                                    updateSubtask(gi, ti, si, { title: e.target.value })
                                  }
                                  className="brand-input"
                                />
                                <select
                                  value={s.status}
                                  onChange={(e) =>
                                    updateSubtask(gi, ti, si, { status: e.target.value })
                                  }
                                  className="brand-input"
                                >
                                  {['pending', 'started', 'in_progress', 'completed'].map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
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
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* KPIs */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#152238] space-y-2 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800 dark:text-slate-200">
                    Plan KPIs
                  </span>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, kpi: [...p.kpi, emptyKpi()] }))}
                    className="text-[#00ced1] font-bold hover:underline cursor-pointer"
                  >
                    + Add KPI
                  </button>
                </div>
                {form.kpi.map((k, ki) => (
                  <div key={ki} className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                    <input
                      type="text"
                      placeholder="KPI Name"
                      value={k.name}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kpi: p.kpi.map((item, idx) =>
                            idx === ki ? { ...item, name: e.target.value } : item
                          )
                        }))
                      }
                      className="brand-input sm:col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Unit"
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
                    <input
                      type="number"
                      placeholder="Target"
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
                    <input
                      type="number"
                      placeholder="Actual"
                      value={k.actualNumber}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          kpi: p.kpi.map((item, idx) =>
                            idx === ki ? { ...item, actualNumber: e.target.value } : item
                          )
                        }))
                      }
                      className="brand-input"
                    />
                    <input
                      type="number"
                      min="0"
                      max="5"
                      step="0.5"
                      placeholder="Rating (0-5)"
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
                    <input
                      type="number"
                      placeholder="Revenue"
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
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Remark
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
                    Evidence Note (Saved to Evidence Table)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Optional note stored in Evidence..."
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
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Plan'}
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
        title={`Plan Details • ${detailTarget?.planNumber || ''}`}
      >
        {detailTarget && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">Channel / Period</span>
                <span className="font-bold capitalize">
                  {detailTarget.planType} • {detailTarget.periodType}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Budget</span>
                <span className="font-bold">{formatBirr(detailTarget.budget)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Approval</span>
                <StatusBadge value={detailTarget.approvalStatus} />
              </div>
              <div>
                <span className="text-slate-400 block">Status</span>
                <StatusBadge value={detailTarget.status} />
              </div>
            </div>

            <div>
              <h4 className="font-extrabold text-slate-800 dark:text-slate-200 mb-2">
                Goals & Tasks
              </h4>
              {(detailTarget.goal || []).map((g, gi) => (
                <div key={gi} className="mb-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="font-bold">
                    Goal #{g.goalNumber || gi + 1}: {g.title}
                  </div>
                  {g.description && <p className="text-slate-500 mt-0.5">{g.description}</p>}
                  {(g.mainTasks || []).map((t, ti) => (
                    <div key={ti} className="mt-2 pl-3 border-l-2 border-[#00ced1]">
                      <div className="font-semibold">
                        Task #{t.taskNumber || ti + 1}: {t.title}
                      </div>
                      {(t.subtasks || []).map((s, si) => (
                        <div key={si} className="mt-1 pl-3 flex items-center gap-2 text-[11px]">
                          <StatusBadge value={s.status} />
                          <span>{s.title}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {detailTarget.kpi?.length > 0 && (
              <div>
                <h4 className="font-extrabold text-slate-800 dark:text-slate-200 mb-2">KPIs</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detailTarget.kpi.map((k, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238]">
                      <div className="font-bold">{k.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Target: {k.targetNumber} {k.measurementUnit} • Actual: {k.actualNumber} •
                        Rating: {k.performanceRating}/5 • Rev: {formatBirr(k.revenueGenerated)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="font-extrabold text-slate-800 dark:text-slate-200 mb-2">
                Approval History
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
        onSubmit={async ({ action, comment }) => {
          await marketingService.plans.approve(approvalTarget._id, { action, comment });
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
