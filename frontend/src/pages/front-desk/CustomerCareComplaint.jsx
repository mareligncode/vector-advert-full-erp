import React, { useState, useEffect } from 'react';
import { AlertTriangle, Plus, CheckCircle2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
import { complaintService } from '../../services/postSalesService';
import { clientService } from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function CustomerCareComplaint() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [complaints, setComplaints] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clientId, setClientId] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('medium_functional_glitch');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [cmpRes, clRes] = await Promise.allSettled([
        complaintService.getComplaints({ limit: 100 }),
        clientService.getClients({ limit: 100 })
      ]);
      if (cmpRes.status === 'fulfilled' && cmpRes.value?.success) setComplaints(cmpRes.value.data || []);
      if (clRes.status === 'fulfilled' && clRes.value?.success) setClients(clRes.value.data || []);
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
      const res = await complaintService.createComplaint({
        clientId,
        complaintSubject: subject.trim(),
        detailedDescription: description.trim(),
        severity
      });
      if (res.success) {
        setIsModalOpen(false);
        setClientId('');
        setSubject('');
        setDescription('');
        fetchAll();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to log complaint');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolve = async (e) => {
    e.preventDefault();
    if (!resolveTarget) return;
    try {
      setSubmitting(true);
      const res = await complaintService.resolveComplaint(resolveTarget._id, {
        resolutionNotes: resolutionNotes.trim()
      });
      if (res.success) {
        setResolveTarget(null);
        setResolutionNotes('');
        fetchAll();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to resolve complaint');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <AlertTriangle className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኛ ቅሬታ' : 'Complaint'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic ? 'የደንበኞችን ቅሬታ ይመዝግቡ እና ይፍቱ።' : 'Track and resolve client complaints.'}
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
          <span>{isAmharic ? 'ቅሬታ መዝግብ' : 'Log Complaint'}</span>
        </button>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading complaints...</div>
        ) : complaints.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No complaints logged yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Subject</th>
                <th className="py-3.5 px-4">Severity</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {complaints.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4 font-bold">{c.client?.displayName || 'Client'}</td>
                  <td className="py-3.5 px-4 font-semibold">{c.subject || c.title || '-'}</td>
                  <td className="py-3.5 px-4 capitalize font-bold">{c.severity || 'medium'}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={c.status || 'pending'} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <EvidenceButton entityType="CustomerComplaint" entityId={c._id} entityTitle={`Complaint — ${c.complaintNumber || c.subject || c._id}`} className="inline-flex items-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 mr-1 cursor-pointer" />
                    {c.status !== 'resolved' && c.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() => {
                          setResolveTarget(c);
                          setResolutionNotes('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Resolve</span>
                      </button>
                    )}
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
              <h2 className="font-black text-base">Log Customer Complaint</h2>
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
                <label className="block font-bold mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Severity</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="low_minor_cosmetic">Low (Minor Cosmetic)</option>
                  <option value="medium_functional_glitch">Medium (Functional Glitch)</option>
                  <option value="high_safety_or_electrical">High (Safety / Electrical)</option>
                  <option value="critical_brand_emergency">Critical (Brand Emergency)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Log Complaint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resolveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">Resolve Complaint</h2>
              <button type="button" onClick={() => setResolveTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleResolve} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Resolution Notes *</label>
                <textarea
                  rows={3}
                  required
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setResolveTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-emerald-500 text-white font-black cursor-pointer disabled:opacity-50">
                  {submitting ? 'Resolving...' : 'Mark Resolved'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
