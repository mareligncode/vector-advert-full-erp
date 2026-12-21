import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Upload,
  CheckSquare,
  ExternalLink,
  RefreshCw,
  X,
  Paperclip
} from 'lucide-react';
import {
  creativeService,
  CREATIVE_DESIGN_TYPES,
  CREATIVE_DESIGN_SOFTWARE,
  CREATIVE_DESIGN_STATUSES,
  CREATIVE_DIMENSION_UNITS,
  resolveCreativeFileUrl,
  formatCreativeDate,
  formatEnumLabel
} from '../../services/creativeService';
import { inventoryService } from '../../services/inventoryService';
import { employeeService } from '../../services/hrService';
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
  CreativeFileListEditor,
  CreativeStatusBadge,
  CreativePagination
} from './components/CreativeShared';

const EMPTY_DESIGN_FORM = {
  ideaId: '',
  title: '',
  description: '',
  assignedDesignerId: '',
  type: [],
  designSoftware: [],
  dueDate: '',
  status: 'draft',
  dimensions: {
    isApplicable: true,
    naReason: '',
    unit: 'centimeter',
    length: '',
    width: '',
    height: ''
  },
  materials: [],
  finishingChecklists: [],
  technicalRequirementsText: ''
};

export default function CreativeDesignsPage() {
  const { user } = useAuth();
  const canMake = hasAnyRole(user, CREATIVE_MAKER_ROLES);
  const canReview = hasAnyRole(user, CREATIVE_REVIEW_ROLES);

  const [designs, setDesigns] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [approvedIdeas, setApprovedIdeas] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [stockItems, setStockItems] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDesign, setEditingDesign] = useState(null);
  const [form, setForm] = useState(EMPTY_DESIGN_FORM);
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const [detailDesign, setDetailDesign] = useState(null);
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [versionForm, setVersionForm] = useState({
    sourceFiles: [],
    previewFiles: [],
    machineReadyFiles: []
  });
  const [reviewVersionTarget, setReviewVersionTarget] = useState(null);

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'CreativeProductDesign',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (design) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'CreativeProductDesign',
      entityId: design._id,
      entityTitle: `${design.designNo || 'Design'} — ${design.title || 'Product Design'}`
    });
  };

  const loadDesigns = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await creativeService.designs.list({
        page,
        limit: 15,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {})
      });
      setDesigns(res?.data || []);
      setMeta(res?.meta || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load designs');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadDesigns();
    });
    return () => {
      active = false;
    };
  }, [loadDesigns]);

  const loadLookups = async () => {
    try {
      const [ideaRes, empRes, itemRes] = await Promise.all([
        creativeService.ideas.list({ status: 'approved', limit: 100 }).catch(() => ({ data: [] })),
        employeeService.getEmployees({ limit: 100 }).catch(() => ({ data: [] })),
        inventoryService.getStockItems({ limit: 100 }).catch(() => ({ data: [] }))
      ]);
      setApprovedIdeas(ideaRes?.data || []);
      setEmployees(Array.isArray(empRes?.data) ? empRes.data : empRes?.employees || []);
      setStockItems(Array.isArray(itemRes?.data) ? itemRes.data : itemRes?.items || []);
    } catch {
      // Optional lookups
    }
  };

  const openCreate = () => {
    setEditingDesign(null);
    setForm(EMPTY_DESIGN_FORM);
    setNewChecklistTitle('');
    loadLookups();
    setFormOpen(true);
  };

  const openEdit = (d) => {
    setEditingDesign(d);
    setForm({
      ideaId: d.ideaId?._id || d.ideaId || '',
      title: d.title || '',
      description: d.description || '',
      assignedDesignerId: d.assignedDesignerId?._id || d.assignedDesignerId || '',
      type: d.type || [],
      designSoftware: d.designSoftware || [],
      dueDate: d.dueDate ? String(d.dueDate).slice(0, 10) : '',
      status: d.status || 'draft',
      dimensions: {
        isApplicable: d.dimensions?.isApplicable !== false,
        naReason: d.dimensions?.naReason || '',
        unit: d.dimensions?.unit || 'centimeter',
        length: d.dimensions?.length ?? '',
        width: d.dimensions?.width ?? '',
        height: d.dimensions?.height ?? ''
      },
      materials: (d.materials || []).map((m) => ({
        stockItemId: m.stockItemId?._id || m.stockItemId || '',
        materialName: m.materialName || '',
        notes: m.notes || ''
      })),
      finishingChecklists: (d.finishingChecklists || []).map((c) => ({
        title: c.title,
        isChecked: Boolean(c.isChecked)
      })),
      technicalRequirementsText: (d.technicalRequirements || []).join('\n')
    });
    loadLookups();
    setFormOpen(true);
  };

  const toggleMulti = (field, val) => {
    setForm((prev) => {
      const exists = prev[field].includes(val);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== val) : [...prev[field], val]
      };
    });
  };

  const addMaterialRow = () => {
    setForm((prev) => ({
      ...prev,
      materials: [...prev.materials, { stockItemId: '', materialName: '', notes: '' }]
    }));
  };

  const updateMaterialRow = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      materials: prev.materials.map((m, i) => (i === idx ? { ...m, ...patch } : m))
    }));
  };

  const addChecklistRow = () => {
    if (!newChecklistTitle.trim()) return;
    setForm((prev) => ({
      ...prev,
      finishingChecklists: [
        ...prev.finishingChecklists,
        { title: newChecklistTitle.trim(), isChecked: false }
      ]
    }));
    setNewChecklistTitle('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        ...(editingDesign ? {} : { ideaId: form.ideaId }),
        title: form.title.trim(),
        description: form.description,
        assignedDesignerId: form.assignedDesignerId || null,
        type: form.type,
        designSoftware: form.designSoftware,
        dueDate: form.dueDate || undefined,
        status: form.status,
        dimensions: form.dimensions.isApplicable
          ? {
              isApplicable: true,
              unit: form.dimensions.unit,
              length: form.dimensions.length !== '' ? Number(form.dimensions.length) : undefined,
              width: form.dimensions.width !== '' ? Number(form.dimensions.width) : undefined,
              height: form.dimensions.height !== '' ? Number(form.dimensions.height) : undefined
            }
          : {
              isApplicable: false,
              naReason: form.dimensions.naReason.trim()
            },
        materials: form.materials
          .filter((m) => m.materialName.trim())
          .map((m) => ({
            stockItemId: m.stockItemId || null,
            materialName: m.materialName.trim(),
            notes: m.notes
          })),
        finishingChecklists: form.finishingChecklists,
        technicalRequirements: form.technicalRequirementsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
      };

      if (editingDesign) {
        await creativeService.designs.update(editingDesign._id, payload);
        setFeedback(`Design ${editingDesign.designNo} updated.`);
      } else {
        const res = await creativeService.designs.create(payload);
        setFeedback(`Design ${res?.data?.designNo || ''} created.`);
      }
      setFormOpen(false);
      await loadDesigns();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.errors?.join(', ') || 'Failed to save design');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (design) => {
    try {
      const res = await creativeService.designs.get(design._id);
      setDetailDesign(res?.data || design);
    } catch {
      setDetailDesign(design);
    }
  };

  const handleChecklistToggle = async (checklist) => {
    if (!detailDesign) return;
    try {
      const res = await creativeService.designs.toggleChecklist(
        detailDesign._id,
        checklist._id,
        !checklist.isChecked
      );
      setDetailDesign(res?.data || detailDesign);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle checklist');
    }
  };

  const handleAddVersion = async (e) => {
    e.preventDefault();
    if (!detailDesign) return;
    setSaving(true);
    setError('');
    try {
      const res = await creativeService.designs.addVersion(detailDesign._id, versionForm);
      setDetailDesign(res?.data || detailDesign);
      setVersionModalOpen(false);
      setVersionForm({ sourceFiles: [], previewFiles: [], machineReadyFiles: [] });
      setFeedback('Design version submitted for review.');
      await loadDesigns();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.errors?.join(', ') || 'Failed to add version');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewVersion = async ({ status, reviewSummary }) => {
    if (!detailDesign || !reviewVersionTarget) return;
    setSaving(true);
    setError('');
    try {
      const res = await creativeService.designs.reviewVersion(
        detailDesign._id,
        reviewVersionTarget.versionNo,
        { status, reviewSummary }
      );
      setDetailDesign(res?.data || detailDesign);
      setReviewVersionTarget(null);
      setFeedback(`Version ${reviewVersionTarget.versionNo} marked as ${status}.`);
      await loadDesigns();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to review design version');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (d) => {
    if (!window.confirm(`Delete design ${d.designNo}?`)) return;
    setError('');
    try {
      await creativeService.designs.remove(d._id);
      setFeedback(`Design ${d.designNo} deleted.`);
      await loadDesigns();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete design');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Creative Product Designs</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            CAD/graphic engineering, dimensions, checklists, and versioned source/preview/machine-ready files
          </p>
        </div>
        {canMake && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Design</span>
          </button>
        )}
      </div>

      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadDesigns();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800"
        >
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search designs"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search design #, title, description..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238] text-xs"
            />
          </div>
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
              {CREATIVE_DESIGN_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatEnumLabel(s)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadDesigns}
              aria-label="Refresh designs"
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
        <div tabIndex={0} role="region" aria-labelledby="creative-designs-caption" className="overflow-x-auto max-h-[65vh]">
          <table className="w-full text-left border-collapse text-xs">
            <caption id="creative-designs-caption" className="sr-only">
              Creative Product Designs Registry
            </caption>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#111c30] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-bold">Design #</th>
                <th className="px-4 py-3 font-bold">Title &amp; Idea</th>
                <th className="px-4 py-3 font-bold">Designer</th>
                <th className="px-4 py-3 font-bold">Versions</th>
                <th className="px-4 py-3 font-bold">Due Date</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading designs...
                  </td>
                </tr>
              ) : designs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No designs found. Approve an idea first, then create a design.
                  </td>
                </tr>
              ) : (
                designs.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <th scope="row" className="px-4 py-3 font-black text-[#008182] dark:text-[#00ced1] whitespace-nowrap">
                      {d.designNo}
                    </th>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{d.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {d.ideaId?.ideaNo ? `${d.ideaId.ideaNo} · ${d.ideaId.productName}` : '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {d.assignedDesignerId ? getEmployeeFullName(d.assignedDesignerId) : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold">
                      {(d.versions || []).length} version(s)
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatCreativeDate(d.dueDate)}</td>
                    <td className="px-4 py-3">
                      <CreativeStatusBadge value={d.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(d)}
                          title="Inspect & Manage Versions"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEvidence(d)}
                          title="Evidence & Notes"
                          aria-label="Evidence & Notes"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        {canMake && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(d)}
                              title="Edit Design"
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-sky-500 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(d)}
                              title="Delete Design"
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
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

      {/* Create / Edit Design Modal */}
      <CreativeDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingDesign ? `Edit ${editingDesign.designNo}` : 'New Creative Product Design'}
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!editingDesign && (
              <div className="sm:col-span-2">
                <label htmlFor="design-idea" className="block text-xs font-bold mb-1">
                  Approved Product Idea <span className="text-rose-500">*</span>
                </label>
                <select
                  id="design-idea"
                  required
                  value={form.ideaId}
                  onChange={(e) => setForm({ ...form, ideaId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  <option value="">Select an approved idea...</option>
                  {approvedIdeas.map((idea) => (
                    <option key={idea._id} value={idea._id}>
                      {idea.ideaNo} — {idea.productName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label htmlFor="design-title" className="block text-xs font-bold mb-1">
                Design Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="design-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>

            <div>
              <label htmlFor="design-designer" className="block text-xs font-bold mb-1">
                Assigned Designer
              </label>
              <select
                id="design-designer"
                value={form.assignedDesignerId}
                onChange={(e) => setForm({ ...form, assignedDesignerId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {getEmployeeFullName(emp)} ({emp.employeeNumber})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="design-due" className="block text-xs font-bold mb-1">
                  Due Date
                </label>
                <input
                  id="design-due"
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
              </div>
              <div>
                <label htmlFor="design-status" className="block text-xs font-bold mb-1">
                  Status
                </label>
                <select
                  id="design-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  {CREATIVE_DESIGN_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatEnumLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="design-desc" className="block text-xs font-bold mb-1">
              Description
            </label>
            <textarea
              id="design-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
            />
          </div>

          {/* Type & Software Multi-Select */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <fieldset className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <legend className="text-xs font-bold px-1">Design Types</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {CREATIVE_DESIGN_TYPES.map((t) => (
                  <label key={t.value} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.type.includes(t.value)}
                      onChange={() => toggleMulti('type', t.value)}
                      className="accent-[#00ced1]"
                    />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <legend className="text-xs font-bold px-1">Design Software</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {CREATIVE_DESIGN_SOFTWARE.map((sw) => (
                  <label key={sw.value} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.designSoftware.includes(sw.value)}
                      onChange={() => toggleMulti('designSoftware', sw.value)}
                      className="accent-[#00ced1]"
                    />
                    <span>{sw.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          {/* Dimensions */}
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Dimensions</span>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={!form.dimensions.isApplicable}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      dimensions: { ...prev.dimensions, isApplicable: !e.target.checked }
                    }))
                  }
                  className="accent-[#00ced1]"
                />
                <span>Dimensions N/A</span>
              </label>
            </div>
            {form.dimensions.isApplicable ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  aria-label="Dimension unit"
                  value={form.dimensions.unit}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dimensions: { ...p.dimensions, unit: e.target.value } }))
                  }
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  {CREATIVE_DIMENSION_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Length"
                  value={form.dimensions.length}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dimensions: { ...p.dimensions, length: e.target.value } }))
                  }
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Width"
                  value={form.dimensions.width}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dimensions: { ...p.dimensions, width: e.target.value } }))
                  }
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Height"
                  value={form.dimensions.height}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dimensions: { ...p.dimensions, height: e.target.value } }))
                  }
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
              </div>
            ) : (
              <input
                type="text"
                required
                placeholder="Reason why dimensions are N/A..."
                value={form.dimensions.naReason}
                onChange={(e) =>
                  setForm((p) => ({ ...p, dimensions: { ...p.dimensions, naReason: e.target.value } }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            )}
          </div>

          {/* Materials */}
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Target Materials</span>
              <button
                type="button"
                onClick={addMaterialRow}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#00ced1] cursor-pointer"
              >
                + Add Material
              </button>
            </div>
            {form.materials.map((m, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <select
                  value={m.stockItemId}
                  onChange={(e) => {
                    const si = stockItems.find((x) => x._id === e.target.value);
                    updateMaterialRow(idx, {
                      stockItemId: e.target.value,
                      ...(si ? { materialName: si.name } : {})
                    });
                  }}
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  <option value="">Custom / Uncataloged</option>
                  {stockItems.map((si) => (
                    <option key={si._id} value={si._id}>
                      {si.code} — {si.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Material name"
                  value={m.materialName}
                  onChange={(e) => updateMaterialRow(idx, { materialName: e.target.value })}
                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <input
                  type="text"
                  placeholder="Notes"
                  value={m.notes}
                  onChange={(e) => updateMaterialRow(idx, { notes: e.target.value })}
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({ ...p, materials: p.materials.filter((_, i) => i !== idx) }))
                  }
                  className="sm:col-span-1 p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Checklists & Technical Requirements */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <span className="text-xs font-bold block">Finishing Checklists</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newChecklistTitle}
                  onChange={(e) => setNewChecklistTitle(e.target.value)}
                  placeholder="Checklist step..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                />
                <button
                  type="button"
                  onClick={addChecklistRow}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#00ced1] cursor-pointer"
                >
                  Add
                </button>
              </div>
              <ul className="space-y-1">
                {form.finishingChecklists.map((c, idx) => (
                  <li key={idx} className="flex items-center justify-between text-xs px-2 py-1 rounded bg-slate-50 dark:bg-[#111c30]">
                    <span>{c.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          finishingChecklists: p.finishingChecklists.filter((_, i) => i !== idx)
                        }))
                      }
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <label htmlFor="design-tech" className="block text-xs font-bold mb-1">
                Technical Requirements (one per line)
              </label>
              <textarea
                id="design-tech"
                rows={4}
                value={form.technicalRequirementsText}
                onChange={(e) => setForm({ ...form, technicalRequirementsText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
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
              {saving ? 'Saving...' : editingDesign ? 'Update Design' : 'Create Design'}
            </button>
          </div>
        </form>
      </CreativeDialog>

      {/* Design Detail & Versions Modal */}
      <CreativeDialog
        open={Boolean(detailDesign)}
        onClose={() => setDetailDesign(null)}
        title={detailDesign ? `${detailDesign.designNo} — ${detailDesign.title}` : ''}
        maxWidth="max-w-4xl"
      >
        {detailDesign && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CreativeStatusBadge value={detailDesign.status} />
                {(detailDesign.type || []).map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 capitalize">
                    {formatEnumLabel(t)}
                  </span>
                ))}
                {(detailDesign.designSoftware || []).map((sw) => (
                  <span key={sw} className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 capitalize">
                    {sw}
                  </span>
                ))}
              </div>
              {canMake && (
                <button
                  type="button"
                  onClick={() => setVersionModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Version</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Dimensions</div>
                <div className="mt-1 font-semibold">
                  {detailDesign.dimensions?.isApplicable === false
                    ? `N/A (${detailDesign.dimensions.naReason})`
                    : `${detailDesign.dimensions?.length ?? '—'} × ${detailDesign.dimensions?.width ?? '—'} × ${detailDesign.dimensions?.height ?? '—'} ${detailDesign.dimensions?.unit || ''}`}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Materials</div>
                <div className="mt-1">
                  {(detailDesign.materials || []).length > 0
                    ? detailDesign.materials.map((m) => m.materialName).join(', ')
                    : '—'}
                </div>
              </div>
            </div>

            {(detailDesign.finishingChecklists || []).length > 0 && (
              <div className="space-y-2">
                <h2 className="font-bold text-[11px] uppercase text-slate-400">Finishing Checklists</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detailDesign.finishingChecklists.map((c) => (
                    <label
                      key={c._id}
                      className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={!canMake}
                        checked={Boolean(c.isChecked)}
                        onChange={() => handleChecklistToggle(c)}
                        className="accent-[#00ced1]"
                      />
                      <span className={c.isChecked ? 'line-through text-slate-400' : 'font-semibold'}>
                        {c.title}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Versions */}
            <div className="space-y-2.5">
              <h2 className="font-bold text-[11px] uppercase text-slate-400">
                Design Versions ({(detailDesign.versions || []).length})
              </h2>
              {(detailDesign.versions || []).length === 0 ? (
                <p className="text-slate-400">No versions uploaded yet.</p>
              ) : (
                <div className="space-y-3">
                  {detailDesign.versions.map((v) => (
                    <div
                      key={v.versionNo}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-sm">Version {v.versionNo}</span>
                          <CreativeStatusBadge value={v.status} />
                          <span className="text-slate-400">{formatCreativeDate(v.submittedAt)}</span>
                        </div>
                        {canReview && (
                          <button
                            type="button"
                            onClick={() => setReviewVersionTarget(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] font-bold cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Review v{v.versionNo}</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {[
                          { title: 'Source Files', list: v.sourceFiles || [] },
                          { title: 'Preview Files', list: v.previewFiles || [] },
                          { title: 'Machine Ready Files', list: v.machineReadyFiles || [] }
                        ].map((grp) => (
                          <div key={grp.title} className="p-2 rounded-lg bg-slate-50 dark:bg-[#111c30]">
                            <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                              {grp.title}
                            </div>
                            {grp.list.length === 0 ? (
                              <span className="text-slate-400">None</span>
                            ) : (
                              <ul className="space-y-1">
                                {grp.list.map((f, i) => (
                                  <li key={i}>
                                    <a
                                      href={resolveCreativeFileUrl(f.fileUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#008182] dark:text-[#00ced1] hover:underline break-all"
                                    >
                                      <span>{f.label || f.originalName || f.fileName || 'File'}</span>
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>

                      {v.reviewSummary && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          <strong>Review:</strong> {v.reviewSummary}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CreativeDialog>

      {/* Upload Design Version Modal */}
      <CreativeDialog
        open={versionModalOpen}
        onClose={() => setVersionModalOpen(false)}
        title={`Upload Design Version — ${detailDesign?.designNo || ''}`}
      >
        <form onSubmit={handleAddVersion} className="space-y-3">
          <CreativeFileListEditor
            label="Source Files (CAD, .ai, .cdr, .step, .blend)"
            files={versionForm.sourceFiles}
            onChange={(files) => setVersionForm((p) => ({ ...p, sourceFiles: files }))}
          />
          <CreativeFileListEditor
            label="Preview Files (PNG, JPG, PDF renders)"
            accept="image/*,.pdf"
            files={versionForm.previewFiles}
            onChange={(files) => setVersionForm((p) => ({ ...p, previewFiles: files }))}
          />
          <CreativeFileListEditor
            label="Machine Ready Files (DXF, G-code, STL, PLT)"
            files={versionForm.machineReadyFiles}
            onChange={(files) => setVersionForm((p) => ({ ...p, machineReadyFiles: files }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVersionModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Submitting...' : 'Submit Version'}
            </button>
          </div>
        </form>
      </CreativeDialog>

      <CreativeReviewModal
        open={Boolean(reviewVersionTarget)}
        onClose={() => setReviewVersionTarget(null)}
        title={
          reviewVersionTarget
            ? `Review ${detailDesign?.designNo || ''} v${reviewVersionTarget.versionNo}`
            : 'Review Version'
        }
        options={[
          { value: 'approved', label: 'Approved' },
          { value: 'rejected', label: 'Rejected' }
        ]}
        submitting={saving}
        onSubmit={handleReviewVersion}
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
