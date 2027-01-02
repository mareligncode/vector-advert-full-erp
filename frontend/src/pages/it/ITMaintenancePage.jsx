import { useCallback, useEffect, useState } from 'react';
import { Wrench, Plus, Play, CheckCircle2, Calendar } from 'lucide-react';
import itService from '../../services/itService';
import NativeDialog from '../communication/components/NativeDialog';
import {
  IT_MAINTENANCE_TYPES,
  IT_MAINTENANCE_STATUSES,
  IT_MAINTENANCE_STATUS_STYLES,
  formatITLabel
} from './itConstants';

const createInitialForm = () => ({
  assetId: '',
  maintenanceType: 'regular_checkup',
  summary: '',
  workPerformed: '',
  partsReplaced: '',
  cost: '',
  vendorName: '',
  scheduledDate: new Date().toISOString().slice(0, 10),
  nextCheckupDate: '',
  status: 'scheduled'
});

export default function ITMaintenancePage() {
  const [logs, setLogs] = useState([]);
  const [assets, setAssets] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(createInitialForm);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const buildParams = useCallback(() => {
    const params = { limit: 60 };
    if (typeFilter !== 'all') params.maintenanceType = typeFilter;
    if (statusFilter !== 'all') params.status = statusFilter;
    return params;
  }, [typeFilter, statusFilter]);

  const reloadLogs = useCallback(async () => {
    try {
      const res = await itService.getMaintenanceLogs(buildParams());
      if (res?.success) setLogs(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    itService
      .getMaintenanceLogs(buildParams())
      .then((res) => {
        if (active && res?.success) setLogs(res.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    itService
      .getAssets({ limit: 100 })
      .then((res) => {
        if (active && res?.success) {
          setAssets((res.data || []).filter((a) => a.status !== 'disposed'));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      const payload = {
        assetId: form.assetId,
        maintenanceType: form.maintenanceType,
        summary: form.summary.trim(),
        workPerformed: form.workPerformed.trim(),
        partsReplaced: form.partsReplaced.trim(),
        cost: form.cost === '' ? 0 : Number(form.cost),
        vendorName: form.vendorName.trim(),
        scheduledDate: form.scheduledDate || new Date().toISOString(),
        nextCheckupDate: form.nextCheckupDate || null,
        status: form.status
      };
      const res = await itService.createMaintenanceLog(payload);
      if (res?.success) {
        setModalOpen(false);
        setForm(createInitialForm());
        await reloadLogs();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to log maintenance');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (logId, status) => {
    await itService.updateMaintenanceLog(logId, { status });
    await reloadLogs();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Wrench className="w-5 h-5 text-[#00ced1]" />
            <span>IT Maintenance &amp; Regular Checkups</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Schedule regular inspections, repairs, network wiring, and warranty servicing
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm(createInitialForm());
            setErrorMsg('');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black hover:brightness-95 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Log Maintenance</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter maintenance by type"
          className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
        >
          <option value="all">All Types</option>
          {IT_MAINTENANCE_TYPES.map((t) => (
            <option key={t} value={t}>
              {formatITLabel(t)}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter maintenance by status"
          className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
        >
          <option value="all">All Statuses</option>
          {IT_MAINTENANCE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {formatITLabel(s)}
            </option>
          ))}
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="text-xs text-slate-500 py-10 text-center">Loading maintenance logs...</div>
      ) : logs.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No maintenance logs found.
        </div>
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => (
            <div
              key={log._id}
              className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black text-[#008182] dark:text-[#00ced1]">
                    {log.maintenanceNo}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                    {formatITLabel(log.maintenanceType)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      IT_MAINTENANCE_STATUS_STYLES[log.status] || ''
                    }`}
                  >
                    {formatITLabel(log.status)}
                  </span>
                  {log.assetId && (
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {log.assetId.assetTag} • {log.assetId.name}
                    </span>
                  )}
                </div>

                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  {log.summary}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  {log.scheduledDate && (
                    <span>Scheduled: {new Date(log.scheduledDate).toLocaleDateString()}</span>
                  )}
                  {log.nextCheckupDate && (
                    <span className="inline-flex items-center gap-1 text-[#008182] dark:text-[#00ced1] font-semibold">
                      <Calendar className="w-3 h-3" />
                      Next Checkup: {new Date(log.nextCheckupDate).toLocaleDateString()}
                    </span>
                  )}
                  {log.cost > 0 && <span>Cost: {log.cost}</span>}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {log.status === 'scheduled' && (
                  <button
                    type="button"
                    onClick={() => handleQuickStatus(log._id, 'in_progress')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start</span>
                  </button>
                )}
                {['scheduled', 'in_progress'].includes(log.status) && (
                  <button
                    type="button"
                    onClick={() => handleQuickStatus(log._id, 'completed')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Complete</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Maintenance Dialog */}
      <NativeDialog
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log IT Maintenance / Checkup"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">IT Asset *</label>
            <select
              required
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              <option value="">Select IT Asset...</option>
              {assets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.assetTag} — {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Maintenance Type *</label>
              <select
                value={form.maintenanceType}
                onChange={(e) => setForm({ ...form, maintenanceType: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                {IT_MAINTENANCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {formatITLabel(t)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                {IT_MAINTENANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatITLabel(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">Summary *</label>
            <input
              type="text"
              required
              autoFocus
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="e.g. Quarterly workstation cleaning and OS patch check"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Scheduled Date</label>
              <input
                type="date"
                value={form.scheduledDate}
                onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Next Checkup Date</label>
              <input
                type="date"
                value={form.nextCheckupDate}
                onChange={(e) => setForm({ ...form, nextCheckupDate: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Cost</label>
              <input
                type="number"
                min="0"
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Vendor (optional)</label>
              <input
                type="text"
                value={form.vendorName}
                onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">Work Performed / Parts Replaced</label>
            <textarea
              rows={2}
              value={form.workPerformed}
              onChange={(e) => setForm({ ...form, workPerformed: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Log'}
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
}
