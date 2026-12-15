import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Trash2, Edit2, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import { StatusBadge, formatDate, formatEmpName } from './components/MarketingBadges';

const EMPTY_FORM = {
  planID: '',
  planType: 'monthly',
  customDate: '',
  recordedDate: '',
  mainTask: '',
  plannedValue: 0,
  actualValue: 0,
  activityStatus: 'good',
  analysisNotes: ''
};

export default function MarketingKPIList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const [kpiRes, planRes] = await Promise.all([
        marketingService.kpiTrackers.list({ search: search || undefined }),
        marketingService.plans.list({ limit: 100 })
      ]);
      if (kpiRes.success) setItems(kpiRes.data || []);
      if (planRes.success) setPlans(planRes.data || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      planID: form.planID || undefined,
      customDate: form.customDate || undefined,
      recordedDate: form.recordedDate || undefined,
      plannedValue: Number(form.plannedValue || 0),
      actualValue: Number(form.actualValue || 0)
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
  };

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
          <span>{t('marketing.kpi.newBtn', 'Record KPI')}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.kpi.searchPlaceholder', 'Search tracker number, main task, or notes...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.kpi.trackerCol', 'Tracker #')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.planPeriodCol', 'Plan / Period')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.mainTaskCol', 'Main Task')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.plannedCol', 'Planned')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.actualCol', 'Actual')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.varianceCol', 'Variance')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.ratingCol', 'Rating')}</th>
                <th className="py-3 px-4">{t('marketing.kpi.recordedByCol', 'Recorded By')}</th>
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
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item.trackerNumber}
                      <div className="text-[10px] text-slate-400">{formatDate(item.recordedDate)}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">
                      {item.planType || '—'}
                      <div className="text-[10px] text-slate-400">
                        {item.planID?.planNumber || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {item.mainTask || '—'}
                      {item.analysisNotes && (
                        <div className="text-[10px] text-slate-400 truncate max-w-[200px]">
                          {item.analysisNotes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">{item.plannedValue ?? 0}</td>
                    <td className="py-3 px-4 font-bold">{item.actualValue ?? 0}</td>
                    <td
                      className={`py-3 px-4 font-bold ${
                        (item.varianceValue ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {(item.varianceValue ?? 0) >= 0 ? `+${item.varianceValue}` : item.varianceValue}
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
                          onClick={() => {
                            setEditing(item);
                            setForm({
                              planID: item.planID?._id || item.planID || '',
                              planType: item.planType || 'monthly',
                              customDate: item.customDate ? item.customDate.slice(0, 10) : '',
                              recordedDate: item.recordedDate ? item.recordedDate.slice(0, 10) : '',
                              mainTask: item.mainTask || '',
                              plannedValue: item.plannedValue ?? 0,
                              actualValue: item.actualValue ?? 0,
                              activityStatus: item.activityStatus || 'good',
                              analysisNotes: item.analysisNotes || ''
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
                              if (window.confirm('Delete KPI record?')) {
                                await marketingService.kpiTrackers.remove(item._id);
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
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.trackerNumber}` : 'Record KPI'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <select
                value={form.planID}
                onChange={(e) => setForm({ ...form, planID: e.target.value })}
                className="brand-input"
              >
                <option value="">Linked Plan (Optional)</option>
                {plans.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.planNumber} ({p.planType})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Main Task"
                value={form.mainTask}
                onChange={(e) => setForm({ ...form, mainTask: e.target.value })}
                className="brand-input"
              />
              <div className="grid grid-cols-2 gap-3">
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
                <select
                  value={form.activityStatus}
                  onChange={(e) => setForm({ ...form, activityStatus: e.target.value })}
                  className="brand-input"
                >
                  <option value="poor">Poor</option>
                  <option value="fair">Fair</option>
                  <option value="good">Good</option>
                  <option value="very_good">Very Good</option>
                  <option value="excellent">Excellent</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  title="Recorded Date"
                  value={form.recordedDate}
                  onChange={(e) => setForm({ ...form, recordedDate: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="date"
                  title="Custom Date"
                  value={form.customDate}
                  onChange={(e) => setForm({ ...form, customDate: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  placeholder="Planned Value"
                  value={form.plannedValue}
                  onChange={(e) => setForm({ ...form, plannedValue: e.target.value })}
                  className="brand-input"
                />
                <input
                  type="number"
                  placeholder="Actual Value"
                  value={form.actualValue}
                  onChange={(e) => setForm({ ...form, actualValue: e.target.value })}
                  className="brand-input"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Analysis Notes"
                value={form.analysisNotes}
                onChange={(e) => setForm({ ...form, analysisNotes: e.target.value })}
                className="brand-input"
              />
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
                  Save KPI
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
