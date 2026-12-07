import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  X
} from 'lucide-react';
import machineService, { PRODUCTION_REQUEST_STATUSES } from '../../services/machineService';

const STATUS_STYLE = {
  pending: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  approved: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300',
  in_production: 'bg-[#00ced1]/10 text-[#00ced1]',
  completed: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  rejected: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300'
};

export default function ProductionWorkStatus() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    quantity: 1,
    width: '',
    height: '',
    unit: 'cm',
    material: '',
    notes: ''
  });

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await machineService.getProductionRequests();
      const list = Array.isArray(res) ? res : res?.data || res?.requests || res?.items || [];
      setRequests(list);
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የምርት ስራ ሁኔታን መጫን አልተቻለም' : 'Failed to load production work status'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleStatusChange = async (id, status) => {
    try {
      await machineService.updateProductionRequestStatus(id, status);
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የምርት ሁኔታን ማዘመን አልተቻለም' : 'Failed to update production status'));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await machineService.createProductionRequest({
        ...form,
        quantity: Number(form.quantity) || 1,
        width: form.width ? Number(form.width) : undefined,
        height: form.height ? Number(form.height) : undefined
      });
      setShowCreate(false);
      setForm({ title: '', quantity: 1, width: '', height: '', unit: 'cm', material: '', notes: '' });
      fetchRequests();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የምርት ጥያቄ መፍጠር አልተቻለም' : 'Failed to create production request'));
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = requests.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (r.title || r.requestNumber || '').toLowerCase().includes(q) ||
      (r.material || '').toLowerCase().includes(q) ||
      String(r.id).includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-[#00ced1]" />
            {isAmharic ? 'የምርት ስራ ሁኔታ (Production Work Status)' : 'Production Work Status'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የምርት ጥያቄዎችን፣ ልኬቶችን፣ ቁሳቁሶችን እና ቀጥታ የስራ ሁኔታን ይከታተሉ።'
              : 'Monitor production requests, dimensions, materials, and live shop-floor work status.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchRequests}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {isAmharic ? 'አድስ' : 'Refresh'}
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black shadow-lg shadow-[#00ced1]/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {isAmharic ? 'አዲስ ጥያቄ' : 'New Request'}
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
            placeholder={isAmharic ? 'በርዕስ፣ ቁሳቁስ ወይም መለያ ይፈልጉ...' : 'Search by title, material, or ID...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          {PRODUCTION_REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">{isAmharic ? 'መለያ' : 'ID'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የስራ ርዕስ' : 'Work Title'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ልኬት' : 'Dimensions'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ብዛት' : 'Qty'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ቁሳቁስ' : 'Material'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የስራ ሁኔታ' : 'Work Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {isAmharic ? 'የምርት ጥያቄዎችን በመጫን ላይ...' : 'Loading production requests...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {isAmharic ? 'ምንም የምርት ጥያቄ አልተገኘም።' : 'No production requests found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#00ced1] font-mono">#{req.id}</td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200">
                      {req.title || req.requestNumber || (isAmharic ? 'የምርት ስራ' : 'Production Work')}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      {req.width && req.height ? `${req.width} × ${req.height} ${req.unit || 'cm'}` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{req.quantity || 1}</td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{req.material || '—'}</td>
                    <td className="py-3.5 px-4">
                      <select
                        value={req.status || 'pending'}
                        onChange={(e) => handleStatusChange(req.id, e.target.value)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize border-0 cursor-pointer focus:ring-2 focus:ring-[#00ced1]/40 ${
                          STATUS_STYLE[req.status] || STATUS_STYLE.pending
                        }`}
                      >
                        {PRODUCTION_REQUEST_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                            {s.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'አዲስ የምርት ጥያቄ' : 'New Production Request'}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የስራ ርዕስ *' : 'Work Title *'}
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ስፋት' : 'Width'}
                  </label>
                  <input
                    type="number"
                    value={form.width}
                    onChange={(e) => setForm({ ...form, width: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ቁመት' : 'Height'}
                  </label>
                  <input
                    type="number"
                    value={form.height}
                    onChange={(e) => setForm({ ...form, height: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ብዛት' : 'Qty'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'ቁሳቁስ' : 'Material'}
                </label>
                <input
                  value={form.material}
                  onChange={(e) => setForm({ ...form, material: e.target.value })}
                  placeholder={isAmharic ? 'ለምሳሌ: Flex Banner, Acrylic 5mm' : 'e.g. Flex Banner, Acrylic 5mm'}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'ማስታወሻ' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'ጥያቄ ፍጠር' : 'Create Request')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
