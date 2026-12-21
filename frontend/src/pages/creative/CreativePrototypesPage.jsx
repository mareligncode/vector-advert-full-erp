import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  CheckSquare,
  PackageCheck,
  ShoppingBag,
  RefreshCw,
  X,
  Paperclip
} from 'lucide-react';
import {
  creativeService,
  CREATIVE_PROTOTYPE_STATUSES,
  CREATIVE_UNIT_TYPES,
  CREATIVE_BOM_SOURCES,
  computeBomRequiredQuantity,
  formatCreativeDate,
  formatEnumLabel
} from '../../services/creativeService';
import { inventoryService } from '../../services/inventoryService';
import { useAuth } from '../../context/AuthContext';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import {
  hasAnyRole,
  CREATIVE_MAKER_ROLES,
  CREATIVE_REVIEW_ROLES,
  CREATIVE_STOCK_ROLES
} from '../../utils/rbac';
import {
  CreativeDialog,
  CreativeReviewModal,
  CreativeStatusBadge,
  CreativePagination
} from './components/CreativeShared';

const EMPTY_BOM_ROW = {
  stockItemId: '',
  materialName: '',
  description: '',
  unit: 'pcs',
  quantityPerPrototype: 1,
  wasteAllowancePercentage: 0,
  source: 'in_stock',
  estimatedUnitCost: 0
};

const EMPTY_PROTO_FORM = {
  designId: '',
  designVersionNo: '',
  plannedQuantity: 1,
  estimatedStartDate: '',
  estimatedEndDate: '',
  billOfMaterials: [{ ...EMPTY_BOM_ROW }]
};

export default function CreativePrototypesPage() {
  const { user } = useAuth();
  const canMake = hasAnyRole(user, CREATIVE_MAKER_ROLES);
  const canReview = hasAnyRole(user, CREATIVE_REVIEW_ROLES);
  const canStock = hasAnyRole(user, CREATIVE_STOCK_ROLES);

  const [prototypes, setPrototypes] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [designs, setDesigns] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProto, setEditingProto] = useState(null);
  const [form, setForm] = useState(EMPTY_PROTO_FORM);
  const [saving, setSaving] = useState(false);

  const [detailProto, setDetailProto] = useState(null);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [availabilityDetails, setAvailabilityDetails] = useState([]);
  const [reviewTarget, setReviewTarget] = useState(null);

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'CreativeProductPrototype',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (prototype) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'CreativeProductPrototype',
      entityId: prototype._id,
      entityTitle: `${prototype.prototypeNo || 'Prototype'}${prototype.ideaId?.productName ? ` — ${prototype.ideaId.productName}` : ''}`
    });
  };

  const loadPrototypes = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await creativeService.prototypes.list({
        page,
        limit: 15,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {})
      });
      setPrototypes(res?.data || []);
      setMeta(res?.meta || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load prototypes');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadPrototypes();
    });
    return () => {
      active = false;
    };
  }, [loadPrototypes]);

  const loadLookups = async () => {
    try {
      const [dRes, sRes, wRes] = await Promise.all([
        creativeService.designs.list({ limit: 100 }).catch(() => ({ data: [] })),
        inventoryService.getStockItems({ limit: 100 }).catch(() => ({ data: [] })),
        inventoryService.getWarehouses({ limit: 50 }).catch(() => ({ data: [] }))
      ]);
      setDesigns(dRes?.data || []);
      setStockItems(Array.isArray(sRes?.data) ? sRes.data : sRes?.items || []);
      setWarehouses(Array.isArray(wRes?.data) ? wRes.data : wRes?.warehouses || []);
    } catch {
      // Optional lookups
    }
  };

  const selectedDesign = designs.find((d) => d._id === form.designId);
  const approvedVersions = (selectedDesign?.versions || []).filter((v) => v.status === 'approved');

  const openCreate = () => {
    setEditingProto(null);
    setForm(EMPTY_PROTO_FORM);
    loadLookups();
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditingProto(p);
    setForm({
      designId: p.designId?._id || p.designId || '',
      designVersionNo: p.designVersionNo || 1,
      plannedQuantity: p.plannedQuantity || 1,
      estimatedStartDate: p.estimatedStartDate ? String(p.estimatedStartDate).slice(0, 10) : '',
      estimatedEndDate: p.estimatedEndDate ? String(p.estimatedEndDate).slice(0, 10) : '',
      billOfMaterials: (p.billOfMaterials || []).map((b) => ({
        stockItemId: b.stockItemId?._id || b.stockItemId || '',
        materialName: b.materialName || '',
        description: b.description || '',
        unit: b.unit || 'pcs',
        quantityPerPrototype: b.quantityPerPrototype ?? 1,
        wasteAllowancePercentage: b.wasteAllowancePercentage ?? 0,
        source: b.source || 'in_stock',
        estimatedUnitCost: b.estimatedUnitCost ?? 0
      }))
    });
    loadLookups();
    setFormOpen(true);
  };

  const updateBomRow = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      billOfMaterials: prev.billOfMaterials.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        ...(editingProto
          ? {}
          : {
              designId: form.designId,
              designVersionNo: Number(form.designVersionNo)
            }),
        plannedQuantity: Number(form.plannedQuantity) || 1,
        estimatedStartDate: form.estimatedStartDate || undefined,
        estimatedEndDate: form.estimatedEndDate || undefined,
        billOfMaterials: form.billOfMaterials
          .filter((b) => b.materialName.trim())
          .map((b) => ({
            stockItemId: b.stockItemId || null,
            materialName: b.materialName.trim(),
            description: b.description,
            unit: b.unit,
            quantityPerPrototype: Number(b.quantityPerPrototype) || 0,
            wasteAllowancePercentage: Number(b.wasteAllowancePercentage) || 0,
            source: b.source,
            estimatedUnitCost: Number(b.estimatedUnitCost) || 0
          }))
      };

      if (editingProto) {
        await creativeService.prototypes.update(editingProto._id, payload);
        setFeedback(`Prototype ${editingProto.prototypeNo} updated.`);
      } else {
        const res = await creativeService.prototypes.create(payload);
        setFeedback(`Prototype ${res?.data?.prototypeNo || ''} created.`);
      }
      setFormOpen(false);
      await loadPrototypes();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.errors?.join(', ') || 'Failed to save prototype');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (p) => {
    setAvailabilityDetails([]);
    loadLookups();
    try {
      const res = await creativeService.prototypes.get(p._id);
      setDetailProto(res?.data || p);
    } catch {
      setDetailProto(p);
    }
  };

  const handleCheckStock = async () => {
    if (!detailProto) return;
    setSaving(true);
    setError('');
    try {
      const res = await creativeService.prototypes.checkStock(detailProto._id, {
        ...(selectedWarehouseId ? { warehouseId: selectedWarehouseId } : {})
      });
      setDetailProto(res?.data?.prototype || detailProto);
      setAvailabilityDetails(res?.data?.availabilityDetails || []);
      setFeedback('Stock availability checked against current warehouse balances.');
      await loadPrototypes();
    } catch (err) {
      setError(err.response?.data?.message || 'Stock check failed');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestMaterials = async () => {
    if (!detailProto) return;
    setSaving(true);
    setError('');
    try {
      const res = await creativeService.prototypes.requestMaterials(detailProto._id, {
        ...(selectedWarehouseId ? { warehouseId: selectedWarehouseId } : {})
      });
      setDetailProto(res?.data?.prototype || detailProto);
      const msgs = [];
      if (res?.data?.staffRequest?.requestCode) msgs.push(`Staff Request ${res.data.staffRequest.requestCode}`);
      if (res?.data?.purchaseRequest?.requestCode) msgs.push(`Purchase Request ${res.data.purchaseRequest.requestCode}`);
      setFeedback(msgs.length > 0 ? `Generated: ${msgs.join(' & ')}` : 'No pending BOM items required new requests.');
      await loadPrototypes();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate material requests');
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async ({ status, reviewSummary }) => {
    if (!reviewTarget) return;
    setSaving(true);
    setError('');
    try {
      const res = await creativeService.prototypes.review(reviewTarget._id, { status, reviewSummary });
      if (detailProto && detailProto._id === reviewTarget._id) {
        setDetailProto(res?.data || detailProto);
      }
      setFeedback(`Prototype ${reviewTarget.prototypeNo} marked as ${status}.`);
      setReviewTarget(null);
      await loadPrototypes();
    } catch (err) {
      setError(err.response?.data?.message || 'Review failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete prototype ${p.prototypeNo}?`)) return;
    setError('');
    try {
      await creativeService.prototypes.remove(p._id);
      setFeedback(`Prototype ${p.prototypeNo} deleted.`);
      await loadPrototypes();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete prototype');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Prototypes &amp; Bill of Materials</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Plan prototype builds from approved design versions, evaluate stock, and raise Staff/Purchase Requests
          </p>
        </div>
        {canMake && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Prototype</span>
          </button>
        )}
      </div>

      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadPrototypes();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800"
        >
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search prototypes"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search prototype #..."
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
              {CREATIVE_PROTOTYPE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatEnumLabel(s)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadPrototypes}
              aria-label="Refresh prototypes"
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
        <div tabIndex={0} role="region" aria-labelledby="creative-prototypes-caption" className="overflow-x-auto max-h-[65vh]">
          <table className="w-full text-left border-collapse text-xs">
            <caption id="creative-prototypes-caption" className="sr-only">
              Creative Product Prototypes Registry
            </caption>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#111c30] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-bold">Prototype #</th>
                <th className="px-4 py-3 font-bold">Design &amp; Version</th>
                <th className="px-4 py-3 font-bold">Planned Qty</th>
                <th className="px-4 py-3 font-bold">BOM Items</th>
                <th className="px-4 py-3 font-bold">Est. Window</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading prototypes...
                  </td>
                </tr>
              ) : prototypes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No prototypes found. Approve a design version first.
                  </td>
                </tr>
              ) : (
                prototypes.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <th scope="row" className="px-4 py-3 font-black text-[#008182] dark:text-[#00ced1] whitespace-nowrap">
                      {p.prototypeNo}
                    </th>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {p.designId?.designNo || '—'} (v{p.designVersionNo})
                      </div>
                      <div className="text-[11px] text-slate-400">{p.ideaId?.productName || ''}</div>
                    </td>
                    <td className="px-4 py-3 font-bold">{p.plannedQuantity}</td>
                    <td className="px-4 py-3">{(p.billOfMaterials || []).length} items</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatCreativeDate(p.estimatedStartDate)} – {formatCreativeDate(p.estimatedEndDate)}
                    </td>
                    <td className="px-4 py-3">
                      <CreativeStatusBadge value={p.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(p)}
                          title="Inspect BOM & Stock"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEvidence(p)}
                          title="Evidence & Notes"
                          aria-label="Evidence & Notes"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        {canMake && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            title="Edit Prototype"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-sky-500 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canReview && (
                          <button
                            type="button"
                            onClick={() => setReviewTarget(p)}
                            title="Review Prototype"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-emerald-500 cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canMake && (
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            title="Delete Prototype"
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

      {/* Create / Edit Prototype Modal */}
      <CreativeDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingProto ? `Edit ${editingProto.prototypeNo}` : 'New Creative Product Prototype'}
        maxWidth="max-w-5xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {!editingProto && (
              <>
                <div className="sm:col-span-2">
                  <label htmlFor="proto-design" className="block text-xs font-bold mb-1">
                    Product Design <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="proto-design"
                    required
                    value={form.designId}
                    onChange={(e) => setForm({ ...form, designId: e.target.value, designVersionNo: '' })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                  >
                    <option value="">Select design...</option>
                    {designs.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.designNo} — {d.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="proto-ver" className="block text-xs font-bold mb-1">
                    Approved Version <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="proto-ver"
                    required
                    value={form.designVersionNo}
                    onChange={(e) => setForm({ ...form, designVersionNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                  >
                    <option value="">Select version...</option>
                    {approvedVersions.map((v) => (
                      <option key={v.versionNo} value={v.versionNo}>
                        Version {v.versionNo} (approved)
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div>
              <label htmlFor="proto-qty" className="block text-xs font-bold mb-1">
                Planned Quantity <span className="text-rose-500">*</span>
              </label>
              <input
                id="proto-qty"
                type="number"
                min="1"
                required
                value={form.plannedQuantity}
                onChange={(e) => setForm({ ...form, plannedQuantity: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
            <div>
              <label htmlFor="proto-start" className="block text-xs font-bold mb-1">
                Est. Start Date
              </label>
              <input
                id="proto-start"
                type="date"
                value={form.estimatedStartDate}
                onChange={(e) => setForm({ ...form, estimatedStartDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
            <div>
              <label htmlFor="proto-end" className="block text-xs font-bold mb-1">
                Est. End Date
              </label>
              <input
                id="proto-end"
                type="date"
                value={form.estimatedEndDate}
                onChange={(e) => setForm({ ...form, estimatedEndDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
          </div>

          {/* BOM Builder */}
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Bill of Materials (BOM)</span>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    billOfMaterials: [...p.billOfMaterials, { ...EMPTY_BOM_ROW }]
                  }))
                }
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#00ced1] cursor-pointer"
              >
                + Add BOM Line
              </button>
            </div>

            <div className="space-y-2">
              {form.billOfMaterials.map((row, idx) => {
                const reqQty = computeBomRequiredQuantity({
                  quantityPerPrototype: row.quantityPerPrototype,
                  plannedQuantity: form.plannedQuantity,
                  wasteAllowancePercentage: row.wasteAllowancePercentage,
                  unit: row.unit
                });
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/70 dark:border-slate-800 items-end"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Stock Item</label>
                      <select
                        value={row.stockItemId}
                        onChange={(e) => {
                          const si = stockItems.find((x) => x._id === e.target.value);
                          updateBomRow(idx, {
                            stockItemId: e.target.value,
                            ...(si
                              ? {
                                  materialName: si.name,
                                  unit: si.unit || 'pcs',
                                  estimatedUnitCost: si.averageUnitCost || si.unitCost || 0
                                }
                              : {})
                          });
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                      >
                        <option value="">Custom / New</option>
                        {stockItems.map((si) => (
                          <option key={si._id} value={si._id}>
                            {si.code} — {si.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Material Name *</label>
                      <input
                        type="text"
                        required
                        value={row.materialName}
                        onChange={(e) => updateBomRow(idx, { materialName: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Unit</label>
                      <select
                        value={row.unit}
                        onChange={(e) => updateBomRow(idx, { unit: e.target.value })}
                        className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                      >
                        {CREATIVE_UNIT_TYPES.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Qty/Unit</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.quantityPerPrototype}
                        onChange={(e) => updateBomRow(idx, { quantityPerPrototype: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Waste %</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.wasteAllowancePercentage}
                        onChange={(e) => updateBomRow(idx, { wasteAllowancePercentage: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <div className="text-[10px] font-bold text-slate-400 mb-0.5">Required</div>
                      <div className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 font-black text-xs text-[#008182] dark:text-[#00ced1]">
                        {reqQty}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">Source</label>
                      <select
                        value={row.source}
                        onChange={(e) => updateBomRow(idx, { source: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                      >
                        {CREATIVE_BOM_SOURCES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            billOfMaterials: p.billOfMaterials.filter((_, i) => i !== idx)
                          }))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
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
              {saving ? 'Saving...' : editingProto ? 'Update Prototype' : 'Create Prototype'}
            </button>
          </div>
        </form>
      </CreativeDialog>

      {/* Prototype Detail & Stock/Requisitions Modal */}
      <CreativeDialog
        open={Boolean(detailProto)}
        onClose={() => setDetailProto(null)}
        title={detailProto ? `${detailProto.prototypeNo} — BOM & Stock Control` : ''}
        maxWidth="max-w-5xl"
      >
        {detailProto && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <CreativeStatusBadge value={detailProto.status} />
                <span className="font-semibold">
                  Design: {detailProto.designId?.designNo || '—'} v{detailProto.designVersionNo}
                </span>
                <span className="font-semibold">Planned Qty: {detailProto.plannedQuantity}</span>
              </div>

              {canStock && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Select warehouse"
                    value={selectedWarehouseId}
                    onChange={(e) => setSelectedWarehouseId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                  >
                    <option value="">All Warehouses</option>
                    {warehouses.map((w) => (
                      <option key={w._id} value={w._id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleCheckStock}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] font-bold cursor-pointer"
                  >
                    <PackageCheck className="w-3.5 h-3.5 text-[#00ced1]" />
                    <span>Check Stock</span>
                  </button>
                  {['approved', 'in_fabrication'].includes(detailProto.status) && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleRequestMaterials}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Request Materials</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-[#111c30] border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Material</th>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2">Per Unit</th>
                    <th className="px-3 py-2">Waste %</th>
                    <th className="px-3 py-2">Required</th>
                    <th className="px-3 py-2">Available</th>
                    <th className="px-3 py-2">Source</th>
                    <th className="px-3 py-2">Availability</th>
                    <th className="px-3 py-2">Linked Req</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(detailProto.billOfMaterials || []).map((b) => {
                    const av = availabilityDetails.find((a) => String(a.bomItemId) === String(b._id));
                    return (
                      <tr key={b._id}>
                        <td className="px-3 py-2 font-bold">
                          {b.materialName}
                          {b.stockItemId?.code && (
                            <span className="block text-[10px] font-normal text-slate-400">
                              {b.stockItemId.code}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">{b.unit}</td>
                        <td className="px-3 py-2">{b.quantityPerPrototype}</td>
                        <td className="px-3 py-2">{b.wasteAllowancePercentage}%</td>
                        <td className="px-3 py-2 font-black">{b.requiredQuantity}</td>
                        <td className="px-3 py-2">{av ? av.availableQuantity : '—'}</td>
                        <td className="px-3 py-2 capitalize">{formatEnumLabel(b.source)}</td>
                        <td className="px-3 py-2">
                          <CreativeStatusBadge value={b.stockAvailability} />
                        </td>
                        <td className="px-3 py-2 text-[11px] font-bold">
                          {b.staffRequestId?.requestCode || ''}
                          {b.purchaseRequestId?.requestCode ? ` ${b.purchaseRequestId.requestCode}` : ''}
                          {!b.staffRequestId && !b.purchaseRequestId ? '—' : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CreativeDialog>

      <CreativeReviewModal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={reviewTarget ? `Review Prototype ${reviewTarget.prototypeNo}` : 'Review Prototype'}
        options={[
          { value: 'approved', label: 'Approved' },
          { value: 'rejected', label: 'Rejected' },
          { value: 'in_review', label: 'In Review' }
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
