import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Wrench,
  Calendar,
  FileCheck2,
  AlertOctagon,
  Plus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  X
} from 'lucide-react';
import machineService, { MAINTENANCE_TYPES, REPAIR_PRIORITIES } from '../../services/machineService';
import EvidenceButton from '../../components/common/EvidenceButton';

export default function MachineMaintenance() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [activeTab, setActiveTab] = useState('schedules');
  const [schedules, setSchedules] = useState([]);
  const [logs, setLogs] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalType, setModalType] = useState(null); // 'schedule' | 'log' | 'repair'
  const [submitting, setSubmitting] = useState(false);

  const [scheduleForm, setScheduleForm] = useState({
    machineId: '',
    maintenanceType: 'preventive',
    frequencyDays: 30,
    nextDueDate: '',
    description: '',
    checklistTemplate: []
  });
  const [checklistTaskName, setChecklistTaskName] = useState('');
  const [checklistTaskCategory, setChecklistTaskCategory] = useState('cleaning_dust_removal');

  const [logForm, setLogForm] = useState({
    machineId: '',
    scheduleId: '',
    maintenanceType: 'preventive',
    notes: '',
    performedAt: '',
    checklistResults: [],
    autoCreateRepair: true
  });

  const [repairForm, setRepairForm] = useState({
    machineId: '',
    priority: 'high',
    issueDescription: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [schedRes, logRes, repRes, machRes] = await Promise.allSettled([
        machineService.getMaintenanceSchedules(),
        machineService.getMaintenanceLogs(),
        machineService.getRepairOrders(),
        machineService.getMachines()
      ]);

      const extract = (r) => {
        if (r.status !== 'fulfilled') return [];
        const d = r.value;
        if (Array.isArray(d)) return d;
        return d?.data || d?.items || d?.schedules || d?.logs || d?.repairs || d?.machines || [];
      };

      setSchedules(extract(schedRes));
      setLogs(extract(logRes));
      setRepairs(extract(repRes));
      setMachines(extract(machRes));
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የጥገና መረጃ መጫን አልተቻለም' : 'Failed to load maintenance data'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCertifyLog = async (id) => {
    try {
      await machineService.certifyMaintenanceLog(id, { certified: true });
      loadData();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የጥገና መዝገብ ማረጋገጥ አልተቻለም' : 'Failed to certify maintenance log'));
    }
  };

  const handleCertifyReturn = async (id) => {
    try {
      await machineService.certifyReturnToService(id, {
        calibrationTestPassed: true,
        notes: 'Certified ready for production'
      });
      loadData();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ወደ ስራ መመለሱን ማረጋገጥ አልተቻለም' : 'Failed to certify return to service'));
    }
  };

  const handleSubmitModal = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (modalType === 'schedule') {
        const days = Number(scheduleForm.frequencyDays) || 30;
        const frequency =
          days <= 1
            ? 'daily_pre_shift'
            : days <= 7
              ? 'weekly'
              : days <= 31
                ? 'monthly'
                : days <= 92
                  ? 'quarterly'
                  : days <= 185
                    ? 'semi_annual'
                    : 'annual_overhaul';
        await machineService.createMaintenanceSchedule({
          ...scheduleForm,
          machineId: scheduleForm.machineId,
          frequencyDays: days,
          frequency,
          scheduleTitle:
            scheduleForm.description?.trim() ||
            `${scheduleForm.maintenanceType} Maintenance`,
          checklistTemplate: scheduleForm.checklistTemplate || []
        });
      } else if (modalType === 'log') {
        const hasFail = (logForm.checklistResults || []).some((c) => c.status === 'fail');
        const hasAttention = (logForm.checklistResults || []).some((c) => c.status === 'pay_attention');
        const mappedChecklistResults = (logForm.checklistResults || []).map((c) => ({
          taskName: c.taskName,
          taskCategory: c.taskCategory,
          isSatisfactory: c.status !== 'fail',
          statusAction:
            c.status === 'fail'
              ? 'defect_escalated_to_repair'
              : c.status === 'pay_attention'
                ? 'adjusted_and_re-torqued'
                : 'satisfactory_ok'
        }));
        await machineService.submitMaintenanceLog({
          ...logForm,
          machineId: logForm.machineId,
          scheduleId: logForm.scheduleId || undefined,
          checklistResults: mappedChecklistResults,
          overallResult: hasFail
            ? 'failed_locked_for_repair'
            : hasAttention
              ? 'conditional_pass_with_snags'
              : 'passed_ready_for_production'
        });
        if (hasFail && logForm.autoCreateRepair && logForm.machineId) {
          const failedItems = (logForm.checklistResults || [])
            .filter((c) => c.status === 'fail')
            .map((c) => c.taskName)
            .join(', ');
          const symptoms = `Failed maintenance check: ${failedItems}${logForm.notes ? ` — ${logForm.notes}` : ''}`;
          await machineService.createRepairOrder({
            machineId: logForm.machineId,
            priority: 'high',
            breakdownSymptoms: symptoms,
            issueDescription: symptoms
          });
        }
      } else if (modalType === 'repair') {
        await machineService.createRepairOrder({
          ...repairForm,
          machineId: repairForm.machineId,
          breakdownSymptoms: repairForm.breakdownSymptoms || repairForm.issueDescription
        });
      }
      setModalType(null);
      loadData();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'መረጃውን ማስቀመጥ አልተቻለም' : 'Failed to save record'));
    } finally {
      setSubmitting(false);
    }
  };

  const tabs = [
    { key: 'schedules', label: isAmharic ? 'የጥገና መርሃ ግብሮች' : 'Maintenance Schedules', icon: Calendar, count: schedules.length },
    { key: 'logs', label: isAmharic ? 'የጥገና መዝገቦች' : 'Maintenance Logs', icon: FileCheck2, count: logs.length },
    { key: 'repairs', label: isAmharic ? 'ብልሽት እና ጥገና' : 'Breakdown & Repairs', icon: AlertOctagon, count: repairs.length }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Wrench className="w-6 h-6 text-[#00ced1]" />
            {isAmharic ? 'የማሽን ጥገና እና እድሳት' : 'Machine Maintenance & Repairs'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የቅድመ-ጥገና መርሃ ግብሮችን፣ የአገልግሎት መዝገቦችን እና የብልሽት ጥገና ትዕዛዞችን ያስተዳድሩ።'
              : 'Manage preventive maintenance schedules, service logs, and breakdown repair orders.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {isAmharic ? 'አድስ' : 'Refresh'}
          </button>
          <button
            onClick={() =>
              setModalType(activeTab === 'schedules' ? 'schedule' : activeTab === 'logs' ? 'log' : 'repair')
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black shadow-lg shadow-[#00ced1]/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'schedules'
              ? isAmharic ? 'አዲስ መርሃ ግብር' : 'New Schedule'
              : activeTab === 'logs'
              ? isAmharic ? 'ጥገና መዝግብ' : 'Log Maintenance'
              : isAmharic ? 'ብልሽት ሪፖርት አድርግ' : 'Report Breakdown'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
                active
                  ? 'border-[#00ced1] text-[#00ced1]'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {activeTab === 'schedules' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3.5 px-4">{isAmharic ? 'ማሽን' : 'Machine'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'አይነት' : 'Type'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ድግግሞሽ' : 'Frequency'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ቀጣይ ቀን' : 'Next Due'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'መግለጫ' : 'Description'}</th>
                  <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {schedules.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      {isAmharic ? 'ምንም የጥገና መርሃ ግብር አልተገኘም።' : 'No maintenance schedules found.'}
                    </td>
                  </tr>
                ) : (
                  schedules.map((s) => {
                    const due = s.nextDueDate || s.nextScheduledDate || s.dueDate;
                    const machineName =
                      s.machineId?.machineName ||
                      s.machineId?.name ||
                      s.machine?.name ||
                      s.machineId?.machineCode ||
                      (s.machineId ? `Machine #${s.machineId._id || s.machineId}` : '—');
                    const freq = s.frequency
                      ? s.frequency.replace(/_/g, ' ')
                      : s.frequencyDays
                        ? `Every ${s.frequencyDays} days`
                        : '—';
                    return (
                    <tr key={s._id || s.id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {machineName}
                      </td>
                      <td className="py-3.5 px-4 capitalize">{(s.maintenanceType || s.type || 'preventive').replace(/_/g, ' ')}</td>
                      <td className="py-3.5 px-4 capitalize">{freq}</td>
                      <td className="py-3.5 px-4">{due ? new Date(due).toLocaleDateString() : '—'}</td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{s.description || s.taskTitle || s.title || s.notes || '—'}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const schedId = s._id || s.id;
                            const schedMachineId = s.machineId?._id || s.machineId || '';
                            const items = Array.isArray(s.checklistTemplate)
                              ? s.checklistTemplate.map((item) => ({
                                  taskName: item.taskName,
                                  taskCategory: item.taskCategory,
                                  status: 'pass'
                                }))
                              : [];
                            setLogForm({
                              machineId: schedMachineId,
                              scheduleId: schedId,
                              maintenanceType: s.maintenanceType || s.type || 'preventive',
                              notes: '',
                              checklistResults: items,
                              autoCreateRepair: true
                            });
                            setModalType('log');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00ced1]/15 text-[#00ced1] hover:bg-[#00ced1]/25 text-xs font-bold cursor-pointer transition-colors"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          {isAmharic ? 'መዝግብ' : 'Log'}
                        </button>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3.5 px-4">{isAmharic ? 'ማሽን' : 'Machine'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'አይነት' : 'Type'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ማስታወሻ' : 'Notes'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {isAmharic ? 'ምንም የጥገና መዝገብ አልተገኘም።' : 'No maintenance logs found.'}
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => {
                    const machineName =
                      l.machineId?.machineName ||
                      l.machineId?.name ||
                      l.machine?.name ||
                      l.machineId?.machineCode ||
                      (l.machineId ? `Machine #${l.machineId._id || l.machineId}` : '—');
                    const logType = (l.maintenanceType || l.type || l.frequency || 'preventive').replace(/_/g, ' ');
                    const logNotes =
                      l.notes ||
                      l.supervisorNotes ||
                      (Array.isArray(l.checklistResults) && l.checklistResults.length > 0
                        ? `${l.checklistResults.filter((c) => c.isSatisfactory).length}/${l.checklistResults.length} passed`
                        : '—');
                    const isCertified = Boolean(l.supervisorCertified ?? l.certified);
                    const statusLabel = isCertified
                      ? isAmharic ? 'የተረጋገጠ' : 'Certified'
                      : (l.overallResult || l.status || 'Pending').replace(/_/g, ' ');
                    return (
                    <tr key={l._id || l.id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {machineName}
                      </td>
                      <td className="py-3.5 px-4 capitalize">{logType}</td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 max-w-xs truncate">{logNotes}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 capitalize">
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1.5">
                        <EvidenceButton entityType="MachineMaintenanceLog" entityId={l._id || l.id} entityTitle={`Maintenance Log — ${l.logNumber || l._id}`} />
                        {!isCertified && (
                          <button
                            onClick={() => handleCertifyLog(l._id || l.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {isAmharic ? 'አረጋግጥ' : 'Certify'}
                          </button>
                        )}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'repairs' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3.5 px-4">{isAmharic ? 'ማሽን' : 'Machine'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ቅድሚያ' : 'Priority'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ችግር' : 'Issue'}</th>
                  <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {repairs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      {isAmharic ? 'ምንም የጥገና ትዕዛዝ አልተገኘም።' : 'No repair orders found.'}
                    </td>
                  </tr>
                ) : (
                  repairs.map((r) => {
                    const machineName =
                      r.machineId?.machineName ||
                      r.machineId?.name ||
                      r.machine?.name ||
                      r.machineId?.machineCode ||
                      (r.machineId ? `Machine #${r.machineId._id || r.machineId}` : '—');
                    return (
                    <tr key={r._id || r.id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {machineName}
                      </td>
                      <td className="py-3.5 px-4 capitalize">{r.priority || 'high'}</td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                        {r.breakdownSymptoms || r.issueDescription || r.description || '—'}
                      </td>
                      <td className="py-3.5 px-4 capitalize">{(r.status || 'open').replace(/_/g, ' ')}</td>
                      <td className="py-3.5 px-4 text-right space-x-1.5">
                        <EvidenceButton entityType="MachineRepairOrder" entityId={r._id || r.id} entityTitle={`Repair Order — ${r.repairOrderNumber || r._id}`} />
                        {r.status !== 'completed_certified' && r.status !== 'completed' && r.status !== 'closed' && (
                          <button
                            onClick={() => handleCertifyReturn(r._id || r.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {isAmharic ? 'ወደ ስራ መልስ' : 'Certify Return'}
                          </button>
                        )}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSubmitModal}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {modalType === 'schedule'
                  ? isAmharic ? 'አዲስ የጥገና መርሃ ግብር' : 'New Maintenance Schedule'
                  : modalType === 'log'
                  ? isAmharic ? 'የጥገና መዝገብ አስገባ' : 'Submit Maintenance Log'
                  : isAmharic ? 'የማሽን ብልሽት ሪፖርት አድርግ' : 'Report Machine Breakdown'}
              </h3>
              <button type="button" onClick={() => setModalType(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'ማሽን *' : 'Machine *'}
                </label>
                <select
                  required
                  value={
                    modalType === 'schedule'
                      ? scheduleForm.machineId
                      : modalType === 'log'
                      ? logForm.machineId
                      : repairForm.machineId
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (modalType === 'schedule') setScheduleForm({ ...scheduleForm, machineId: val });
                    else if (modalType === 'log') setLogForm({ ...logForm, machineId: val });
                    else setRepairForm({ ...repairForm, machineId: val });
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                >
                  <option value="">{isAmharic ? 'ማሽን ይምረጡ...' : 'Select a machine...'}</option>
                  {machines.map((m) => (
                    <option key={m._id || m.id} value={m._id || m.id}>
                      {m.name || m.machineName || `Machine #${m._id || m.id}`}
                    </option>
                  ))}
                </select>
              </div>

              {modalType === 'schedule' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'አይነት' : 'Type'}
                    </label>
                    <select
                      value={scheduleForm.maintenanceType}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, maintenanceType: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      {MAINTENANCE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {isAmharic ? 'ድግግሞሽ (ቀናት)' : 'Frequency (Days)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={scheduleForm.frequencyDays}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, frequencyDays: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {isAmharic ? 'ቀጣይ ቀን' : 'Next Due Date'}
                      </label>
                      <input
                        type="date"
                        value={scheduleForm.nextDueDate}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, nextDueDate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'መግለጫ' : 'Description'}
                    </label>
                    <textarea
                      rows={2}
                      value={scheduleForm.description}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, description: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'የቼክሊስት ንጥሎች' : 'Checklist Template'} ({(scheduleForm.checklistTemplate || []).length})
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={checklistTaskName}
                        onChange={(e) => setChecklistTaskName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (checklistTaskName.trim()) {
                              setScheduleForm((prev) => ({
                                ...prev,
                                checklistTemplate: [
                                  ...(prev.checklistTemplate || []),
                                  { taskName: checklistTaskName.trim(), taskCategory: checklistTaskCategory }
                                ]
                              }));
                              setChecklistTaskName('');
                            }
                          }
                        }}
                        placeholder={isAmharic ? 'የስራ ስም...' : 'Task name (e.g. Clean print head)'}
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                      />
                      <select
                        value={checklistTaskCategory}
                        onChange={(e) => setChecklistTaskCategory(e.target.value)}
                        className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                      >
                        <option value="cleaning_dust_removal">Cleaning & Dust Removal</option>
                        <option value="lubrication_greasing">Lubrication & Greasing</option>
                        <option value="calibration_alignment">Calibration & Alignment</option>
                        <option value="fluid_coolant_check">Fluid & Coolant Check</option>
                        <option value="optical_cleaning">Optical Cleaning</option>
                        <option value="safety_interlock_test">Safety Interlock Test</option>
                        <option value="wear_part_inspection">Wear Part Inspection</option>
                        <option value="pneumatic_electrical_check">Pneumatic & Electrical Check</option>
                      </select>
                    </div>
                    <div className='my-2'>
                      <button
                        type="button"
                        onClick={() => {
                          if (checklistTaskName.trim()) {
                            setScheduleForm((prev) => ({
                              ...prev,
                              checklistTemplate: [
                                ...(prev.checklistTemplate || []),
                                { taskName: checklistTaskName.trim(), taskCategory: checklistTaskCategory }
                              ]
                            }));
                            setChecklistTaskName('');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    {(scheduleForm.checklistTemplate || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {scheduleForm.checklistTemplate.map((item, idx) => (
                          <span
                            key={`${item.taskName}-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] text-xs font-bold"
                          >
                            {item.taskName} ({item.taskCategory.replace(/_/g, ' ')})
                            <button
                              type="button"
                              onClick={() =>
                                setScheduleForm((prev) => ({
                                  ...prev,
                                  checklistTemplate: prev.checklistTemplate.filter((_, i) => i !== idx)
                                }))
                              }
                              className="hover:text-rose-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {modalType === 'log' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'የጥገና መርሃ ግብር ይምረጡ' : 'Select Maintenance Schedule'}
                    </label>
                    <select
                      value={logForm.scheduleId}
                      onChange={(e) => {
                        const schedId = e.target.value;
                        const sched = schedules.find((s) => (s._id || s.id) === schedId);
                        const schedMachineId = sched?.machineId?._id || sched?.machineId || logForm.machineId;
                        const items = Array.isArray(sched?.checklistTemplate)
                          ? sched.checklistTemplate.map((item) => ({
                              taskName: item.taskName,
                              taskCategory: item.taskCategory,
                              status: 'pass'
                            }))
                          : [];
                        setLogForm((prev) => ({
                          ...prev,
                          scheduleId: schedId,
                          machineId: schedMachineId || prev.machineId,
                          maintenanceType: sched?.maintenanceType || prev.maintenanceType,
                          checklistResults: items
                        }));
                      }}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      <option value="">{isAmharic ? 'መርሃ ግብር ይምረጡ...' : 'Select a schedule (optional)...'}</option>
                      {schedules.map((s) => (
                        <option key={s._id || s.id} value={s._id || s.id}>
                          {s.scheduleTitle || s.description || s.scheduleCode} — {s.machineId?.machineName || s.machineId?.machineCode || 'Machine'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {logForm.checklistResults.length > 0 && (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {isAmharic ? 'የቼክሊስት ምርመራ' : 'Checklist Inspection'}
                      </label>
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {logForm.checklistResults.map((item, idx) => (
                          <div
                            key={`${item.taskName}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700"
                          >
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {item.taskName}
                            </span>
                            <div className="flex items-center gap-1">
                              {[
                                { val: 'pass', label: 'Pass', activeCls: 'bg-emerald-500 text-white' },
                                { val: 'pay_attention', label: 'Pay Attention', activeCls: 'bg-amber-500 text-slate-950' },
                                { val: 'fail', label: 'Fail', activeCls: 'bg-rose-500 text-white' }
                              ].map((opt) => (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() =>
                                    setLogForm((prev) => ({
                                      ...prev,
                                      checklistResults: prev.checklistResults.map((c, i) =>
                                        i === idx ? { ...c, status: opt.val } : c
                                      )
                                    }))
                                  }
                                  className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                                    item.status === opt.val
                                      ? opt.activeCls
                                      : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {logForm.checklistResults.some((c) => c.status === 'fail') && (
                    <label className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={logForm.autoCreateRepair}
                        onChange={(e) => setLogForm((prev) => ({ ...prev, autoCreateRepair: e.target.checked }))}
                        className="rounded border-rose-400"
                      />
                      <span>Automatically create a Repair Order for failed items</span>
                    </label>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'አይነት' : 'Type'}
                    </label>
                    <select
                      value={logForm.maintenanceType}
                      onChange={(e) => setLogForm({ ...logForm, maintenanceType: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      {MAINTENANCE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'የአገልግሎት ማስታወሻ *' : 'Service Notes *'}
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={logForm.notes}
                      onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                </>
              )}

              {modalType === 'repair' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'ቅድሚያ' : 'Priority'}
                    </label>
                    <select
                      value={repairForm.priority}
                      onChange={(e) => setRepairForm({ ...repairForm, priority: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      {REPAIR_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'የችግሩ መግለጫ *' : 'Issue Description *'}
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={repairForm.issueDescription}
                      onChange={(e) => setRepairForm({ ...repairForm, issueDescription: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      {isAmharic ? 'የቼክሊስት ንጥሎች' : 'Checklist Template'} ({(scheduleForm.checklistTemplate || []).length})
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={checklistTaskName}
                        onChange={(e) => setChecklistTaskName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (checklistTaskName.trim()) {
                              setScheduleForm((prev) => ({
                                ...prev,
                                checklistTemplate: [
                                  ...(prev.checklistTemplate || []),
                                  { taskName: checklistTaskName.trim(), taskCategory: checklistTaskCategory }
                                ]
                              }));
                              setChecklistTaskName('');
                            }
                          }
                        }}
                        placeholder={isAmharic ? 'የስራ ስም...' : 'Task name (e.g. Clean print head)'}
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                      />
                      <select
                        value={checklistTaskCategory}
                        onChange={(e) => setChecklistTaskCategory(e.target.value)}
                        className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                      >
                        <option value="cleaning_dust_removal">Cleaning & Dust Removal</option>
                        <option value="lubrication_greasing">Lubrication & Greasing</option>
                        <option value="calibration_alignment">Calibration & Alignment</option>
                        <option value="fluid_coolant_check">Fluid & Coolant Check</option>
                        <option value="optical_cleaning">Optical Cleaning</option>
                        <option value="safety_interlock_test">Safety Interlock Test</option>
                        <option value="wear_part_inspection">Wear Part Inspection</option>
                        <option value="pneumatic_electrical_check">Pneumatic & Electrical Check</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (checklistTaskName.trim()) {
                            setScheduleForm((prev) => ({
                              ...prev,
                              checklistTemplate: [
                                ...(prev.checklistTemplate || []),
                                { taskName: checklistTaskName.trim(), taskCategory: checklistTaskCategory }
                              ]
                            }));
                            setChecklistTaskName('');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    {(scheduleForm.checklistTemplate || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {scheduleForm.checklistTemplate.map((item, idx) => (
                          <span
                            key={`${item.taskName}-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] text-xs font-bold"
                          >
                            {item.taskName} ({item.taskCategory.replace(/_/g, ' ')})
                            <button
                              type="button"
                              onClick={() =>
                                setScheduleForm((prev) => ({
                                  ...prev,
                                  checklistTemplate: prev.checklistTemplate.filter((_, i) => i !== idx)
                                }))
                              }
                              className="hover:text-rose-500 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'አስገባ' : 'Submit')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
