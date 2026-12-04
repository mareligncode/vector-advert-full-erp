import React, { useState, useEffect } from 'react';
import { MessageSquare, Plus, Star, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { feedbackService } from '../../services/postSalesService';
import { clientService } from '../../services/frontDeskService';
import { storeRequestService } from '../../services/storeRequestService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function CustomerCareFeedback() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [feedbacks, setFeedbacks] = useState([]);
  const [clients, setClients] = useState([]);
  const [jobOrders, setJobOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clientId, setClientId] = useState('');
  const [jobOrderId, setJobOrderId] = useState('');
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [fbRes, clRes, joRes] = await Promise.allSettled([
        feedbackService.getFeedbacks({ limit: 100 }),
        clientService.getClients({ limit: 100 }),
        storeRequestService.getJobOrders({ limit: 100 })
      ]);
      if (fbRes.status === 'fulfilled' && fbRes.value?.success) setFeedbacks(fbRes.value.data || []);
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
      const res = await feedbackService.createFeedback({
        clientId,
        jobOrderId,
        ratings: { overallSatisfactionScore: Number(rating) },
        clientComments: comments.trim()
      });
      if (res.success) {
        setIsModalOpen(false);
        setClientId('');
        setJobOrderId('');
        setRating(5);
        setComments('');
        fetchAll();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record feedback');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <MessageSquare className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኛ አስተያየት' : 'Feedback'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic ? 'የደንበኞችን አስተያየት እና ግምገማ ይመዝግቡ።' : 'Collect and review client feedback.'}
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
          <span>{isAmharic ? 'አስተያየት መዝግብ' : 'Record Feedback'}</span>
        </button>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading feedback...</div>
        ) : feedbacks.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No customer feedback recorded yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Rating</th>
                <th className="py-3.5 px-4">Comments</th>
                <th className="py-3.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {feedbacks.map((fb) => (
                <tr key={fb._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4 font-bold">{fb.client?.displayName || 'Client'}</td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{fb.rating || 5} / 5</span>
                    </span>
                  </td>
                  <td className="py-3.5 px-4 max-w-md truncate">{fb.comments || fb.summary || '-'}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={fb.status || 'active'} />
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
              <h2 className="font-black text-base">Record Customer Feedback</h2>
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
                <label className="block font-bold mb-1">Rating (1-5) *</label>
                <select
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>
                      {r} Stars
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Comments *</label>
                <textarea
                  rows={3}
                  required
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Save Feedback'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
