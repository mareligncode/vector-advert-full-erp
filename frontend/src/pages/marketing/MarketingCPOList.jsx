import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, Trash2, Edit2, X, Paperclip } from 'lucide-react';
import { marketingService } from '../../services/marketingService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MARKETING_LEAD_ROLES } from '../../utils/rbac';
import { formatDate, formatBirr } from './components/MarketingBadges';

const EMPTY_FORM = {
  tenderID: '',
  recordDate: '',
  submissionDate: '',
  tenderReferenceNumber: '',
  organizationName: '',
  organizationAddress: '',
  cpoNumber: '',
  cpoAmountBirr: 0,
  bankName: '',
  status: 'collected'
};

export default function MarketingCPOList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isLead = hasAnyRole(user, MARKETING_LEAD_ROLES);

  const [items, setItems] = useState([]);
  const [tenders, setTenders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const [cpoRes, tenderRes] = await Promise.all([
        marketingService.cpoRecords.list({ search: search || undefined }),
        marketingService.tenders.list({ limit: 100 })
      ]);
      if (cpoRes.success) setItems(cpoRes.data || []);
      if (tenderRes.success) setTenders(tenderRes.data || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      recordDate: form.recordDate || undefined,
      submissionDate: form.submissionDate || undefined,
      cpoAmountBirr: Number(form.cpoAmountBirr || 0)
    };
    if (editing) {
      await marketingService.cpoRecords.update(editing._id, payload);
    } else {
      await marketingService.cpoRecords.create(payload);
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
            {t('marketing.nav.cpo', 'Tender CPO Records')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('marketing.cpo.subtitle', 'Track CPO instruments issued, submitted, and returned per tender')}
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
          <span>{t('marketing.cpo.newBtn', 'New CPO Record')}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0e1626] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('marketing.cpo.searchPlaceholder', 'Search record number, CPO #, organization, or bank...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">{t('marketing.cpo.recordCol', 'Record #')}</th>
                <th className="py-3 px-4">{t('marketing.cpo.tenderOrgCol', 'Tender & Organization')}</th>
                <th className="py-3 px-4">{t('marketing.cpo.cpoBankCol', 'CPO # & Bank')}</th>
                <th className="py-3 px-4">{t('marketing.cpo.amountCol', 'Amount (ETB)')}</th>
                <th className="py-3 px-4">{t('marketing.cpo.submissionCol', 'Submission')}</th>
                <th className="py-3 px-4">{t('marketing.common.status', 'Status')}</th>
                <th className="py-3 px-4 text-right">{t('marketing.common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    {t('marketing.common.loading', 'Loading...')}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    {t('marketing.common.noRecords', 'No records found.')}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {item.recordNumber}
                      <div className="text-[10px] text-slate-400">{formatDate(item.recordDate)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.tenderID?.title || item.organizationName || '—'}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {item.tenderID?.tenderCode || item.tenderReferenceNumber || ''}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold">{item.cpoNumber || '—'}</div>
                      <div className="text-[10px] text-slate-400">{item.bankName || '—'}</div>
                    </td>
                    <td className="py-3 px-4 font-bold">{formatBirr(item.cpoAmountBirr)}</td>
                    <td className="py-3 px-4 text-slate-500">{formatDate(item.submissionDate)}</td>
                    <td className="py-3 px-4">
                      <select
                        value={item.status}
                        onChange={async (e) => {
                          await marketingService.cpoRecords.updateStatus(item._id, e.target.value);
                          fetchItems();
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-[11px] font-bold"
                      >
                        {['collected', 'submitted', 'returned', 'cancelled'].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#00ced1] cursor-pointer"
                          title="Attachments (Evidence)"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setForm({
                              tenderID: item.tenderID?._id || item.tenderID || '',
                              recordDate: item.recordDate ? item.recordDate.slice(0, 10) : '',
                              submissionDate: item.submissionDate
                                ? item.submissionDate.slice(0, 10)
                                : '',
                              tenderReferenceNumber: item.tenderReferenceNumber || '',
                              organizationName: item.organizationName || '',
                              organizationAddress: item.organizationAddress || '',
                              cpoNumber: item.cpoNumber || '',
                              cpoAmountBirr: item.cpoAmountBirr ?? 0,
                              bankName: item.bankName || '',
                              status: item.status || 'collected'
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
                              if (window.confirm('Delete CPO record?')) {
                                await marketingService.cpoRecords.remove(item._id);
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
          <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.recordNumber}` : 'New Tender CPO Record'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.tenderLabel', 'Tender *')}
                  </label>
                  <select
                    required
                    value={form.tenderID}
                    onChange={(e) => {
                      const tItem = tenders.find((item) => item._id === e.target.value);
                      setForm({
                        ...form,
                        tenderID: e.target.value,
                        tenderReferenceNumber: tItem?.tenderReferenceNumber || form.tenderReferenceNumber,
                        organizationName: tItem?.organizationName || form.organizationName,
                        organizationAddress: tItem?.organizationAddress || form.organizationAddress,
                        cpoAmountBirr: tItem?.cpoAmountBirr ?? form.cpoAmountBirr
                      });
                    }}
                    className="brand-input"
                  >
                    <option value="">Select Tender...</option>
                    {tenders.map((tItem) => (
                      <option key={tItem._id} value={tItem._id}>
                        {tItem.tenderCode} — {tItem.title}
                      </option>
                    ))}
                  </select>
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
                    {['collected', 'submitted', 'returned', 'cancelled'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.refNumLabel', 'Tender Reference Number')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TND-2026-001"
                    value={form.tenderReferenceNumber}
                    onChange={(e) => setForm({ ...form, tenderReferenceNumber: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.orgNameLabel', 'Organization Name')}
                  </label>
                  <input
                    type="text"
                    placeholder="Issuing organization"
                    value={form.organizationName}
                    onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {t('marketing.cpo.orgAddressLabel', 'Organization Address')}
                </label>
                <input
                  type="text"
                  placeholder="Address / City"
                  value={form.organizationAddress}
                  onChange={(e) => setForm({ ...form, organizationAddress: e.target.value })}
                  className="brand-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.cpoNumberLabel', 'CPO Number *')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter CPO number"
                    value={form.cpoNumber}
                    onChange={(e) => setForm({ ...form, cpoNumber: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.bankNameLabel', 'Bank Name')}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Commercial Bank of Ethiopia"
                    value={form.bankName}
                    onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                    className="brand-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.cpoAmountLabel', 'CPO Amount (ETB) *')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="0"
                    value={form.cpoAmountBirr}
                    onChange={(e) => setForm({ ...form, cpoAmountBirr: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.recordDateLabel', 'Record Date')}
                  </label>
                  <input
                    type="date"
                    value={form.recordDate}
                    onChange={(e) => setForm({ ...form, recordDate: e.target.value })}
                    className="brand-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {t('marketing.cpo.submissionDateLabel', 'Submission Date')}
                  </label>
                  <input
                    type="date"
                    value={form.submissionDate}
                    onChange={(e) => setForm({ ...form, submissionDate: e.target.value })}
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
                  Save CPO
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {evidenceTarget && (
        <EvidenceDrawer
          isOpen={Boolean(evidenceTarget)}
          onClose={() => setEvidenceTarget(null)}
          entityType="TenderCPORecord"
          entityId={evidenceTarget._id}
          entityTitle={`Tender CPO — ${evidenceTarget.cpoNumber || evidenceTarget.recordNumber || evidenceTarget._id}`}
        />
      )}
    </div>
  );
}
