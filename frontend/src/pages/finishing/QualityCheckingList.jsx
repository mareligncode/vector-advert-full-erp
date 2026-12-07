import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Moon,
  X
} from 'lucide-react';
import finishingService from '../../services/finishingService';

export default function QualityCheckingList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [installations, setInstallations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [checklistModal, setChecklistModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [qcForm, setQcForm] = useState({
    dimensionsVerified: true,
    finishQualityPassed: true,
    lightingTested: true,
    notes: ''
  });

  const fetchInstallations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await finishingService.getInstallations();
      const list = Array.isArray(res) ? res : res?.data || res?.installations || res?.items || [];
      setInstallations(list);
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የጥራት ቁጥጥር ዝርዝር መጫን አልተቻለም' : 'Failed to load quality checking list'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    fetchInstallations();
  }, [fetchInstallations]);

  const handleSaveChecklist = async (e) => {
    e.preventDefault();
    if (!checklistModal) return;
    setSubmitting(true);
    setError(null);
    try {
      await finishingService.updateChecklist(checklistModal.id, qcForm);
      setChecklistModal(null);
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የጥራት ቁጥጥር ማዘመን አልተቻለም' : 'Failed to update QC checklist'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleNightTest = async (id) => {
    try {
      await finishingService.submitNightTest(id, { passed: true, notes: 'Night illumination test passed' });
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የምሽት ሙከራ ማስገባት አልተቻለም' : 'Failed to submit night test'));
    }
  };

  const filtered = installations.filter((inst) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      (inst.siteLocation || inst.location || '').toLowerCase().includes(q) ||
      String(inst.id).includes(q) ||
      String(inst.jobOrderId || inst.job_order_id || '').includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-[#00ced1]" />
            {isAmharic ? 'የጥራት ቁጥጥር (Quality Checking)' : 'Quality Checking (QC)'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የማጠናቀቂያ ጥራት ፍተሻዎችን፣ የምሽት ብርሃን ሙከራዎችን እና የማረጋገጫ ዝርዝሮችን ያስተዳድሩ።'
              : 'Verify finishing quality checklists, illumination night tests, and pre-delivery sign-offs.'}
          </p>
        </div>
        <button
          onClick={fetchInstallations}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {isAmharic ? 'አድስ' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isAmharic ? 'በቦታ፣ በመለያ ወይም በስራ ቁጥር ይፈልጉ...' : 'Search by site location, ID, or job order...'}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
        />
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">{isAmharic ? 'መለያ' : 'ID'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ቦታ / ፕሮጀክት' : 'Site / Project'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የምሽት ሙከራ' : 'Night Test'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    {isAmharic ? 'በመጫን ላይ...' : 'Loading quality checks...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    {isAmharic ? 'ምንም መረጃ አልተገኘም።' : 'No records found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((inst) => (
                  <tr key={inst.id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#00ced1] font-mono">#{inst.id}</td>
                    <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200">
                      {inst.siteLocation || inst.location || `Installation #${inst.id}`}
                    </td>
                    <td className="py-3.5 px-4 capitalize">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800">
                        {(inst.status || 'scheduled').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {inst.nightTestPassed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {isAmharic ? 'አልፏል' : 'Passed'}
                        </span>
                      ) : (
                        <button
                          onClick={() => handleNightTest(inst.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-100"
                        >
                          <Moon className="w-3.5 h-3.5" />
                          {isAmharic ? 'የምሽት ሙከራ አስገባ' : 'Log Night Test'}
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setChecklistModal(inst)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20 transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {isAmharic ? 'የጥራት ፍተሻ' : 'QC Checklist'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QC Checklist Modal */}
      {checklistModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveChecklist}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'የጥራት ቁጥጥር ዝርዝር' : 'QC Checklist'} #{checklistModal.id}
              </h3>
              <button type="button" onClick={() => setChecklistModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qcForm.dimensionsVerified}
                  onChange={(e) => setQcForm({ ...qcForm, dimensionsVerified: e.target.checked })}
                  className="w-4 h-4 accent-[#00ced1]"
                />
                <span>{isAmharic ? 'ልኬቶች እና መጠኖች ተረጋግጠዋል' : 'Dimensions & sizing verified'}</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qcForm.finishQualityPassed}
                  onChange={(e) => setQcForm({ ...qcForm, finishQualityPassed: e.target.checked })}
                  className="w-4 h-4 accent-[#00ced1]"
                />
                <span>{isAmharic ? 'የማጠናቀቂያ ጥራት አልፏል' : 'Surface finish & lamination passed'}</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qcForm.lightingTested}
                  onChange={(e) => setQcForm({ ...qcForm, lightingTested: e.target.checked })}
                  className="w-4 h-4 accent-[#00ced1]"
                />
                <span>{isAmharic ? 'የኤሌክትሪክ እና ብርሃን ሙከራ አልፏል' : 'Electrical & lighting tested'}</span>
              </label>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'ማስታወሻ' : 'Inspector Notes'}
                </label>
                <textarea
                  rows={2}
                  value={qcForm.notes}
                  onChange={(e) => setQcForm({ ...qcForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setChecklistModal(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'አረጋግጥ' : 'Save QC')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
