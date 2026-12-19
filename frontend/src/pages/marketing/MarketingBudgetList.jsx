import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Paperclip, MessageSquare, ShieldCheck, Trash2, Edit2, Eye, X } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import {
  StatusBadge,
  ApprovalActionModal,
  ApprovalHistoryList,
  DetailModal,
  formatDate,
  formatBirr,
  formatEmpName
} from './components/MarketingBadges';
import MarketingCommentsDrawer from './components/MarketingCommentsDrawer';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const EMPTY_FORM = {
  budgetCode: '',
  requestDate: '',
  title: '',
  requestType: '',
  requestReason: '',
  priority: 'medium',
  status: 'draft',
  vatBirr: 0,
  remark: '',
  note: '',
  items: [{ itemNumber: '1', itemName: '', unitLabel: 'pcs', quantity: 1, unitPriceBirr: 0 }]
};

export default function MarketingBudgetList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailTarget, setDetailTarget] = useState(null);
  const [approvalTarget, setApprovalTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [commentTarget, setCommentTarget] = useState(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await marketingService.budgetRequests.list({ search: search || undefined });
      if (res.success) setItems(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleItemChange = (idx, key, val) => {
    setForm((prev) => {
      const next = [...prev.items];
      next[idx] = { ...next[idx], [key]: val };
      return { ...prev, items: next };
    });
  };

  const liveSubTotal = form.items.reduce(
    (sum, i) => sum + Number(i.quantity || 0) * Number(i.unitPriceBirr || 0),
    0
  );
  const liveGrandTotal = liveSubTotal + Number(form.vatBirr || 0);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      budgetCode: form.budgetCode || undefined,
      requestDate: form.requestDate || undefined,
      vatBirr: Number(form.vatBirr || 0),
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
      items: form.items
        .filter((i) => i.itemName.trim())
        .map((i, idx) => ({
          ...i,
          sortOrder: idx + 1,
          quantity: Number(i.quantity || 0),
          unitPriceBirr: Number(i.unitPriceBirr || 0),
          totalPriceBirr: Number(i.quantity || 0) * Number(i.unitPriceBirr || 0)
        }))
    };
    if (editing) {
      await marketingService.budgetRequests.update(editing._id, payload);
    } else {
      await marketingService.budgetRequests.create(payload);
    }
    setModalOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    fetchItems();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {t('marketing.nav.budgets', 'Marketing Budget Requests')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.budgets.subtitle', 'Itemized budget requests with automatic ETB subtotal, VAT, approval & Evidence')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm(EMPTY_FORM);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold hover:brightness-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('marketing.budgets.newBtn', 'New Budget Request')}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.budgets.searchPlaceholder', 'Search budget number, code, or title...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.budgets.budgetCol', 'Budget #')}</th>
                <th className="py-3 px-4">{t('marketing.research.titleCol', 'Title')}</th>
                <th className="py-3 px-4">{t('marketing.budgets.subTotalCol', 'SubTotal')}</th>
                <th className="py-3 px-4">{t('marketing.budgets.grandTotalCol', 'Grand Total')}</th>
                <th className="py-3 px-4">{t('marketing.common.priority', 'Priority')}</th>
                <th className="py-3 px-4">{t('marketing.common.approval', 'Approval')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4">{t('marketing.common.requestedBy', 'Requested By')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item.budgetNumber}
                      <div className="text-[10px] text-slate-400">{formatDate(item.requestDate)}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {item.title}
                    </td>
                    <td className="py-3 px-4">{formatBirr(item.subTotalBirr)}</td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      {formatBirr(item.grandTotalBirr)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.priority} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.approvalStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {formatEmpName(item.requestedBy)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.budgetRequests.get(item._id);
                            if (res.success) setDetailTarget(res.data);
                          }}
                          title="View Details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setApprovalTarget(item)}
                          title="Approval"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(item)}
                          title="Evidence"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await marketingService.budgetRequests.get(item._id);
                            if (res.success) setCommentTarget(res.data);
                          }}
                          title="Comments"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setForm({
                              budgetCode: item.budgetCode || '',
                              requestDate: item.requestDate ? item.requestDate.slice(0, 10) : '',
                              title: item.title || '',
                              requestType: item.requestType || '',
                              requestReason: item.requestReason || '',
                              priority: item.priority || 'medium',
                              status: item.status || 'draft',
                              vatBirr: item.vatBirr ?? 0,
                              remark: item.remark || '',
                              note: '',
                              items:
                                item.items?.length > 0
                                  ? item.items
                                  : [{ itemNumber: '1', itemName: '', unitLabel: 'pcs', quantity: 1, unitPriceBirr: 0 }]
                            });
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-500 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {isLead && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (window.confirm('Delete budget request?')) {
                                await marketingService.budgetRequests.remove(item._id);
                                fetchItems();
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.budgetNumber}` : 'New Budget Request'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.budget.codeLabel', 'Budget Code (Optional)')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BDG-001"
                    value={form.budgetCode}
                    onChange={(e) => setForm({ ...form, budgetCode: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.budget.requestDateLabel', 'Request Date')}
                  </label>
                  <input
                    type="date"
                    value={form.requestDate}
                    onChange={(e) => setForm({ ...form, requestDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.status', 'Status')}
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="brand-input"
                  >
                    {['draft', 'requested', 'pending', 'approved', 'rejected', 'returned_for_revision', 'completed', 'cancelled'].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.budget.titleLabel', 'Budget Request Title *')}
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter budget request title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.budget.requestTypeLabel', 'Request Type')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Campaign, Event"
                    value={form.requestType}
                    onChange={(e) => setForm({ ...form, requestType: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.priority', 'Priority')}
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="brand-input"
                  >
                    {['urgent', 'critical', 'high', 'medium', 'low'].map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.budget.vatLabel', 'VAT (ETB)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={form.vatBirr}
                    onChange={(e) => setForm({ ...form, vatBirr: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.budget.reasonLabel', 'Request Reason')}
                </label>
                <input
                  type="text"
                  placeholder="Explain why this budget is needed"
                  value={form.requestReason}
                  onChange={(e) => setForm({ ...form, requestReason: e.target.value })}
                  className="brand-input"
                />
              </div>

              <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
                <div className="flex items-center justify-between font-bold">
                  <span>Line Items</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        items: [
                          ...p.items,
                          {
                            itemNumber: String(p.items.length + 1),
                            itemName: '',
                            unitLabel: 'pcs',
                            quantity: 1,
                            unitPriceBirr: 0
                          }
                        ]
                      }))
                    }
                    className="text-[#00ced1] hover:underline cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
                <div className="hidden sm:grid sm:grid-cols-6 gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400 px-0.5">
                  <span>Item #</span>
                  <span className="col-span-2">Item Name *</span>
                  <span>Unit</span>
                  <span>Quantity</span>
                  <span>Unit Price (ETB)</span>
                </div>
                {form.items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    <input
                      type="text"
                      placeholder="#"
                      value={item.itemNumber}
                      onChange={(e) => handleItemChange(idx, 'itemNumber', e.target.value)}
                      className="brand-input"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Item Name"
                      value={item.itemName}
                      onChange={(e) => handleItemChange(idx, 'itemName', e.target.value)}
                      className="brand-input col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Unit"
                      value={item.unitLabel}
                      onChange={(e) => handleItemChange(idx, 'unitLabel', e.target.value)}
                      className="brand-input"
                    />
                    <input
                      type="number"
                      min="1"
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      className="brand-input"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Unit Price"
                      value={item.unitPriceBirr}
                      onChange={(e) => handleItemChange(idx, 'unitPriceBirr', e.target.value)}
                      className="brand-input"
                    />
                  </div>
                ))}
                <div className="flex justify-end gap-4 pt-2 border-t border-slate-200 dark:border-slate-700 font-bold">
                  <span>SubTotal: {formatBirr(liveSubTotal)}</span>
                  <span className="text-[#00ced1]">Grand Total: {formatBirr(liveGrandTotal)}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.remark', 'Remark')}
                  </label>
                  <input
                    type="text"
                    placeholder="Additional remark"
                    value={form.remark}
                    onChange={(e) => setForm({ ...form, remark: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.common.evidenceNote', 'Evidence Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    placeholder="Enter optional evidence note"
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                >
                  Save Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DetailModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Budget Request • ${detailTarget?.budgetNumber || ''}`}
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#152238]">
              <div>
                <span className="text-slate-400 block">SubTotal</span>
                <span className="font-bold">{formatBirr(detailTarget.subTotalBirr)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">VAT</span>
                <span className="font-bold">{formatBirr(detailTarget.vatBirr)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Grand Total</span>
                <span className="font-bold text-[#00ced1]">
                  {formatBirr(detailTarget.grandTotalBirr)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Approval</span>
                <StatusBadge value={detailTarget.approvalStatus} />
              </div>
            </div>
            <div>
              <h4 className="font-extrabold mb-1.5">Line Items</h4>
              <div className="space-y-1">
                {(detailTarget.items || []).map((it, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#152238]"
                  >
                    <span>
                      {it.itemNumber}. {it.itemName} ({it.quantity} {it.unitLabel})
                    </span>
                    <span className="font-bold">{formatBirr(it.totalPriceBirr)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-extrabold mb-1.5">Approval History</h4>
              <ApprovalHistoryList history={detailTarget.approvalHistory} />
            </div>
          </div>
        )}
      </DetailModal>

      <ApprovalActionModal
        isOpen={Boolean(approvalTarget)}
        onClose={() => setApprovalTarget(null)}
        title={`Budget Approval: ${approvalTarget?.budgetNumber || ''}`}
        canDecide={isLead}
        onSubmit={async ({ action, comment }) => {
          await marketingService.budgetRequests.approve(approvalTarget._id, { action, comment });
          fetchItems();
        }}
      />

      <EvidenceDrawer
        isOpen={Boolean(evidenceTarget)}
        onClose={() => setEvidenceTarget(null)}
        entityType="MarketingBudgetRequest"
        entityId={evidenceTarget?._id}
        entityTitle={evidenceTarget?.budgetNumber}
      />

      <MarketingCommentsDrawer
        isOpen={Boolean(commentTarget)}
        onClose={() => setCommentTarget(null)}
        title={`Budget Discussion • ${commentTarget?.budgetNumber || ''}`}
        comments={commentTarget?.comments || []}
        onAddComment={async (message) => {
          const res = await marketingService.budgetRequests.addComment(commentTarget._id, {
            message
          });
          if (res.success) setCommentTarget((p) => ({ ...p, comments: res.comments }));
        }}
        onEditComment={async (cid, message) => {
          await marketingService.budgetRequests.editComment(commentTarget._id, cid, { message });
          const refreshed = await marketingService.budgetRequests.get(commentTarget._id);
          if (refreshed.success) setCommentTarget(refreshed.data);
        }}
      />
    </div>
  );
}
