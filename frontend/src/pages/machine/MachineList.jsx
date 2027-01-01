import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Printer,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  X,
  Gauge
} from 'lucide-react';
import machineService, { MACHINE_STATUSES, MACHINE_TYPES } from '../../services/machineService';
import EvidenceButton from '../../components/common/EvidenceButton';

const STATUS_BADGE = {
  operational: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  busy: 'bg-[#00ced1]/10 text-[#00ced1]',
  maintenance: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300',
  breakdown: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300',
  offline: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
};

export default function MachineList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [metricsModal, setMetricsModal] = useState(null);
  const [form, setForm] = useState({
    name: '',
    machineType: 'eco_solvent_roll_printer',
    serialNumber: '',
    model: '',
    manufacturer: '',
    location: '',
    bedWidthCm: '100',
    bedLengthCm: '100'
  });

  const fetchMachines = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await machineService.getMachines();
      const list = Array.isArray(res) ? res : res?.data || res?.machines || res?.items || [];
      setMachines(list);
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ማሽኖችን መጫን አልተቻለም' : 'Failed to load machines'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    fetchMachines();
  }, [fetchMachines]);

  const handleStatusChange = async (id, status) => {
    try {
      await machineService.updateMachineStatus(id, status);
      setMachines((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የማሽን ሁኔታን ማዘመን አልተቻለም' : 'Failed to update machine status'));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await machineService.createMachine({
        ...form,
        machineName: form.name,
        bedDimensions: {
          bedWidthCm: Number(form.bedWidthCm),
          bedLengthCm: Number(form.bedLengthCm)
        }
      });
      setShowCreate(false);
      setForm({
        name: '',
        machineType: 'eco_solvent_roll_printer',
        serialNumber: '',
        model: '',
        manufacturer: '',
        location: '',
        bedWidthCm: '100',
        bedLengthCm: '100'
      });
      fetchMachines();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ማሽን መመዝገብ አልተቻለም' : 'Failed to register machine'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewMetrics = async (machine) => {
    try {
      const res = await machineService.getMachineMetrics(machine.id);
      setMetricsModal({ machine, metrics: res?.data || res });
    } catch {
      setMetricsModal({ machine, metrics: null });
    }
  };

  const filtered = machines.filter((m) => {
    const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (m.name || m.machineName || '').toLowerCase().includes(q) ||
      (m.serialNumber || m.serial_number || '').toLowerCase().includes(q) ||
      (m.machineType || m.type || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Printer className="w-6 h-6 text-[#00ced1]" />
            {isAmharic ? 'የምርት ማሽኖች (Production Machines)' : 'Production Machines'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የምርት መሳሪያዎችን፣ የስራ ሁኔታን እና የማሽን ጤና መለኪያዎችን ያስተዳድሩ።'
              : 'Manage shop-floor equipment, operational status, and machine health metrics.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchMachines}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {isAmharic ? 'አድስ' : 'Refresh'}
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black shadow-lg shadow-[#00ced1]/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {isAmharic ? 'ማሽን ጨምር' : 'Add Machine'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAmharic ? 'በማሽን ስም፣ ሴሪያል ቁጥር ወይም አይነት ይፈልጉ...' : 'Search by machine name, serial #, or type...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          {MACHINE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Machine Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
          {isAmharic ? 'ማሽኖችን በመጫን ላይ...' : 'Loading machines...'}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-sm rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80">
          {isAmharic ? 'ምንም ማሽን አልተገኘም።' : 'No machines found.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between gap-4 hover:border-[#00ced1]/40 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {m.name || m.machineName || `Machine #${m.id}`}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize mt-0.5">
                      {(m.machineType || m.type || 'Equipment').replace(/_/g, ' ')}
                    </p>
                  </div>
                  <select
                    value={m.status || 'operational'}
                    onChange={(e) => handleStatusChange(m.id, e.target.value)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize border-0 cursor-pointer ${
                      STATUS_BADGE[m.status] || STATUS_BADGE.operational
                    }`}
                  >
                    {MACHINE_STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'ሴሪያል #:' : 'Serial #:'}
                    </span>{' '}
                    {m.serialNumber || m.serial_number || 'N/A'}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'ሞዴል:' : 'Model:'}
                    </span>{' '}
                    {m.model || 'N/A'}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'ቦታ:' : 'Location:'}
                    </span>{' '}
                    {m.location || (isAmharic ? 'የስራ ቦታ' : 'Shop Floor')}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-1.5">
                <EvidenceButton entityType="ProductionMachine" entityId={m._id || m.id} entityTitle={`Machine — ${m.name || m.machineCode || m._id}`} />
                <button
                  onClick={() => handleViewMetrics(m)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20 transition-colors"
                >
                  <Gauge className="w-3.5 h-3.5" />
                  {isAmharic ? 'የጤና መለኪያዎች' : 'Health Metrics'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Machine Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'ማሽን መዝግብ' : 'Register Machine'}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የማሽን ስም *' : 'Machine Name *'}
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የማሽን አይነት *' : 'Machine Type *'}
                </label>
                <select
                  value={form.machineType}
                  onChange={(e) => setForm({ ...form, machineType: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  {MACHINE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace(/_/g, ' ').toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ሴሪያል ቁጥር' : 'Serial Number'}
                  </label>
                  <input
                    value={form.serialNumber}
                    onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ሞዴል' : 'Model'}
                  </label>
                  <input
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'ቦታ' : 'Location'}
                </label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder={isAmharic ? 'ለምሳሌ: Bay A - Large Format' : 'e.g. Bay A - Large Format'}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'መዝግብ' : 'Register')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Metrics Modal */}
      {metricsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {metricsModal.machine.name || `Machine #${metricsModal.machine.id}`}{' '}
                {isAmharic ? 'መለኪያዎች' : 'Metrics'}
              </h3>
              <button onClick={() => setMetricsModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 text-sm space-y-3">
              {metricsModal.metrics ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
                    <p className="text-xs text-slate-500">{isAmharic ? 'ጠቅላላ ጥገናዎች' : 'Total Maintenance'}</p>
                    <p className="text-lg font-bold text-slate-900 dark:text-white">
                      {metricsModal.metrics.totalMaintenanceLogs ?? metricsModal.metrics.maintenanceCount ?? 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
                    <p className="text-xs text-slate-500">{isAmharic ? 'ጠቅላላ እድሳቶች' : 'Total Repairs'}</p>
                    <p className="text-lg font-bold text-slate-900 dark:text-white">
                      {metricsModal.metrics.totalRepairs ?? metricsModal.metrics.repairCount ?? 0}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">
                  {isAmharic ? 'ለዚህ ማሽን ምንም መለኪያ አልተመዘገበም።' : 'No metrics recorded yet for this machine.'}
                </p>
              )}
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setMetricsModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                {isAmharic ? 'ዝጋ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
