import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Trash2,
  CheckSquare,
  RefreshCw,
  Wrench,
  Save,
  X,
  Paperclip
} from 'lucide-react';
import {
  creativeService,
  CREATIVE_FABRICATION_METHODS,
  CREATIVE_FABRICATION_STATUSES,
  CREATIVE_OPERATION_CATEGORIES,
  CREATIVE_TASK_STATUSES,
  CREATIVE_UNIT_TYPES,
  CREATIVE_MACHINE_TYPES,
  formatEnumLabel
} from '../../services/creativeService';
import machineService from '../../services/machineService';
import { employeeService } from '../../services/hrService';
import { inventoryService } from '../../services/inventoryService';
import { useAuth } from '../../context/AuthContext';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import {
  hasAnyRole,
  CREATIVE_MAKER_ROLES,
  CREATIVE_REVIEW_ROLES,
  getEmployeeFullName
} from '../../utils/rbac';
import {
  CreativeDialog,
  CreativeReviewModal,
  CreativeStatusBadge,
  CreativePagination
} from './components/CreativeShared';

const EMPTY_FAB_FORM = {
  prototypeId: '',
  method: 'in_house',
  machines: [],
  tasks: []
};

export default function CreativeFabricationsPage() {
  const { user } = useAuth();
  const canMake = hasAnyRole(user, CREATIVE_MAKER_ROLES);
  const canReview = hasAnyRole(user, CREATIVE_REVIEW_ROLES);

  const [fabrications, setFabrications] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [page, setPage] = useState(1);

  const [prototypes, setPrototypes] = useState([]);
  const [machines, setMachines] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [stockItems, setStockItems] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FAB_FORM);
  const [saving, setSaving] = useState(false);

  const [detailFab, setDetailFab] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [newTask, setNewTask] = useState({
    title: '',
    operationCategory: 'machining',
    assignedEmployeeId: '',
    machineId: '',
    plannedHours: 1,
    deadline: ''
  });
  const [usageRows, setUsageRows] = useState([]);
  const [reviewTarget, setReviewTarget] = useState(null);

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'CreativeProductFabrication',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (fabrication) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'CreativeProductFabrication',
      entityId: fabrication._id,
      entityTitle: `${fabrication.fabricationNo || 'Fabrication'}${fabrication.ideaId?.productName ? ` — ${fabrication.ideaId.productName}` : ''}`
    });
  };

  const loadFabrications = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await creativeService.fabrications.list({
        page,
        limit: 15,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(methodFilter ? { method: methodFilter } : {})
      });
      setFabrications(res?.data || []);
      setMeta(res?.meta || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load fabrications');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, methodFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadFabrications();
    });
    return () => {
      active = false;
    };
  }, [loadFabrications]);

  const loadLookups = async () => {
    try {
      const [pRes, mRes, eRes, sRes] = await Promise.all([
        creativeService.prototypes.list({ limit: 100 }).catch(() => ({ data: [] })),
        machineService.getMachines({ limit: 100 }).catch(() => ({ data: [] })),
        employeeService.getEmployees({ limit: 100 }).catch(() => ({ data: [] })),
        inventoryService.getStockItems({ limit: 100 }).catch(() => ({ data: [] }))
      ]);
      setPrototypes(
        (pRes?.data || []).filter((p) => ['approved', 'in_fabrication'].includes(p.status))
      );
      setMachines(Array.isArray(mRes?.data) ? mRes.data : mRes?.machines || []);
      setEmployees(Array.isArray(eRes?.data) ? eRes.data : eRes?.employees || []);
      setStockItems(Array.isArray(sRes?.data) ? sRes.data : sRes?.items || []);
    } catch {
      // Optional lookups
    }
  };

  const openCreate = () => {
    setForm(EMPTY_FAB_FORM);
    loadLookups();
    setFormOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        prototypeId: form.prototypeId,
        method: form.method,
        machines: form.machines.filter((m) => m.machineId || m.machineType),
        tasks: form.tasks
          .filter((t) => t.title.trim())
          .map((t) => ({
            title: t.title.trim(),
            operationCategory: t.operationCategory,
            assignedEmployeeId: t.assignedEmployeeId || null,
            machineId: t.machineId || null,
            plannedHours: Number(t.plannedHours) || 0,
            deadline: t.deadline || undefined
          }))
      };
      const res = await creativeService.fabrications.create(payload);
      setFeedback(`Fabrication ${res?.data?.fabricationNo || ''} created.`);
      setFormOpen(false);
      await loadFabrications();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.errors?.join(', ') || 'Failed to create fabrication');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (fab) => {
    setActiveTab('tasks');
    loadLookups();
    try {
      const res = await creativeService.fabrications.get(fab._id);
      const full = res?.data || fab;
      setDetailFab(full);
      setUsageRows(
        (full.usages || []).map((u) => ({
          stockItemId: u.stockItemId?._id || u.stockItemId || '',
          materialName: u.materialName || '',
          unit: u.unit || 'pcs',
          issuedQuantity: u.issuedQuantity ?? 0,
          returnedUnusedQuantity: u.returnedUnusedQuantity ?? 0,
          goodProductUsage: u.goodProductUsage ?? 0,
          wasteQuantity: u.wasteQuantity ?? 0,
          otherUsage: u.otherUsage ?? 0,
          actualUnitCost: u.actualUnitCost ?? 0
        }))
      );
    } catch {
      setDetailFab(fab);
    }
  };

  const handleStatusChange = async (status) => {
    if (!detailFab) return;
    try {
      const res = await creativeService.fabrications.updateStatus(detailFab._id, status);
      setDetailFab(res?.data || detailFab);
      setFeedback(`Status updated to ${status}.`);
      await loadFabrications();
    } catch (err) {
      setError(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!detailFab || !newTask.title.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await creativeService.fabrications.addTask(detailFab._id, {
        ...newTask,
        title: newTask.title.trim(),
        assignedEmployeeId: newTask.assignedEmployeeId || null,
        machineId: newTask.machineId || null,
        plannedHours: Number(newTask.plannedHours) || 0,
        deadline: newTask.deadline || undefined
      });
      setDetailFab(res?.data || detailFab);
      setNewTask({
        title: '',
        operationCategory: 'machining',
        assignedEmployeeId: '',
        machineId: '',
        plannedHours: 1,
        deadline: ''
      });
      await loadFabrications();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add task');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTask = async (taskId, patch) => {
    if (!detailFab) return;
    setError('');
    try {
      const res = await creativeService.fabrications.updateTask(detailFab._id, taskId, patch);
      setDetailFab(res?.data || detailFab);
      setFeedback('Task updated.');
      await loadFabrications();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update task');
    }
  };

  const handleSaveUsages = async () => {
    if (!detailFab) return;
    setSaving(true);
    setError('');
    try {
      const clean = usageRows
        .filter((u) => u.materialName.trim())
        .map((u) => ({
          stockItemId: u.stockItemId || null,
          materialName: u.materialName.trim(),
          unit: u.unit,
          issuedQuantity: Number(u.issuedQuantity) || 0,
          returnedUnusedQuantity: Number(u.returnedUnusedQuantity) || 0,
          goodProductUsage: Number(u.goodProductUsage) || 0,
          wasteQuantity: Number(u.wasteQuantity) || 0,
          otherUsage: Number(u.otherUsage) || 0,
          actualUnitCost: Number(u.actualUnitCost) || 0
        }));
      const res = await creativeService.fabrications.upsertUsages(detailFab._id, clean);
      setDetailFab(res?.data || detailFab);
      setFeedback('Material usages saved.');
      await loadFabrications();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save material usages');
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async ({ status, reviewSummary }) => {
    if (!reviewTarget) return;
    setSaving(true);
    setError('');
    try {
      const res = await creativeService.fabrications.review(reviewTarget._id, { status, reviewSummary });
      if (detailFab && detailFab._id === reviewTarget._id) {
        setDetailFab(res?.data || detailFab);
      }
      setFeedback(`Fabrication ${reviewTarget.fabricationNo} reviewed as ${status}.`);
      setReviewTarget(null);
      await loadFabrications();
    } catch (err) {
      setError(err.response?.data?.message || 'Review failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (f) => {
    if (!window.confirm(`Delete fabrication ${f.fabricationNo}?`)) return;
    setError('');
    try {
      await creativeService.fabrications.remove(f._id);
      setFeedback(`Fabrication ${f.fabricationNo} deleted.`);
      await loadFabrications();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete fabrication');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Creative Product Fabrications</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track prototype fabrication runs, workshop machines, employee tasks, and material usages
          </p>
        </div>
        {canMake && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Fabrication Run</span>
          </button>
        )}
      </div>

      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadFabrications();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800"
        >
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search fabrications"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search fabrication #..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238] text-xs"
            />
          </div>
          <select
            aria-label="Filter by method"
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238] text-xs font-semibold"
          >
            <option value="">All Methods</option>
            {CREATIVE_FABRICATION_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238] text-xs font-semibold"
            >
              <option value="">All Statuses</option>
              {CREATIVE_FABRICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatEnumLabel(s)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadFabrications}
              aria-label="Refresh fabrications"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </form>
      </search>

      {(error || feedback) && (
        <div
          role="status"
          aria-live="polite"
          className={`p-3 rounded-xl text-xs font-semibold border ${
            error
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {error || feedback}
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div tabIndex={0} role="region" aria-labelledby="creative-fabrications-caption" className="overflow-x-auto max-h-[65vh]">
          <table className="w-full text-left border-collapse text-xs">
            <caption id="creative-fabrications-caption" className="sr-only">
              Creative Product Fabrications Registry
            </caption>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#111c30] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-bold">Fabrication #</th>
                <th className="px-4 py-3 font-bold">Prototype &amp; Ver</th>
                <th className="px-4 py-3 font-bold">Method</th>
                <th className="px-4 py-3 font-bold">Machines</th>
                <th className="px-4 py-3 font-bold">Tasks</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading fabrications...
                  </td>
                </tr>
              ) : fabrications.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No fabrication runs found. Approve a prototype first.
                  </td>
                </tr>
              ) : (
                fabrications.map((f) => (
                  <tr key={f._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <th scope="row" className="px-4 py-3 font-black text-[#008182] dark:text-[#00ced1] whitespace-nowrap">
                      {f.fabricationNo}
                    </th>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {f.prototypeId?.prototypeNo || '—'} (Run v{f.versionNo})
                      </div>
                      <div className="text-[11px] text-slate-400">{f.ideaId?.productName || ''}</div>
                    </td>
                    <td className="px-4 py-3 capitalize">{formatEnumLabel(f.method)}</td>
                    <td className="px-4 py-3">{(f.machines || []).length} machine(s)</td>
                    <td className="px-4 py-3">{(f.tasks || []).length} task(s)</td>
                    <td className="px-4 py-3">
                      <CreativeStatusBadge value={f.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(f)}
                          title="Manage Tasks & Usages"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEvidence(f)}
                          title="Evidence & Notes"
                          aria-label="Evidence & Notes"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        {canReview && (
                          <button
                            type="button"
                            onClick={() => setReviewTarget(f)}
                            title="Review Fabrication"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-emerald-500 cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canMake && (
                          <button
                            type="button"
                            onClick={() => handleDelete(f)}
                            title="Delete Fabrication"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      <CreativePagination meta={meta} onPageChange={setPage} />

      {/* Create Fabrication Modal */}
      <CreativeDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="New Fabrication Run"
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="fab-proto" className="block text-xs font-bold mb-1">
                Approved Prototype <span className="text-rose-500">*</span>
              </label>
              <select
                id="fab-proto"
                required
                value={form.prototypeId}
                onChange={(e) => setForm({ ...form, prototypeId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              >
                <option value="">Select approved prototype...</option>
                {prototypes.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.prototypeNo} — {p.ideaId?.productName || p.designId?.title || ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fab-method" className="block text-xs font-bold mb-1">
                Method
              </label>
              <select
                id="fab-method"
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              >
                {CREATIVE_FABRICATION_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Machines */}
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Machines</span>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    machines: [...p.machines, { machineId: '', machineType: '3d_printing', machineName: '' }]
                  }))
                }
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#00ced1] cursor-pointer"
              >
                + Add Machine
              </button>
            </div>
            {form.machines.map((m, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <select
                  value={m.machineId}
                  onChange={(e) => {
                    const dbM = machines.find((x) => x._id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      machines: p.machines.map((row, i) =>
                        i === idx
                          ? {
                              ...row,
                              machineId: e.target.value,
                              ...(dbM ? { machineType: dbM.machineType, machineName: dbM.machineName } : {})
                            }
                          : row
                      )
                    }));
                  }}
                  className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  <option value="">External / Unregistered</option>
                  {machines.map((dbM) => (
                    <option key={dbM._id} value={dbM._id}>
                      {dbM.machineCode} — {dbM.machineName}
                    </option>
                  ))}
                </select>
                <select
                  value={m.machineType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      machines: p.machines.map((row, i) =>
                        i === idx ? { ...row, machineType: e.target.value } : row
                      )
                    }))
                  }
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  {CREATIVE_MACHINE_TYPES.map((mt) => (
                    <option key={mt} value={mt}>
                      {formatEnumLabel(mt)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Machine label"
                  value={m.machineName}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      machines: p.machines.map((row, i) =>
                        i === idx ? { ...row, machineName: e.target.value } : row
                      )
                    }))
                  }
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({ ...p, machines: p.machines.filter((_, i) => i !== idx) }))
                  }
                  className="sm:col-span-1 p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Initial Tasks */}
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Initial Tasks (Machining, Assembly, Testing)</span>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    tasks: [
                      ...p.tasks,
                      {
                        title: '',
                        operationCategory: 'machining',
                        assignedEmployeeId: '',
                        machineId: '',
                        plannedHours: 2,
                        deadline: ''
                      }
                    ]
                  }))
                }
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#00ced1] cursor-pointer"
              >
                + Add Task
              </button>
            </div>
            {form.tasks.map((t, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Task title *"
                  value={t.title}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      tasks: p.tasks.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r))
                    }))
                  }
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <select
                  value={t.operationCategory}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      tasks: p.tasks.map((r, i) =>
                        i === idx ? { ...r, operationCategory: e.target.value } : r
                      )
                    }))
                  }
                  className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  {CREATIVE_OPERATION_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  value={t.assignedEmployeeId}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      tasks: p.tasks.map((r, i) =>
                        i === idx ? { ...r, assignedEmployeeId: e.target.value } : r
                      )
                    }))
                  }
                  className="sm:col-span-3 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {getEmployeeFullName(emp)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="Hrs"
                  value={t.plannedHours}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      tasks: p.tasks.map((r, i) =>
                        i === idx ? { ...r, plannedHours: e.target.value } : r
                      )
                    }))
                  }
                  className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({ ...p, tasks: p.tasks.filter((_, i) => i !== idx) }))
                  }
                  className="sm:col-span-1 p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Fabrication'}
            </button>
          </div>
        </form>
      </CreativeDialog>

      {/* Detail & Execution Modal */}
      <CreativeDialog
        open={Boolean(detailFab)}
        onClose={() => setDetailFab(null)}
        title={detailFab ? `${detailFab.fabricationNo} — Run v${detailFab.versionNo}` : ''}
        maxWidth="max-w-5xl"
      >
        {detailFab && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CreativeStatusBadge value={detailFab.status} />
                <span className="font-semibold">
                  Prototype: {detailFab.prototypeId?.prototypeNo || '—'}
                </span>
                <span className="capitalize font-semibold">
                  Method: {formatEnumLabel(detailFab.method)}
                </span>
              </div>
              {canMake && (
                <select
                  aria-label="Update fabrication status"
                  value={detailFab.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs font-bold"
                >
                  {CREATIVE_FABRICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatEnumLabel(s)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Sub-tabs */}
            <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <button
                type="button"
                onClick={() => setActiveTab('tasks')}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  activeTab === 'tasks'
                    ? 'bg-[#00ced1] text-slate-950'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Tasks ({(detailFab.tasks || []).length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('usages')}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  activeTab === 'usages'
                    ? 'bg-[#00ced1] text-slate-950'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Material Usages ({(detailFab.usages || []).length})
              </button>
            </div>

            {activeTab === 'tasks' && (
              <div className="space-y-3">
                {canMake && (
                  <form
                    onSubmit={handleAddTask}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800"
                  >
                    <input
                      type="text"
                      required
                      placeholder="New task title..."
                      value={newTask.title}
                      onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                      className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                    />
                    <select
                      value={newTask.operationCategory}
                      onChange={(e) => setNewTask({ ...newTask, operationCategory: e.target.value })}
                      className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                    >
                      {CREATIVE_OPERATION_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newTask.assignedEmployeeId}
                      onChange={(e) => setNewTask({ ...newTask, assignedEmployeeId: e.target.value })}
                      className="sm:col-span-3 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                    >
                      <option value="">Assign employee...</option>
                      {employees.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {getEmployeeFullName(emp)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={newTask.plannedHours}
                      onChange={(e) => setNewTask({ ...newTask, plannedHours: e.target.value })}
                      className="sm:col-span-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </form>
                )}

                <div className="space-y-2">
                  {(detailFab.tasks || []).length === 0 ? (
                    <p className="text-slate-400">No tasks recorded yet.</p>
                  ) : (
                    detailFab.tasks.map((t) => (
                      <div
                        key={t._id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800"
                      >
                        <div className="min-w-[200px]">
                          <div className="font-bold text-slate-900 dark:text-white">{t.title}</div>
                          <div className="text-[11px] text-slate-400 capitalize">
                            {formatEnumLabel(t.operationCategory)} ·{' '}
                            {t.assignedEmployeeId ? getEmployeeFullName(t.assignedEmployeeId) : 'Unassigned'} ·
                            Planned: {t.plannedHours}h · Actual: {t.actualHours}h
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CreativeStatusBadge value={t.status} />
                          <select
                            aria-label={`Task status for ${t.title}`}
                            value={t.status}
                            onChange={(e) => handleUpdateTask(t._id, { status: e.target.value })}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                          >
                            {CREATIVE_TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {formatEnumLabel(s)}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            defaultValue={t.actualHours}
                            aria-label={`Actual hours for ${t.title}`}
                            onBlur={(e) => {
                              const val = Number(e.target.value);
                              if (!Number.isNaN(val) && val !== t.actualHours) {
                                handleUpdateTask(t._id, { actualHours: val });
                              }
                            }}
                            className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                            title="Actual hours (saves on blur)"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'usages' && (
              <div className="space-y-3">
                {canMake && (
                  <div className="flex justify-between items-center">
                    <button
                      type="button"
                      onClick={() =>
                        setUsageRows((r) => [
                          ...r,
                          {
                            stockItemId: '',
                            materialName: '',
                            unit: 'pcs',
                            issuedQuantity: 0,
                            returnedUnusedQuantity: 0,
                            goodProductUsage: 0,
                            wasteQuantity: 0,
                            otherUsage: 0,
                            actualUnitCost: 0
                          }
                        ])
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:border-[#00ced1] cursor-pointer"
                    >
                      + Add Usage Row
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveUsages}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Usages</span>
                    </button>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-[#111c30] text-[10px] uppercase text-slate-400">
                      <tr>
                        <th className="px-2.5 py-2">Material</th>
                        <th className="px-2.5 py-2">Unit</th>
                        <th className="px-2.5 py-2">Issued</th>
                        <th className="px-2.5 py-2">Returned</th>
                        <th className="px-2.5 py-2">Good Use</th>
                        <th className="px-2.5 py-2">Waste</th>
                        <th className="px-2.5 py-2">Other</th>
                        <th className="px-2.5 py-2">Unit Cost</th>
                        {canMake && <th className="px-2.5 py-2"></th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {usageRows.map((u, idx) => (
                        <tr key={idx}>
                          <td className="px-2 py-1.5 min-w-[160px]">
                            <select
                              disabled={!canMake}
                              value={u.stockItemId}
                              onChange={(e) => {
                                const si = stockItems.find((x) => x._id === e.target.value);
                                setUsageRows((rows) =>
                                  rows.map((r, i) =>
                                    i === idx
                                      ? {
                                          ...r,
                                          stockItemId: e.target.value,
                                          ...(si
                                            ? {
                                                materialName: si.name,
                                                unit: si.unit || 'pcs',
                                                actualUnitCost: si.averageUnitCost || si.unitCost || 0
                                              }
                                            : {})
                                        }
                                      : r
                                  )
                                );
                              }}
                              className="w-full mb-1 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-[11px]"
                            >
                              <option value="">Custom</option>
                              {stockItems.map((si) => (
                                <option key={si._id} value={si._id}>
                                  {si.code} — {si.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              disabled={!canMake}
                              value={u.materialName}
                              onChange={(e) =>
                                setUsageRows((rows) =>
                                  rows.map((r, i) =>
                                    i === idx ? { ...r, materialName: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="Material name"
                              className="w-full px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <select
                              disabled={!canMake}
                              value={u.unit}
                              onChange={(e) =>
                                setUsageRows((rows) =>
                                  rows.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r))
                                )
                              }
                              className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                            >
                              {CREATIVE_UNIT_TYPES.map((un) => (
                                <option key={un} value={un}>
                                  {un}
                                </option>
                              ))}
                            </select>
                          </td>
                          {[
                            'issuedQuantity',
                            'returnedUnusedQuantity',
                            'goodProductUsage',
                            'wasteQuantity',
                            'otherUsage',
                            'actualUnitCost'
                          ].map((numField) => (
                            <td key={numField} className="px-1.5 py-1.5">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                disabled={!canMake}
                                value={u[numField]}
                                onChange={(e) =>
                                  setUsageRows((rows) =>
                                    rows.map((r, i) =>
                                      i === idx ? { ...r, [numField]: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-16 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                              />
                            </td>
                          ))}
                          {canMake && (
                            <td className="px-2 py-1.5">
                              <button
                                type="button"
                                onClick={() => setUsageRows((rows) => rows.filter((_, i) => i !== idx))}
                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </CreativeDialog>

      <CreativeReviewModal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={reviewTarget ? `Review Fabrication ${reviewTarget.fabricationNo}` : 'Review Fabrication'}
        options={[
          { value: 'completed', label: 'Completed' },
          { value: 'testing', label: 'Testing' },
          { value: 'rework', label: 'Rework' },
          { value: 'hold', label: 'Hold' },
          { value: 'cancelled', label: 'Cancelled' }
        ]}
        submitting={saving}
        onSubmit={handleReview}
      />

      {/* Universal Evidence & Notes Drawer */}
      <EvidenceDrawer
        isOpen={evidenceDrawer.isOpen}
        onClose={() => setEvidenceDrawer((prev) => ({ ...prev, isOpen: false }))}
        entityType={evidenceDrawer.entityType}
        entityId={evidenceDrawer.entityId}
        entityTitle={evidenceDrawer.entityTitle}
      />
    </div>
  );
}
