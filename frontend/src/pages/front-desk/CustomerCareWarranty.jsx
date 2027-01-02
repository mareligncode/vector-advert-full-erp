import React, { useState, useEffect } from 'react';
import { ShieldCheck, Plus, X, Eye, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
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

  const [viewClaim, setViewClaim] = useState(null);
  const [fulfillTarget, setFulfillTarget] = useState(null);
  const [fulfillStatus, setFulfillStatus] = useState('repaired_on_site');
  const [resolutionCost, setResolutionCost] = useState('0');
  const [clientSignedOff, setClientSignedOff] = useState(false);
  const [witnessName, setWitnessName] = useState('');
  const [fulfillError, setFulfillError] = useState('');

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
    const trimmedDescription = issueDescription.trim();
    if (!trimmedDescription) {
      setError('Issue description is required');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      const res = await warrantyService.createWarrantyClaim({
        clientId,
        jobOrderId,
        failedComponent,
        defectDescription: trimmedDescription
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

  const openFulfillModal = (claim) => {
    setFulfillTarget(claim);
    setFulfillStatus(claim.status === 'claim_approved' ? 'parts_dispatched' : 'repaired_on_site');
    setResolutionCost(String(claim.fulfillment?.claimResolutionCostETB || 0));
    setClientSignedOff(Boolean(claim.clientHandoverSignOff?.isSatisfactorilyRepaired));
    setWitnessName(claim.clientHandoverSignOff?.clientWitnessName || '');
    setFulfillError('');
  };

  const handleFulfill = async (e) => {
    e.preventDefault();
    if (!fulfillTarget) return;
    try {
      setSubmitting(true);
      setFulfillError('');
      const payload = {
        status: fulfillStatus,
        claimResolutionCostETB: Number(resolutionCost || 0)
      };
      if (clientSignedOff) {
        payload.clientHandoverSignOff = {
          isSatisfactorilyRepaired: true,
          clientWitnessName: witnessName.trim()
        };
      }
      const res = await warrantyService.fulfillWarrantyClaim(fulfillTarget._id, payload);
      if (res.success) {
        setFulfillTarget(null);
        fetchAll();
      }
    } catch (err) {
      setFulfillError(err.response?.data?.message || 'Failed to update warranty claim');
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
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {claims.map((w) => (
                <tr key={w._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4 font-black text-[#00ced1]">{w.claimCode || w.claimNumber || w._id?.slice(-6)}</td>
                  <td className="py-3.5 px-4 font-bold">{w.clientId?.displayName || w.client?.displayName || 'Client'}</td>
                  <td className="py-3.5 px-4 max-w-md truncate">{w.defectDescription || w.issueDescription || w.description || '-'}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={w.status || 'claim_submitted'} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewClaim(w)}
                        title="View Details"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <EvidenceButton entityType="WarrantyClaim" entityId={w._id} entityTitle={`Warranty Claim — ${w.claimNumber || w._id}`} />
                      {w.status !== 'closed' && w.status !== 'claim_rejected' && (
                        <button
                          type="button"
                          onClick={() => openFulfillModal(w)}
                          title="Fulfill / Update Claim"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-bold cursor-pointer"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Fulfill</span>
                        </button>
                      )}
                    </div>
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
                  {clients.map((c) => {
                    const code = c.clientCode || c.clientNumber;
                    return (
                      <option key={c._id} value={c._id}>
                        {c.displayName}{code ? ` (${code})` : ''}
                      </option>
                    );
                  })}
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
                  {jobOrders.map((jo) => {
                    const title = jo.projectTitle || jo.title;
                    return (
                      <option key={jo._id} value={jo._id}>
                        {jo.jobOrderNumber}{title ? ` - ${title}` : ''}
                      </option>
                    );
                  })}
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
      {viewClaim && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">{viewClaim.claimCode || 'Warranty Claim'}</h2>
              <button type="button" onClick={() => setViewClaim(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Client</span>
                <span className="font-bold text-right">{viewClaim.clientId?.displayName || 'Client'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Job Order</span>
                <span className="font-bold text-right">{viewClaim.jobOrderNumber || viewClaim.jobOrderId?.jobOrderNumber || '-'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Failed Component</span>
                <span className="font-bold capitalize text-right">{(viewClaim.failedComponent || '-').replace(/_/g, ' ')}</span>
              </div>
              <div className="flex justify-between gap-2 items-center">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={viewClaim.status || 'claim_submitted'} size="sm" />
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Coverage</span>
                <span className={`font-bold text-right ${viewClaim.isCoveredUnderActiveWarranty ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {viewClaim.isCoveredUnderActiveWarranty ? 'Covered' : 'Not Covered'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block mb-1">Issue Description</span>
                <p className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] text-slate-700 dark:text-slate-200">
                  {viewClaim.defectDescription || '-'}
                </p>
              </div>
              {viewClaim.rejectionReasonNotes && (
                <div>
                  <span className="text-slate-500 block mb-1">Rejection Notes</span>
                  <p className="p-3 rounded-xl bg-rose-500/10 text-rose-500">
                    {viewClaim.rejectionReasonNotes}
                  </p>
                </div>
              )}
              {viewClaim.fulfillment?.claimResolutionCostETB > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Resolution Cost</span>
                  <span className="font-bold">{viewClaim.fulfillment.claimResolutionCostETB} ETB</span>
                </div>
              )}
              {viewClaim.clientHandoverSignOff?.isSatisfactorilyRepaired && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Client Witness</span>
                  <span className="font-bold">{viewClaim.clientHandoverSignOff.clientWitnessName || 'Signed Off'}</span>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                {viewClaim.status !== 'closed' && viewClaim.status !== 'claim_rejected' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewClaim;
                      setViewClaim(null);
                      openFulfillModal(target);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                  >
                    Fulfill / Update
                  </button>
                )}
                <button type="button" onClick={() => setViewClaim(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {fulfillTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">Fulfill Claim: {fulfillTarget.claimCode}</h2>
              <button type="button" onClick={() => setFulfillTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleFulfill} className="p-6 space-y-4 text-xs">
              {fulfillError && <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 font-semibold">{fulfillError}</div>}
              <div>
                <label className="block font-bold mb-1">Status</label>
                <select
                  value={fulfillStatus}
                  onChange={(e) => setFulfillStatus(e.target.value)}
                  disabled={clientSignedOff}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] disabled:opacity-50"
                >
                  <option value="parts_dispatched">Parts Dispatched</option>
                  <option value="repaired_on_site">Repaired On Site</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Resolution Cost (ETB)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={resolutionCost}
                  onChange={(e) => setResolutionCost(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                />
              </div>
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={clientSignedOff}
                  onChange={(e) => setClientSignedOff(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Client Handover Sign-Off (Closes Claim)</span>
              </label>
              {clientSignedOff && (
                <div>
                  <label className="block font-bold mb-1">Client Witness Name *</label>
                  <input
                    type="text"
                    required
                    value={witnessName}
                    onChange={(e) => setWitnessName(e.target.value)}
                    placeholder="Full name of client representative"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setFulfillTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Save Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
