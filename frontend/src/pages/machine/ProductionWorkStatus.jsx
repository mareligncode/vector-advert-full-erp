import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  X,
  Eye
} from 'lucide-react';
import machineService, { PRODUCTION_REQUEST_STATUSES } from '../../services/machineService';
import EvidenceButton from '../../components/common/EvidenceButton';
import { designService } from '../../services/designService';
import SendToProductionForm from '../../components/design/SendToProductionForm';

const STATUS_STYLE = {
  draft: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  submitted_to_shopfloor: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  machine_queued: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300',
  machine_in_progress: 'bg-[#00ced1]/10 text-[#00ced1]',
  machine_completed: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  finishing_in_progress: 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  finishing_completed: 'bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300',
  qc_cleared: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  rework_required: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300',
  cancelled: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300'
};

export default function ProductionWorkStatus() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [activeTab, setActiveTab] = useState('new_production');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [eligibleTasks, setEligibleTasks] = useState([]);
  const [machines, setMachines] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [machineAssignments, setMachineAssignments] = useState([]);
  const [finishingChecklist, setFinishingChecklist] = useState([]);
  const [existingWorks, setExistingWorks] = useState([]);
  const [selectedOriginalId, setSelectedOriginalId] = useState('');
  const [reworkReason, setReworkReason] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await machineService.getProductionRequests({ workType: activeTab });
      const list = Array.isArray(res) ? res : res?.data || res?.requests || res?.items || [];
      setRequests(list);
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የምርት ስራ ሁኔታን መጫን አልተቻለም' : 'Failed to load production work status'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic, activeTab]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleStatusChange = async (id, status) => {
    try {
      await machineService.updateProductionRequestStatus(id, status);
      setRequests((prev) => prev.map((r) => ((r._id || r.id) === id ? { ...r, status } : r)));
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የምርት ሁኔታን ማዘመን አልተቻለም' : 'Failed to update production status'));
    }
  };

  const openCreateModal = async () => {
    setShowCreate(true);
    setError(null);
    setSelectedTaskId('');
    setMachineAssignments([]);
    setFinishingChecklist([]);
    setSelectedOriginalId('');
    setReworkReason('');
    try {
      const promises = [
        designService.getDesignTasks({ limit: 100 }),
        machineService.getMachines({ limit: 100 })
      ];
      if (activeTab === 'rework') {
        promises.push(machineService.getProductionRequests({ workType: 'new_production', limit: 100 }));
      }
      const [tasksRes, machinesRes, existingRes] = await Promise.all(promises);
      const allTasks = Array.isArray(tasksRes?.data)
        ? tasksRes.data
        : Array.isArray(tasksRes)
          ? tasksRes
          : [];
      setEligibleTasks(
        allTasks.filter((t) => t.orderId?.spawnedJobOrderId || t.spawnedJobOrderId)
      );
      const allMachines = Array.isArray(machinesRes?.data)
        ? machinesRes.data
        : Array.isArray(machinesRes)
          ? machinesRes
          : [];
      setMachines(allMachines);
      if (existingRes) {
        const list = Array.isArray(existingRes)
          ? existingRes
          : existingRes?.data || existingRes?.requests || existingRes?.items || [];
        setExistingWorks(list);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load design tasks or machines');
    }
  };

  const handleSelectExistingWork = (origId) => {
    setSelectedOriginalId(origId);
    const orig = existingWorks.find((w) => (w._id || w.id) === origId);
    if (!orig) return;
    if (orig.designTaskId) {
      setSelectedTaskId(typeof orig.designTaskId === 'object' ? orig.designTaskId._id : orig.designTaskId);
    }
    if (Array.isArray(orig.machineAssignments) && orig.machineAssignments.length > 0) {
      setMachineAssignments(orig.machineAssignments.map((m) => ({ ...m })));
    }
    if (Array.isArray(orig.finishingChecklist)) {
      setFinishingChecklist([...orig.finishingChecklist]);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (activeTab === 'rework' && (!selectedOriginalId || !reworkReason.trim())) {
      setError('Please select an existing work and provide a reason for rework.');
      return;
    }
    const task = eligibleTasks.find((t) => t._id === selectedTaskId);
    if (!task || machineAssignments.length === 0) return;
    const jobOrderId = task.orderId?.spawnedJobOrderId || task.spawnedJobOrderId;
    setSubmitting(true);
    setError(null);
    try {
      await designService.sendToProduction(task._id, {
        jobOrderId: typeof jobOrderId === 'object' ? jobOrderId._id : jobOrderId,
        assignments: machineAssignments,
        finishingChecklist,
        workType: activeTab,
        ...(activeTab === 'rework'
          ? { originalRequestId: selectedOriginalId, reworkReason: reworkReason.trim() }
          : {})
      });
      setShowCreate(false);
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
      (r.productionRequestCode || '').toLowerCase().includes(q) ||
      (r.jobOrderNumber || r.jobOrderId?.jobOrderNumber || '').toLowerCase().includes(q) ||
      (r.requestTitle || r.title || r.requestNumber || '').toLowerCase().includes(q) ||
      (r.material || '').toLowerCase().includes(q) ||
      String(r._id || r.id).toLowerCase().includes(q);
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
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black shadow-lg shadow-[#00ced1]/20 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'rework'
              ? (isAmharic ? 'አዲስ ድጋሚ ስራ' : 'New Rework Request')
              : (isAmharic ? 'አዲስ የምርት ጥያቄ' : 'New Production Request')}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Work Type Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { key: 'new_production', label: isAmharic ? 'አዲስ ምርት (New Production)' : 'New Production' },
          { key: 'rework', label: isAmharic ? 'ድጋሚ ስራ (Rework)' : 'Rework' }
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#00ced1] text-slate-950 shadow-sm shadow-[#00ced1]/20'
                  : 'bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-[#00ced1]/50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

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
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {isAmharic ? 'የምርት ጥያቄዎችን በመጫን ላይ...' : 'Loading production requests...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {isAmharic ? 'ምንም የምርት ጥያቄ አልተገኘም።' : 'No production requests found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((req) => {
                  const reqId = req._id || req.id;
                  const dims = req.submittedDimensions?.finishedDimensions;
                  const measurement =
                    req.machineAssignments?.map((m) => m.measurement).filter(Boolean).join(', ') ||
                    (dims?.widthCm && dims?.heightCm ? `${dims.widthCm} × ${dims.heightCm} cm` : null) ||
                    (req.width && req.height ? `${req.width} × ${req.height} ${req.unit || 'cm'}` : null);
                  const materials =
                    req.machineAssignments?.map((m) => m.materials).filter(Boolean).join(', ') ||
                    req.material;
                  const qty = req.submittedDimensions?.quantityUnits || req.quantity || 1;
                  return (
                  <tr key={reqId} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#00ced1] font-mono">
                      <div>{req.productionRequestCode || `#${reqId}`}</div>
                      {(req.jobOrderNumber || req.jobOrderId?.jobOrderNumber) && (
                        <div className="text-[11px] text-slate-400">
                          {req.jobOrderNumber || req.jobOrderId?.jobOrderNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200">
                      {req.requestTitle || req.jobOrderId?.projectTitle || req.title || req.requestNumber || (isAmharic ? 'የምርት ስራ' : 'Production Work')}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      {measurement || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{qty}</td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{materials || '—'}</td>
                    <td className="py-3.5 px-4">
                      <select
                        value={req.status || 'submitted_to_shopfloor'}
                        onChange={(e) => handleStatusChange(reqId, e.target.value)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize border-0 cursor-pointer focus:ring-2 focus:ring-[#00ced1]/40 ${
                          STATUS_STYLE[req.status] || STATUS_STYLE.submitted_to_shopfloor
                        }`}
                      >
                        {PRODUCTION_REQUEST_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                            {s.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <EvidenceButton entityType="ProductionRequest" entityId={req._id || req.id} entityTitle={`Production Request — ${req.requestNumber || req.code || req._id}`} />
                        <button
                          type="button"
                          onClick={() => setSelectedRequest(req)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {isAmharic ? 'ዝርዝር' : 'Details'}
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

      {/* Details Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50 shrink-0">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedRequest.productionRequestCode || `#${selectedRequest._id || selectedRequest.id}`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedRequest.requestTitle || selectedRequest.jobOrderId?.projectTitle || selectedRequest.title || 'Production Request'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
                  <div className="text-[11px] text-slate-400 font-bold uppercase">Job Order</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedRequest.jobOrderNumber || selectedRequest.jobOrderId?.jobOrderNumber || '—'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
                  <div className="text-[11px] text-slate-400 font-bold uppercase">Work Type</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5 capitalize">
                    {(selectedRequest.workType || 'new_production').replace(/_/g, ' ')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
                  <div className="text-[11px] text-slate-400 font-bold uppercase">Status</div>
                  <div className="font-bold text-[#00ced1] mt-0.5 capitalize">
                    {(selectedRequest.status || 'pending').replace(/_/g, ' ')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
                  <div className="text-[11px] text-slate-400 font-bold uppercase">Target Date</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedRequest.scheduledTargetDate
                      ? new Date(selectedRequest.scheduledTargetDate).toLocaleDateString()
                      : '—'}
                  </div>
                </div>
              </div>

              {selectedRequest.reworkReason && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
                  <div className="text-[11px] font-bold uppercase mb-0.5">Reason for Rework</div>
                  <div>{selectedRequest.reworkReason}</div>
                </div>
              )}

              {Array.isArray(selectedRequest.machineAssignments) && selectedRequest.machineAssignments.length > 0 && (
                <div className="space-y-3">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Machine Assignments ({selectedRequest.machineAssignments.length})
                  </div>
                  {selectedRequest.machineAssignments.map((m, idx) => (
                    <div
                      key={m.machineId || idx}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="font-black text-slate-900 dark:text-white">
                        {m.machineName || 'Machine'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-slate-600 dark:text-slate-300">
                        <div><span className="text-slate-400">Measurement:</span> {m.measurement || '—'}</div>
                        <div><span className="text-slate-400">Coloring:</span> {m.coloring || '—'}</div>
                        <div><span className="text-slate-400">Materials:</span> {m.materials || '—'}</div>
                      </div>
                      {m.specification && (
                        <div className="text-slate-600 dark:text-slate-300">
                          <span className="text-slate-400">Specification:</span> {m.specification}
                        </div>
                      )}
                      {m.assignedFileUrl && (
                        <div>
                          <a
                            href={m.assignedFileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#00ced1] font-bold hover:underline"
                          >
                            View Assigned File
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(selectedRequest.finishingChecklist) && selectedRequest.finishingChecklist.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-400 mb-2">
                    Finishing Checklist
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedRequest.finishingChecklist.map((item, idx) => (
                      <span
                        key={`${item}-${idx}`}
                        className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] font-bold"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50 shrink-0">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {activeTab === 'rework'
                  ? (isAmharic ? 'አዲስ ድጋሚ ስራ ጥያቄ' : 'New Rework Request')
                  : (isAmharic ? 'አዲስ የምርት ጥያቄ' : 'New Production Request')}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              {activeTab === 'rework' && (
                <div className="space-y-4 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                      Select Existing Work *
                    </label>
                    <select
                      value={selectedOriginalId}
                      onChange={(e) => handleSelectExistingWork(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                      required
                    >
                      <option value="">Select existing production work...</option>
                      {existingWorks.map((w) => (
                        <option key={w._id || w.id} value={w._id || w.id}>
                          {w.productionRequestCode || `#${w._id || w.id}`} — {w.requestTitle || w.jobOrderId?.projectTitle || 'Production Work'}
                          {w.jobOrderNumber ? ` (${w.jobOrderNumber})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                      Reason for Rework *
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={reworkReason}
                      onChange={(e) => setReworkReason(e.target.value)}
                      placeholder="Explain why this work needs to be reworked..."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                    />
                  </div>
                </div>
              )}

              <SendToProductionForm
                machines={machines}
                machineAssignments={machineAssignments}
                setMachineAssignments={setMachineAssignments}
                finishingChecklist={finishingChecklist}
                setFinishingChecklist={setFinishingChecklist}
                eligibleTasks={eligibleTasks}
                selectedTaskId={selectedTaskId}
                onSelectTask={setSelectedTaskId}
                submitting={submitting}
                submitLabel={
                  activeTab === 'rework'
                    ? (isAmharic ? 'ድጋሚ ስራ ፍጠር' : 'Create Rework Request')
                    : (isAmharic ? 'የምርት ጥያቄ ፍጠር' : 'Create Production Request')
                }
                onSubmit={handleCreate}
                onCancel={() => setShowCreate(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
