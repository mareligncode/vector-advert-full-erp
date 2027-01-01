import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Moon,
  X
} from 'lucide-react';
import finishingService from '../../services/finishingService';
import machineService from '../../services/machineService';
import EvidenceButton from '../../components/common/EvidenceButton';

export default function QualityCheckingList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [activeTab, setActiveTab] = useState('production');
  const [productionRequests, setProductionRequests] = useState([]);
  const [installations, setInstallations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [checklistModal, setChecklistModal] = useState(null);
  const [finishingModal, setFinishingModal] = useState(null);
  const [qcClearanceModal, setQcClearanceModal] = useState(null);
  const [qcClearanceForm, setQcClearanceForm] = useState({
    illuminationBurnInTestHours: 4,
    insulationResistanceTestMegaOhms: 2.5,
    illuminationUniformityVerified: true,
    notes: ''
  });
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
      const [instRes, prodRes] = await Promise.all([
        finishingService.getInstallations().catch(() => []),
        machineService.getProductionRequests({ limit: 100 }).catch(() => [])
      ]);
      const instList = Array.isArray(instRes) ? instRes : instRes?.data || instRes?.installations || instRes?.items || [];
      const prodList = Array.isArray(prodRes) ? prodRes : prodRes?.data || prodRes?.requests || prodRes?.items || [];
      setInstallations(instList);
      setProductionRequests(prodList);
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

  const handleToggleFinishingTask = async (req, task, idx) => {
    const reqId = req._id || req.id;
    const taskId = task.taskNumber || task._id || String(idx);
    const nextStatus = task.status === 'completed' ? 'assigned' : 'completed';
    try {
      const res = await machineService.updateFinishingTask(reqId, taskId, { status: nextStatus });
      const updatedReq = res?.data || {
        ...req,
        finishingTasks: (req.finishingTasks || []).map((t) =>
          (t.taskNumber || t._id) === taskId ? { ...t, status: nextStatus } : t
        )
      };
      setFinishingModal(updatedReq);
      setProductionRequests((prev) =>
        prev.map((r) => ((r._id || r.id) === reqId ? updatedReq : r))
      );
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update finishing checklist task');
    }
  };

  const handleSubmitQcClearance = async (e) => {
    e.preventDefault();
    if (!qcClearanceModal) return;
    setSubmitting(true);
    setError(null);
    try {
      const reqId = qcClearanceModal._id || qcClearanceModal.id;
      await machineService.submitQcClearance(reqId, qcClearanceForm);
      setQcClearanceModal(null);
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to submit quality clearance');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProduction = productionRequests.filter((req) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      (req.requestTitle || req.jobOrderId?.projectTitle || req.requestNumber || '').toLowerCase().includes(q) ||
      String(req._id || req.id || '').toLowerCase().includes(q)
    );
  });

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

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('production')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'production'
              ? 'bg-[#00ced1] text-slate-950'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {isAmharic ? 'የምርት ስራዎች' : 'Production Work'} ({productionRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('installations')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'installations'
              ? 'bg-[#00ced1] text-slate-950'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {isAmharic ? 'የመትከያ ጥራት ቁጥጥር' : 'Installations QC'} ({installations.length})
        </button>
      </div>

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

      {activeTab === 'production' && (
        <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">{isAmharic ? 'መለያ' : 'Request #'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'የስራ ስም' : 'Production Work'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'የማጠናቀቂያ ዝርዝር' : 'Finishing Checklist'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ጥራት' : 'QC Status'}</th>
                  <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      {isAmharic ? 'በመጫን ላይ...' : 'Loading production work...'}
                    </td>
                  </tr>
                ) : filteredProduction.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      {isAmharic ? 'ምንም የምርት ስራ አልተገኘም።' : 'No production work found.'}
                    </td>
                  </tr>
                ) : (
                  filteredProduction.map((req) => {
                    const reqId = req._id || req.id;
                    const tasks = req.finishingTasks?.length ? req.finishingTasks : (req.finishingChecklist || []);
                    const completedCount = tasks.filter((t) => t.status === 'completed' || t.completed).length;
                    const isQcPassed = Boolean(req.qualityClearance?.isQcPassed);
                    return (
                      <tr key={reqId} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#00ced1] font-mono">
                          {req.requestNumber || `#${String(reqId).slice(-6)}`}
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200 font-medium">
                          {req.requestTitle || req.jobOrderId?.projectTitle || req.title || 'Production Work'}
                        </td>
                        <td className="py-3.5 px-4 capitalize">
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800">
                            {(req.status || 'submitted_to_shopfloor').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                          {tasks.length > 0 ? `${completedCount} / ${tasks.length} completed` : 'No tasks'}
                        </td>
                        <td className="py-3.5 px-4">
                          {isQcPassed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isAmharic ? 'ጥራት አልፏል' : 'QC Passed'}
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                              {isAmharic ? 'በመጠባበቅ ላይ' : 'Pending QC'}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <EvidenceButton entityType="ProductionRequest" entityId={req._id || req.id} entityTitle={`QC Production — ${req.requestNumber || req.code || req._id}`} />
                            <button
                              type="button"
                              onClick={() => setFinishingModal(req)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            >
                              <ClipboardList className="w-3.5 h-3.5" />
                              {isAmharic ? 'የማጠናቀቂያ ዝርዝር' : 'Finishing Checklists'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setQcClearanceForm({
                                  illuminationBurnInTestHours: 4,
                                  insulationResistanceTestMegaOhms: 2.5,
                                  illuminationUniformityVerified: true,
                                  notes: ''
                                });
                                setQcClearanceModal(req);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20 transition-colors cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {isAmharic ? 'ጥራት ስጥ' : 'Give Quality'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'installations' && (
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
                      <div className="inline-flex items-center gap-1.5">
                        <EvidenceButton entityType="SiteInstallation" entityId={inst._id || inst.id} entityTitle={`QC Installation — ${inst.installationNumber || inst._id}`} />
                        <button
                          onClick={() => setChecklistModal(inst)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20 transition-colors"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {isAmharic ? 'የጥራት ፍተሻ' : 'QC Checklist'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Finishing Checklists Modal */}
      {finishingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'የማጠናቀቂያ ቼክሊስት' : 'Finishing Checklists'} — {finishingModal.requestNumber || finishingModal.requestTitle}
              </h3>
              <button
                type="button"
                onClick={() => setFinishingModal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
              {(() => {
                const modalTasks = finishingModal.finishingTasks?.length
                  ? finishingModal.finishingTasks
                  : (finishingModal.finishingChecklist || []);
                if (modalTasks.length === 0) {
                  return (
                    <p className="text-sm text-slate-500 text-center py-4">
                      {isAmharic ? 'ምንም የማጠናቀቂያ ዝርዝር የለም።' : 'No finishing checklist tasks found for this production work.'}
                    </p>
                  );
                }
                return modalTasks.map((task, idx) => {
                  const taskObj = typeof task === 'string' ? { taskName: task, status: 'pending' } : task;
                  const isDone = taskObj.status === 'completed' || Boolean(taskObj.completed);
                  return (
                    <label
                      key={taskObj._id || taskObj.taskNumber || idx}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 cursor-pointer hover:border-[#00ced1]/50"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => handleToggleFinishingTask(finishingModal, taskObj, idx)}
                          className="rounded border-slate-300 text-[#00ced1] focus:ring-[#00ced1]"
                        />
                        <div>
                          <div className={`text-sm font-semibold ${isDone ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                            {taskObj.taskName || taskObj.description || taskObj.label || `Task ${taskObj.taskNumber || idx + 1}`}
                          </div>
                          {taskObj.craftsmanType && (
                            <div className="text-xs text-slate-500 capitalize">
                              {taskObj.craftsmanType.replace(/_/g, ' ')}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold capitalize ${isDone ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                        {(taskObj.status || (isDone ? 'completed' : 'pending')).replace(/_/g, ' ')}
                      </span>
                    </label>
                  );
                });
              })()}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setFinishingModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                {isAmharic ? 'ዝጋ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Give Quality (QC Clearance) Modal */}
      {qcClearanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSubmitQcClearance}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'የጥራት ማረጋገጫ (QC)' : 'Give Quality Clearance'}
              </h3>
              <button
                type="button"
                onClick={() => setQcClearanceModal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Illumination Burn-in Test Hours (min 4)
                </label>
                <input
                  type="number"
                  min={4}
                  step="0.5"
                  required
                  value={qcClearanceForm.illuminationBurnInTestHours}
                  onChange={(e) => setQcClearanceForm({ ...qcClearanceForm, illuminationBurnInTestHours: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Insulation Resistance (MΩ, min 2.0)
                </label>
                <input
                  type="number"
                  min={2}
                  step="0.1"
                  required
                  value={qcClearanceForm.insulationResistanceTestMegaOhms}
                  onChange={(e) => setQcClearanceForm({ ...qcClearanceForm, insulationResistanceTestMegaOhms: Number(e.target.value) })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={qcClearanceForm.illuminationUniformityVerified}
                  onChange={(e) => setQcClearanceForm({ ...qcClearanceForm, illuminationUniformityVerified: e.target.checked })}
                  className="rounded border-slate-300 text-[#00ced1] focus:ring-[#00ced1]"
                />
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Illumination Uniformity Verified
                </span>
              </label>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'ማስታወሻ' : 'QC Notes'}
                </label>
                <textarea
                  rows={2}
                  value={qcClearanceForm.notes}
                  onChange={(e) => setQcClearanceForm({ ...qcClearanceForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQcClearanceModal(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 text-sm font-bold hover:bg-[#00b8bc] disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'ጥራት አረጋግጥ' : 'Approve QC')}
              </button>
            </div>
          </form>
        </div>
      )}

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
