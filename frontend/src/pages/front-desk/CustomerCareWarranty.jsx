import React, { useState, useEffect } from 'react';
import { ShieldCheck, Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { warrantyService } from '../../services/postSalesService';
import { clientService } from '../../services/frontDeskService';
import { storeRequestService } from '../../services/storeRequestService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function CustomerCareWarranty() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [claims, setClaims] = useState([]);
  const [clients, setClients] = useState([]);
  const [jobOrders, setJobOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clientId, setClientId] = useState('');
  const [jobOrderId, setJobOrderId] = useState('');
  const [failedComponent, setFailedComponent] = useState('led_modules');
  const [issueDescription, setIssueDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [wRes, clRes, joRes] = await Promise.allSettled([
        warrantyService.getWarrantyClaims({ limit: 100 }),
        clientService.getClients({ limit: 100 }),
        storeRequestService.getJobOrders({ limit: 100 })
      ]);
      if (wRes.status === 'fulfilled' && wRes.value?.success) setClaims(wRes.value.data || []);
      if (clRes.status === 'fulfilled' && clRes.value?.success) setClients(clRes.value.data || []);
      if (joRes.status === 'fulfilled' && joRes.value?.success) setJobOrders(joRes.value.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const res = await warrantyService.createWarrantyClaim({
        clientId,
        jobOrderId,
        failedComponent,
        defectDescription: issueDescription.trim()
      });
      if (res.success) {
        setIsModalOpen(false);
        setClientId('');
        setJobOrderId('');
        setFailedComponent('led_modules');
        setIssueDescription('');
        fetchAll();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register warranty claim');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'ዋስትና (Warranty)' : 'Warranty'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic ? 'የምርት እና የአገልግሎት ዋስትናዎችን ያስተዳድሩ።' : 'Manage product and service warranty claims.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError('');
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'የዋስትና ጥያቄ መዝግብ' : 'New Warranty Claim'}</span>
        </button>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading warranty claims...</div>
        ) : claims.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No warranty claims registered yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Claim #</th>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Issue</th>
                <th className="py-3.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {claims.map((w) => (
                <tr key={w._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4 font-black text-[#00ced1]">{w.claimNumber || w._id?.slice(-6)}</td>
                  <td className="py-3.5 px-4 font-bold">{w.client?.displayName || 'Client'}</td>
                  <td className="py-3.5 px-4 max-w-md truncate">{w.issueDescription || w.description || '-'}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={w.status || 'pending'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">Register Warranty Claim</h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              {error && <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 font-semibold">{error}</div>}
              <div>
                <label className="block font-bold mb-1">Client *</label>
                <select
                  required
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="">-- Select Client --</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.displayName} ({c.clientNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Job Order *</label>
                <select
                  required
                  value={jobOrderId}
                  onChange={(e) => setJobOrderId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="">-- Select Job Order --</option>
                  {jobOrders.map((jo) => (
                    <option key={jo._id} value={jo._id}>
                      {jo.jobOrderNumber} {jo.title ? `- ${jo.title}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Failed Component *</label>
                <select
                  value={failedComponent}
                  onChange={(e) => setFailedComponent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="led_modules">LED Modules</option>
                  <option value="power_supply_transformer">Power Supply / Transformer</option>
                  <option value="silicone_neon_flex">Silicone Neon Flex</option>
                  <option value="acrylic_face_or_letter">Acrylic Face / Letter</option>
                  <option value="structural_frame_or_bracket">Structural Frame / Bracket</option>
                  <option value="wiring_connection">Wiring Connection</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Issue Description *</label>
                <textarea
                  rows={3}
                  required
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Submit Claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
