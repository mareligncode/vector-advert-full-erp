import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  CheckSquare,
  ExternalLink,
  RefreshCw,
  Paperclip
} from 'lucide-react';
import {
  creativeService,
  CREATIVE_PRODUCT_CATEGORIES,
  CREATIVE_IDEA_TYPES,
  CREATIVE_IDEA_SOURCES,
  CREATIVE_IDEA_STATUSES,
  formatCreativeDate,
  formatEnumLabel
} from '../../services/creativeService';
import { clientService, leadService } from '../../services/frontDeskService';
import { useAuth } from '../../context/AuthContext';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import { hasAnyRole, CREATIVE_MAKER_ROLES, CREATIVE_REVIEW_ROLES } from '../../utils/rbac';
import {
  CreativeDialog,
  CreativeReviewModal,
  CreativeStatusBadge,
  CreativePagination
} from './components/CreativeShared';

const EMPTY_IDEA_FORM = {
  productName: '',
  productCategory: 'advertising_signage',
  type: 'new_product',
  source: 'employee_idea',
  clientId: '',
  leadId: '',
  description: '',
  customerNeedOrProblem: '',
  uniqueFeaturesOrBenefits: '',
  potentialCustomers: '',
  referenceLinksText: '',
  status: 'in_review'
};

export default function CreativeIdeasPage() {
  const { user } = useAuth();
  const canReview = hasAnyRole(user, CREATIVE_REVIEW_ROLES);
  const canDelete = hasAnyRole(user, CREATIVE_MAKER_ROLES);

  const [ideas, setIdeas] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);

  const [clients, setClients] = useState([]);
  const [leads, setLeads] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingIdea, setEditingIdea] = useState(null);
  const [form, setForm] = useState(EMPTY_IDEA_FORM);
  const [saving, setSaving] = useState(false);

  const [detailIdea, setDetailIdea] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'CreativeProductIdea',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (idea) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'CreativeProductIdea',
      entityId: idea._id,
      entityTitle: `${idea.ideaNo || 'Idea'} — ${idea.productName || 'Product'}`
    });
  };

  const loadIdeas = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await creativeService.ideas.list({
        page,
        limit: 15,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(categoryFilter ? { productCategory: categoryFilter } : {})
      });
      setIdeas(res?.data || []);
      setMeta(res?.meta || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load creative product ideas');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadIdeas();
    });
    return () => {
      active = false;
    };
  }, [loadIdeas]);

  const loadCrmLookups = async () => {
    if (clients.length > 0 || leads.length > 0) return;
    try {
      const [cRes, lRes] = await Promise.all([
        clientService.getClients({ limit: 50 }).catch(() => ({ data: [] })),
        leadService.getLeads({ limit: 50 }).catch(() => ({ data: [] }))
      ]);
      setClients(cRes?.data || []);
      setLeads(lRes?.data || []);
    } catch {
      // Optional lookups
    }
  };

  const openCreate = () => {
    setEditingIdea(null);
    setForm(EMPTY_IDEA_FORM);
    loadCrmLookups();
    setFormOpen(true);
  };

  const openEdit = (idea) => {
    setEditingIdea(idea);
    setForm({
      productName: idea.productName || '',
      productCategory: idea.productCategory || 'advertising_signage',
      type: idea.type || 'new_product',
      source: idea.source || 'employee_idea',
      clientId: idea.clientId?._id || idea.clientId || '',
      leadId: idea.leadId?._id || idea.leadId || '',
      description: idea.description || '',
      customerNeedOrProblem: idea.customerNeedOrProblem || '',
      uniqueFeaturesOrBenefits: idea.uniqueFeaturesOrBenefits || '',
      potentialCustomers: idea.potentialCustomers || '',
      referenceLinksText: (idea.referenceLinks || []).join('\n'),
      status: idea.status || 'in_review'
    });
    loadCrmLookups();
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        productName: form.productName.trim(),
        productCategory: form.productCategory,
        type: form.type,
        source: form.source,
        clientId: form.source === 'customer_request' && form.clientId ? form.clientId : null,
        leadId: form.source === 'customer_request' && form.leadId ? form.leadId : null,
        description: form.description,
        customerNeedOrProblem: form.customerNeedOrProblem,
        uniqueFeaturesOrBenefits: form.uniqueFeaturesOrBenefits,
        potentialCustomers: form.potentialCustomers,
        referenceLinks: form.referenceLinksText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        status: form.status
      };
      if (editingIdea) {
        await creativeService.ideas.update(editingIdea._id, payload);
        setFeedback(`Idea ${editingIdea.ideaNo} updated.`);
      } else {
        const res = await creativeService.ideas.create(payload);
        setFeedback(`Idea ${res?.data?.ideaNo || ''} registered.`);
      }
      setFormOpen(false);
      await loadIdeas();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.errors?.join(', ') || 'Failed to save idea');
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async ({ status, reviewSummary }) => {
    if (!reviewTarget) return;
    setSaving(true);
    setError('');
    try {
      await creativeService.ideas.review(reviewTarget._id, { status, reviewSummary });
      setFeedback(`Idea ${reviewTarget.ideaNo} marked as ${status}.`);
      setReviewTarget(null);
      await loadIdeas();
    } catch (err) {
      setError(err.response?.data?.message || 'Review failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (idea) => {
    if (!window.confirm(`Delete idea ${idea.ideaNo}?`)) return;
    setError('');
    try {
      await creativeService.ideas.remove(idea._id);
      setFeedback(`Idea ${idea.ideaNo} deleted.`);
      await loadIdeas();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete idea');
    }
  };

  const openDetail = async (idea) => {
    try {
      const res = await creativeService.ideas.get(idea._id);
      setDetailIdea(res?.data || idea);
    } catch {
      setDetailIdea(idea);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Creative Product Ideas</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Capture new product concepts, customer requests, market observations, and review approvals
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Idea</span>
        </button>
      </div>

      {/* Filters */}
      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadIdeas();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800"
        >
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              name="search"
              aria-label="Search creative ideas"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search idea #, product name, description..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238] text-xs"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238] text-xs font-semibold"
          >
            <option value="">All Categories</option>
            {CREATIVE_PRODUCT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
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
              {CREATIVE_IDEA_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatEnumLabel(s)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadIdeas}
              aria-label="Refresh list"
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

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="creative-ideas-caption"
          className="overflow-x-auto max-h-[65vh]"
        >
          <table className="w-full text-left border-collapse text-xs">
            <caption id="creative-ideas-caption" className="sr-only">
              Creative Product Ideas Registry
            </caption>
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#111c30] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-bold">Idea #</th>
                <th className="px-4 py-3 font-bold">Product Name</th>
                <th className="px-4 py-3 font-bold">Category</th>
                <th className="px-4 py-3 font-bold">Type / Source</th>
                <th className="px-4 py-3 font-bold">Date</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading ideas...
                  </td>
                </tr>
              ) : ideas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No product ideas found. Register the first idea to start the pipeline.
                  </td>
                </tr>
              ) : (
                ideas.map((idea) => (
                  <tr
                    key={idea._id}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors"
                  >
                    <th scope="row" className="px-4 py-3 font-black text-[#008182] dark:text-[#00ced1] whitespace-nowrap">
                      {idea.ideaNo}
                    </th>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                      <div>{idea.productName}</div>
                      {idea.description && (
                        <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 line-clamp-1 max-w-xs">
                          {idea.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 capitalize whitespace-nowrap">
                      {formatEnumLabel(idea.productCategory)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="capitalize font-semibold">{formatEnumLabel(idea.type)}</div>
                      <div className="text-[11px] text-slate-400 capitalize">
                        {formatEnumLabel(idea.source)}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatCreativeDate(idea.registrationDate)}
                    </td>
                    <td className="px-4 py-3">
                      <CreativeStatusBadge value={idea.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(idea)}
                          title="View Details"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEvidence(idea)}
                          title="Evidence & Notes"
                          aria-label="Evidence & Notes"
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        {idea.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => openEdit(idea)}
                            title="Edit Idea"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-sky-500 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canReview && (
                          <button
                            type="button"
                            onClick={() => setReviewTarget(idea)}
                            title="Review Idea"
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-emerald-500 cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(idea)}
                            title="Delete Idea"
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

      {/* Create / Edit Modal */}
      <CreativeDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingIdea ? `Edit ${editingIdea.ideaNo}` : 'New Creative Product Idea'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="idea-name" className="block text-xs font-bold mb-1">
                Product Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="idea-name"
                type="text"
                required
                value={form.productName}
                onChange={(e) => setForm({ ...form, productName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
            <div>
              <label htmlFor="idea-category" className="block text-xs font-bold mb-1">
                Product Category
              </label>
              <select
                id="idea-category"
                value={form.productCategory}
                onChange={(e) => setForm({ ...form, productCategory: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              >
                {CREATIVE_PRODUCT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="idea-type" className="block text-xs font-bold mb-1">
                Idea Type
              </label>
              <select
                id="idea-type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              >
                {CREATIVE_IDEA_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="idea-source" className="block text-xs font-bold mb-1">
                Source
              </label>
              <select
                id="idea-source"
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              >
                {CREATIVE_IDEA_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="idea-status" className="block text-xs font-bold mb-1">
                Initial Status
              </label>
              <select
                id="idea-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              >
                <option value="draft">Draft</option>
                <option value="in_review">In Review</option>
              </select>
            </div>
          </div>

          {form.source === 'customer_request' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800">
              <div>
                <label htmlFor="idea-client" className="block text-xs font-bold mb-1">
                  Linked Client (Optional)
                </label>
                <select
                  id="idea-client"
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  <option value="">None</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.displayName || c.legalName} ({c.clientCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="idea-lead" className="block text-xs font-bold mb-1">
                  Linked Lead (Optional)
                </label>
                <select
                  id="idea-lead"
                  value={form.leadId}
                  onChange={(e) => setForm({ ...form, leadId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
                >
                  <option value="">None</option>
                  {leads.map((l) => (
                    <option key={l._id} value={l._id}>
                      {l.clientName} ({l.leadNumber})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="idea-desc" className="block text-xs font-bold mb-1">
              Description
            </label>
            <textarea
              id="idea-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="idea-need" className="block text-xs font-bold mb-1">
                Customer Need or Problem
              </label>
              <textarea
                id="idea-need"
                rows={2}
                value={form.customerNeedOrProblem}
                onChange={(e) => setForm({ ...form, customerNeedOrProblem: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
            <div>
              <label htmlFor="idea-benefits" className="block text-xs font-bold mb-1">
                Unique Features or Benefits
              </label>
              <textarea
                id="idea-benefits"
                rows={2}
                value={form.uniqueFeaturesOrBenefits}
                onChange={(e) => setForm({ ...form, uniqueFeaturesOrBenefits: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="idea-customers" className="block text-xs font-bold mb-1">
                Potential Customers
              </label>
              <textarea
                id="idea-customers"
                rows={2}
                value={form.potentialCustomers}
                onChange={(e) => setForm({ ...form, potentialCustomers: e.target.value })}
                placeholder="e.g. Hotels, Retail chains, Corporate offices"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
              />
            </div>
            <div>
              <label htmlFor="idea-links" className="block text-xs font-bold mb-1">
                Reference Links (one per line)
              </label>
              <textarea
                id="idea-links"
                rows={2}
                value={form.referenceLinksText}
                onChange={(e) => setForm({ ...form, referenceLinksText: e.target.value })}
                placeholder="https://..."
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
              {saving ? 'Saving...' : editingIdea ? 'Update Idea' : 'Register Idea'}
            </button>
          </div>
        </form>
      </CreativeDialog>

      {/* Detail Modal */}
      <CreativeDialog
        open={Boolean(detailIdea)}
        onClose={() => setDetailIdea(null)}
        title={detailIdea ? `${detailIdea.ideaNo} — ${detailIdea.productName}` : ''}
      >
        {detailIdea && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <CreativeStatusBadge value={detailIdea.status} />
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold capitalize">
                {formatEnumLabel(detailIdea.productCategory)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold capitalize">
                {formatEnumLabel(detailIdea.type)}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold capitalize">
                {formatEnumLabel(detailIdea.source)}
              </span>
            </div>

            {detailIdea.description && (
              <div>
                <h2 className="font-bold text-slate-400 uppercase text-[10px]">Description</h2>
                <p className="mt-1 whitespace-pre-wrap">{detailIdea.description}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h2 className="font-bold text-slate-400 uppercase text-[10px]">Customer Need / Problem</h2>
                <p className="mt-1">{detailIdea.customerNeedOrProblem || '—'}</p>
              </div>
              <div>
                <h2 className="font-bold text-slate-400 uppercase text-[10px]">Unique Features / Benefits</h2>
                <p className="mt-1">{detailIdea.uniqueFeaturesOrBenefits || '—'}</p>
              </div>
              <div>
                <h2 className="font-bold text-slate-400 uppercase text-[10px]">Potential Customers</h2>
                <p className="mt-1">{detailIdea.potentialCustomers || '—'}</p>
              </div>
              <div>
                <h2 className="font-bold text-slate-400 uppercase text-[10px]">Registered</h2>
                <p className="mt-1">{formatCreativeDate(detailIdea.registrationDate)}</p>
              </div>
            </div>

            {(detailIdea.referenceLinks || []).length > 0 && (
              <div>
                <h2 className="font-bold text-slate-400 uppercase text-[10px] mb-1">Reference Links</h2>
                <ul className="space-y-1">
                  {detailIdea.referenceLinks.map((url, idx) => (
                    <li key={idx}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#008182] dark:text-[#00ced1] hover:underline break-all"
                      >
                        <span>{url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detailIdea.reviewSummary && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800">
                <div className="font-bold text-[10px] uppercase text-slate-400">
                  Review Summary ({formatCreativeDate(detailIdea.reviewedAt)})
                </div>
                <p className="mt-1">{detailIdea.reviewSummary}</p>
              </div>
            )}
          </div>
        )}
      </CreativeDialog>

      <CreativeReviewModal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={reviewTarget ? `Review Idea ${reviewTarget.ideaNo}` : 'Review Idea'}
        options={[
          { value: 'approved', label: 'Approved' },
          { value: 'rejected', label: 'Rejected' },
          { value: 'in_review', label: 'Keep In Review' }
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
