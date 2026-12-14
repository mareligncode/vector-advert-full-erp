import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Truck,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  Send,
  FileSignature,
  X
} from 'lucide-react';
import finishingService, { INSTALLATION_STATUSES } from '../../services/finishingService';
import { employeeService } from '../../services/hrService';
import { siteSurveyService } from '../../services/frontDeskService';

const STATUS_BADGE = {
  scheduled: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  dispatched: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300',
  in_progress: 'bg-[#00ced1]/10 text-[#00ced1]',
  qc_pending: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300',
  completed: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  cancelled: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300'
};

export default function DeliveryInstallationList({ mode = 'all' }) {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const isDelivery = mode === 'delivery';
  const isInstallation = mode === 'installation';

  const [installations, setInstallations] = useState([]);
  const [jobOrders, setJobOrders] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [siteSurveys, setSiteSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    jobOrderId: '',
    siteLocation: '',
    scheduledDate: '',
    crewLead: '',
    notes: ''
  });

  const fetchInstallations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [instRes, joRes, empRes, surveyRes] = await Promise.all([
        finishingService.getInstallations(),
        finishingService.getJobOrders({ limit: 100 }).catch(() => []),
        employeeService.getEmployees({ limit: 100 }).catch(() => []),
        siteSurveyService.getSiteSurveys({ limit: 100 }).catch(() => [])
      ]);
      const list = Array.isArray(instRes) ? instRes : instRes?.data || instRes?.installations || instRes?.items || [];
      const joList = Array.isArray(joRes) ? joRes : joRes?.data || joRes?.jobOrders || joRes?.items || [];
      const empList = Array.isArray(empRes) ? empRes : empRes?.data || empRes?.employees || empRes?.items || [];
      const surveyList = Array.isArray(surveyRes) ? surveyRes : surveyRes?.data || surveyRes?.siteSurveys || surveyRes?.items || [];
      setInstallations(list);
      setJobOrders(joList);
      setEmployees(empList);
      setSiteSurveys(surveyList);
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የማድረስ እና ተከላ ዝርዝር መጫን አልተቻለም' : 'Failed to load deliveries & installations'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    fetchInstallations();
  }, [fetchInstallations]);

  const handleDispatch = async (id) => {
    try {
      await finishingService.dispatchCrew(id, { dispatchedAt: new Date().toISOString() });
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ቡድን መላክ አልተቻለም' : 'Failed to dispatch crew'));
    }
  };

  const handleHandover = async (id) => {
    try {
      await finishingService.signHandover(id, { signedByClient: true, signedAt: new Date().toISOString() });
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ርክክብ ማረጋገጥ አልተቻለም' : 'Failed to sign handover'));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await finishingService.createInstallation({
        ...form,
        jobOrderId: form.jobOrderId ? Number(form.jobOrderId) : undefined
      });
      setShowCreate(false);
      setForm({ jobOrderId: '', siteLocation: '', scheduledDate: '', crewLead: '', notes: '' });
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ተከላ መመዝገብ አልተቻለም' : 'Failed to schedule installation'));
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = installations.filter((inst) => {
    const matchesStatus = statusFilter === 'all' || inst.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (inst.siteLocation || inst.location || '').toLowerCase().includes(q) ||
      String(inst.id).includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-[#00ced1]" />
            {isAmharic ? 'ማድረስ እና የቦታ ተከላ (Delivery & Installation)' : 'Delivery & Site Installation'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የማድረስ መርሃ ግብሮችን፣ የመስክ ቡድን ስምሪትን እና የደንበኛ ርክክብ ፊርማዎችን ያስተዳድሩ።'
              : 'Schedule deliveries, dispatch installation crews, and record client handover sign-offs.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchInstallations}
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
            {isAmharic ? 'ተከላ መድብ' : 'Schedule Delivery'}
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
            placeholder={isAmharic ? 'በቦታ ወይም በመለያ ይፈልጉ...' : 'Search by site location or ID...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          {INSTALLATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">{isAmharic ? 'መለያ' : 'ID'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የተከላ ቦታ' : 'Site Location'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ቀጠሮ ቀን' : 'Scheduled Date'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    {isAmharic ? 'በመጫን ላይ...' : 'Loading deliveries & installations...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    {isAmharic ? 'ምንም የተመዘገበ ተከላ የለም።' : 'No deliveries or installations found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((inst) => (
                  <tr key={inst.id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#00ced1] font-mono">#{inst.id}</td>
                    <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200">
                      {inst.siteLocation || inst.location || `Site #${inst.id}`}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      {inst.scheduledDate ? new Date(inst.scheduledDate).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                          STATUS_BADGE[inst.status] || STATUS_BADGE.scheduled
                        }`}
                      >
                        {(inst.status || 'scheduled').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {inst.status === 'scheduled' && (
                        <button
                          onClick={() => handleDispatch(inst.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {isAmharic ? 'ቡድን ላክ' : 'Dispatch'}
                        </button>
                      )}
                      {inst.status !== 'completed' && inst.status !== 'cancelled' && (
                        <button
                          onClick={() => handleHandover(inst.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20"
                        >
                          <FileSignature className="w-3.5 h-3.5" />
                          {isAmharic ? 'ርክክብ ፈርም' : 'Sign Handover'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isDelivery
                  ? (isAmharic ? 'ማድረስ መድብ' : 'Schedule Delivery')
                  : isInstallation
                    ? (isAmharic ? 'ተከላ መድብ' : 'Schedule Installation')
                    : (isAmharic ? 'ማድረስ እና ተከላ መድብ' : 'Schedule Delivery & Installation')}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የስራ ትዕዛዝ (Job Order)' : 'Job Order'}
                </label>
                <select
                  required
                  value={form.jobOrderId}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    const jo = jobOrders.find((j) => (j._id || j.id) === selectedId);
                    const joLocation = jo?.siteLocation || jo?.clientOrderId?.siteLocation || jo?.clientOrderId?.location || '';
                    setForm((prev) => ({
                      ...prev,
                      jobOrderId: selectedId,
                      siteLocation: joLocation || prev.siteLocation
                    }));
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="">{isAmharic ? 'የስራ ትዕዛዝ ይምረጡ...' : 'Select Job Order...'}</option>
                  {jobOrders.map((jo) => (
                    <option key={jo._id || jo.id} value={jo._id || jo.id}>
                      {jo.jobOrderNumber || `#${String(jo._id || jo.id).slice(-6)}`} — {jo.projectTitle || jo.clientOrderId?.projectTitle || 'Job Order'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የተከላ ቦታ *' : 'Site Location *'}
                </label>
                <select
                  required
                  value={form.siteLocation}
                  onChange={(e) => setForm({ ...form, siteLocation: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="">{isAmharic ? 'ቦታ ይምረጡ...' : 'Select Site Location...'}</option>
                  {(() => {
                    const surveyOptions = siteSurveys
                      .map((s) => {
                        const addr =
                          typeof s.siteAddress === 'object' && s.siteAddress !== null
                            ? [s.siteAddress.city, s.siteAddress.subcity, s.siteAddress.specificLocation].filter(Boolean).join(', ')
                            : s.siteAddress || s.siteLocation || s.location || s.address || '';
                        const client =
                          s.leadId?.companyName ||
                          s.leadId?.contactName ||
                          s.clientId?.companyName ||
                          s.clientName ||
                          s.leadName ||
                          '';
                        const surveyName = s.surveyNumber || s.surveyTitle || s.title || '';
                        const label = [client, surveyName, addr].filter(Boolean).join(' - ');
                        return addr ? { value: addr, label: label || addr } : null;
                      })
                      .filter(Boolean);

                    const otherLocs = Array.from(
                      new Set(
                        [
                          ...jobOrders.map((j) => j.siteLocation || j.clientOrderId?.siteLocation || j.clientOrderId?.location),
                          ...installations.map((i) => i.siteLocation || i.location),
                          ...(form.siteLocation ? [form.siteLocation] : [])
                        ]
                          .map((loc) =>
                            typeof loc === 'object' && loc !== null
                              ? [loc.city, loc.subcity, loc.specificLocation].filter(Boolean).join(', ')
                              : loc
                          )
                          .filter((loc) => loc && !surveyOptions.some((o) => o.value === loc))
                      )
                    ).map((loc) => ({ value: loc, label: loc }));

                    return [...surveyOptions, ...otherLocs].map((opt, idx) => (
                      <option key={`${opt.value}-${idx}`} value={opt.value}>
                        {opt.label}
                      </option>
                    ));
                  })()}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ቀጠሮ ቀን' : 'Scheduled Date'}
                  </label>
                  <input
                    type="date"
                    value={form.scheduledDate}
                    onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የቡድን መሪ' : 'Crew Lead'}
                  </label>
                  <select
                    value={form.crewLead}
                    onChange={(e) => setForm({ ...form, crewLead: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="">{isAmharic ? 'የቡድን መሪ ይምረጡ...' : 'Select Crew Lead...'}</option>
                    {employees.map((emp) => {
                      const empName =
                        typeof emp.name === 'object' && emp.name !== null
                          ? [emp.name.first, emp.name.middle, emp.name.last].filter(Boolean).join(' ')
                          : emp.name || emp.fullName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email;
                      return (
                        <option key={emp._id || emp.id} value={emp._id || emp.id}>
                          {empName}
                        </option>
                      );
                    })}
                  </select>
                </div>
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
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'መዝግብ' : 'Schedule')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
