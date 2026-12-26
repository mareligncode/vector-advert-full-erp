import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Paperclip, MessageSquare, Trash2, Edit2, Eye, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import { StatusBadge, DetailModal, formatDate, formatEmpName } from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const todayDateStr = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  planID: '',
  planKpiId: '',
  planType: 'monthly',
  channelType: 'digital',
  isOutOfPlan: false,
  mainActivityNumber: '',
  mainTaskReference: '',
  taskDetail: '',
  note: '',
  priority: 'medium',
  assignedTo: [],
  createdDate: todayDateStr(),
  startDate: '',
  endDate: '',
  status: 'pending'
};

export default function MarketingActivityList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [plans, setPlans] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [detailTarget, setDetailTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const [actRes, planRes, staffRes] = await Promise.all([
        marketingService.activities.list({
          search: search || undefined,
          channelType: channelFilter || undefined
        }),
        marketingService.plans.list({ limit: 100 }),
        isLead ? marketingService.getStaff() : Promise.resolve({ success: true, data: [] })
      ]);
      if (actRes.success) setItems(actRes.data || []);
      if (planRes.success) setPlans(planRes.data || []);
      if (staffRes.success) setEmployees(staffRes.data || []);
    } finally {
      setLoading(false);
    }
  }, [search, channelFilter, isLead]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const toggleAssignee = (empId) => {
    setForm((p) => ({
      ...p,
      assignedTo: p.assignedTo.includes(empId)
        ? p.assignedTo.filter((id) => id !== empId)
        : [...p.assignedTo, empId]
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      planID: form.planID || undefined,
      planKpiId: form.planKpiId || null,
      mainActivityNumber: form.mainActivityNumber ? Number(form.mainActivityNumber) : undefined,
      createdDate: form.createdDate || undefined,
      startDate: form.startDate || undefined,
      endDate: form.endDate || undefined,
      ...(form.note.trim() ? { note: form.note.trim() } : {})
    };
    if (editing) {
      await marketingService.activities.update(editing._id, payload);
    } else {
      await marketingService.activities.create(payload);
    }
    setModalOpen(false);
    fetchItems();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {t('marketing.nav.activities', 'Marketing Activities')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isLead
              ? t('marketing.allTeamActivities', 'Track physical & digital tasks, linked plans, assignees, comments & Evidence')
              : t('marketing.yourAssignedOnly', 'Your assigned marketing tasks, status updates, comments & Evidence')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({ ...EMPTY_FORM, createdDate: todayDateStr() });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('marketing.activities.newBtn', 'New Activity')}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-3 bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.activities.searchPlaceholder', 'Search activity number, task ref, or detail...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
        >
          <option value="">{t('marketing.common.allChannels', 'All Channels')}</option>
          <option value="digital">{t('marketing.common.digital', 'Digital')}</option>
          <option value="physical">{t('marketing.common.physical', 'Physical')}</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="font-bold cursor-pointer">
            ×
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.activities.activityCol', 'Activity #')}</th>
                <th className="py-3 px-4">{t('marketing.activities.planChannelCol', 'Plan / Channel')}</th>
                <th className="py-3 px-4">{t('marketing.activities.taskDetailCol', 'Task Detail')}</th>
                <th className="py-3 px-4">{t('marketing.activities.assignedToCol', 'Assigned To')}</th>
                <th className="py-3 px-4">{t('marketing.common.priority', 'Priority')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4">{t('marketing.common.dates', 'Dates')}</th>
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
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item.activityNumber}
                      {item.isOutOfPlan && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                          Out of Plan
                        </span>
                      )}
                      <div className="text-[10px] font-normal text-slate-400">
                        {t('marketing.plans.createdDate', 'Created')}: {formatDate(item.createdDate || item.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700 dark:text-slate-300">
                      {item.channelType || '—'} • {item.planType || '—'}
                      <div className="text-[10px] text-slate-400">
                        {item.planID?.planNumber || 'Unlinked'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[220px] truncate">
                      {item.taskDetail || item.mainTaskReference || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {(item.assignedTo || []).length > 0
                        ? item.assignedTo.map(formatEmpName).join(', ')
                        : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.priority} />
                    </td>
                    <td className="py-3 px-4">
                      {isLead ? (
                        <select
                          value={item.status}
                          onChange={async (e) => {
                            try {
                              setError('');
                              await marketingService.activities.updateStatus(item._id, e.target.value);
                              fetchItems();
                            } catch (err) {
                              setError(err.response?.data?.message || 'Failed to update activity status');
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
                        >
                          {['pending', 'started', 'processing', 'in_progress', 'completed', 'cancelled'].map(
                            (s) => (
                              <option key={s} value={s}>
                                {s.replace(/_/g, ' ')}
                              </option>
                            )
                          )}
                        </select>
                      ) : (
                        <StatusBadge value={item.status} />
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {formatDate(item.startDate)} – {formatDate(item.endDate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.activities.get(item._id);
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
                            const res = await marketingService.activities.get(item._id);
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
                              planID: item.planID?._id || item.planID || '',
                              planKpiId: item.planKpiId || '',
                              planType: item.planType || 'monthly',
                              channelType: item.channelType || 'digital',
                              isOutOfPlan: Boolean(item.isOutOfPlan),
                              mainActivityNumber: item.mainActivityNumber ?? '',
                              mainTaskReference: item.mainTaskReference || '',
                              taskDetail: item.taskDetail || '',
                              note: '',
                              priority: item.priority || 'medium',
                              assignedTo: (item.assignedTo || []).map((a) => a._id || a),
                              createdDate: (item.createdDate || item.createdAt)
                                ? String(item.createdDate || item.createdAt).slice(0, 10)
                                : todayDateStr(),
                              startDate: item.startDate ? item.startDate.slice(0, 10) : '',
                              endDate: item.endDate ? item.endDate.slice(0, 10) : '',
                              status: item.status || 'pending'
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
                              if (window.confirm('Delete activity?')) {
                                await marketingService.activities.remove(item._id);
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
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.activityNumber}` : 'New Marketing Activity'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.activities.linkedPlan', 'Linked Plan (Optional)')}
                  </label>
                  <select
                    value={form.planID}
                    onChange={(e) => {
                      const nextPlanId = e.target.value;
                      const chosenPlan = plans.find((p) => String(p._id) === String(nextPlanId));
                      setForm((p) => ({
                        ...p,
                        planID: nextPlanId,
                        planKpiId: '',
                        planType: chosenPlan?.periodType || p.planType,
                        channelType: chosenPlan?.planType || p.channelType
                      }));
                    }}
                    className="brand-input"
                  >
                    <option value="">{t('marketing.common.none', 'None')}</option>
                    {plans.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.planNumber} ({p.planType})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.activities.channelType', 'Channel Type')}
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
                    {t('marketing.activities.periodType', 'Period Type')}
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
              </div>
              {(() => {
                const chosenPlan = plans.find((p) => String(p._id) === String(form.planID));
                if (!chosenPlan?.kpi?.length) return null;
                return (
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {t('marketing.kpi.selectPlanKpi', 'Linked Plan KPI (Optional)')}
                    </label>
                    <select
                      value={form.planKpiId}
                      onChange={(e) => {
                        const nextKpiId = e.target.value;
                        const kpiItem = chosenPlan.kpi.find((k) => String(k._id) === String(nextKpiId));
                        setForm((p) => ({
                          ...p,
                          planKpiId: nextKpiId,
                          mainTaskReference:
                            p.mainTaskReference || !kpiItem?.name ? p.mainTaskReference : kpiItem.name
                        }));
                      }}
                      className="brand-input"
                    >
                      <option value="">{t('marketing.kpi.selectPlanKpi', 'Select Plan KPI (Optional)')}</option>
                      {chosenPlan.kpi.map((k) => (
                        <option key={k._id} value={k._id}>
                          {k.name} ({k.targetNumber || 0} {k.measurementUnit || ''})
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.activities.mainActivityNum', 'Main Activity Number')}
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 1"
                    value={form.mainActivityNumber}
                    onChange={(e) => setForm({ ...form, mainActivityNumber: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.activities.mainTaskRef', 'Main Task Reference')}
                  </label>
                  <input
                    type="text"
                    placeholder="Enter main task reference"
                    value={form.mainTaskReference}
                    onChange={(e) => setForm({ ...form, mainTaskReference: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.activities.taskDetail', 'Task Detail *')}
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe the activity task details"
                  value={form.taskDetail}
                  onChange={(e) => setForm({ ...form, taskDetail: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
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
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
                {isLead && (
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {t('marketing.common.status', 'Status')}
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="brand-input"
                    >
                      {['pending', 'started', 'processing', 'in_progress', 'completed', 'cancelled'].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                )}
                <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-300 py-2">
                  <input
                    type="checkbox"
                    checked={form.isOutOfPlan}
                    onChange={(e) => setForm({ ...form, isOutOfPlan: e.target.checked })}
                  />
                  {t('marketing.activities.outOfPlan', 'Out of Plan')}
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    {t('marketing.common.startDate', 'Start Date')}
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
                    {t('marketing.common.endDate', 'End Date')}
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              {isLead && (
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.assignMarketingStaff', 'Assign Marketing Staff')}
                  </label>
                  <div className="max-h-32 overflow-y-auto p-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {employees.length === 0 ? (
                      <span className="text-[11px] text-slate-400 col-span-2">
                        {t('marketing.noMarketingStaff', 'No active Marketing Staff found. Register Marketing Staff in HR first.')}
                      </span>
                    ) : (
                      employees.map((emp) => (
                        <label
                          key={emp._id}
                          className="flex items-center justify-between gap-2 text-[11px] text-slate-800 dark:text-slate-200 cursor-pointer p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800/60"
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <input
                              type="checkbox"
                              checked={form.assignedTo.includes(emp._id)}
                              onChange={() => toggleAssignee(emp._id)}
                            />
                            <span className="truncate">{formatEmpName(emp)}</span>
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00ced1]/15 text-[#00ced1] font-bold shrink-0">
                            {emp.roles?.includes('marketinghead') ? 'Head' : 'Staff'}
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.common.evidenceNote', 'Evidence Note (Optional)')}
                </label>
                <input
                  type="text"
                  placeholder="Enter optional evidence note"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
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
                  {t('marketing.common.save', 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Activity • ${detailTarget?.activityNumber || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">Plan</span>
                <span className="font-bold">{detailTarget.planID?.planNumber || 'Out of Plan'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Channel / Period</span>
                <span className="font-bold capitalize">
                  {detailTarget.channelType} • {detailTarget.planType}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Main Activity #</span>
                <span className="font-bold">{detailTarget.mainActivityNumber ?? '—'}</span>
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
            </div>
            <div>
              <span className="text-slate-400 block">Task Detail</span>
              <p className="font-medium mt-0.5">{detailTarget.taskDetail}</p>
            </div>
            <div>
              <span className="text-slate-400 block">Assigned To</span>
              <p className="font-semibold">
                {(detailTarget.assignedTo || []).map(formatEmpName).join(', ') || '—'}
              </p>
            </div>
          </div>
        )}
      </DetailModal>

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType="MarketingActivity"
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.activityNumber}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Activity Comments • ${commentTarget?.activityNumber || ''}`}
        comments={commentTarget?.comments || []}
        onAddComment={async (message) => {
          const res = await marketingService.activities.addComment(commentTarget._id, { message });
          if (res.success) setCommentTarget((p) => ({ ...p, comments: res.comments }));
        }}
        onEditComment={async (cid, message) => {
          await marketingService.activities.editComment(commentTarget._id, cid, { message });
          const refreshed = await marketingService.activities.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}
