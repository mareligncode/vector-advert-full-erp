import { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  CheckCircle2,
  Ban,
  ShieldAlert,
  Eye
} from 'lucide-react';
import itService from '../../services/itService';
import ITRequestDetailModal from './ITRequestDetailModal';
import { IT_PRIORITY_STYLES, getSubcategoryLabel } from './itConstants';

export default function ITApprovalsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState(null);

  const loadApprovals = useCallback(async () => {
    try {
      const res = await itService.getRequests({ approvalStatus: 'pending', limit: 60 });
      if (res?.success) {
        const activePending = (res.data || []).filter(
          (r) => !['rejected', 'cancelled', 'closed'].includes(r.status)
        );
        setRequests(activePending);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    itService
      .getRequests({ approvalStatus: 'pending', limit: 60 })
      .then((res) => {
        if (active && res?.success) {
          setRequests(
            (res.data || []).filter(
              (r) => !['rejected', 'cancelled', 'closed'].includes(r.status)
            )
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleApprove = async (id) => {
    try {
      setBusyId(id);
      setErrorMsg('');
      await itService.reviewApproval(id, { action: 'approved', comment: 'Approved' });
      await loadApprovals();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Approval failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async (e, id) => {
    e.preventDefault();
    if (!rejectReason.trim()) return;
    try {
      setBusyId(id);
      setErrorMsg('');
      await itService.reviewApproval(id, {
        action: 'rejected',
        comment: rejectReason.trim()
      });
      setRejectingId(null);
      setRejectReason('');
      await loadApprovals();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Rejection failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-[#00ced1]" />
          <span>IT Approval Inbox</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Review pending requests for new hardware, equipment disposal, system changes, and security access
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-500 py-10 text-center">Loading pending approvals...</div>
      ) : requests.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No pending IT approvals right now.
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((item) => (
            <div
              key={item._id}
              className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 space-y-3 shadow-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-black text-[#008182] dark:text-[#00ced1]">
                      {item.requestNo}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                      {item.category} • {getSubcategoryLabel(item.category, item.subcategory)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        IT_PRIORITY_STYLES[item.priority] || ''
                      }`}
                    >
                      {item.priority}
                    </span>
                    {item.isConfidential && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500">
                        <ShieldAlert className="w-3 h-3" />
                        Confidential
                      </span>
                    )}
                  </div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                  <div className="text-[11px] text-slate-400">
                    Requested by {item.requestedByUserId?.email || 'User'} ({item.department}) •{' '}
                    {new Date(item.requestDate).toLocaleString()}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedRequestId(item._id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Details</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item._id}
                    onClick={() => handleApprove(item._id)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-500 text-white hover:brightness-95 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item._id}
                    onClick={() => {
                      setRejectingId(rejectingId === item._id ? null : item._id);
                      setRejectReason('');
                    }}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>

              {rejectingId === item._id && (
                <form
                  onSubmit={(e) => handleRejectSubmit(e, item._id)}
                  className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2 text-xs"
                >
                  <input
                    type="text"
                    required
                    autoFocus
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Enter rejection reason..."
                    className="flex-1 p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="submit"
                    disabled={busyId === item._id || !rejectReason.trim()}
                    className="px-4 py-2 rounded-xl bg-rose-500 text-white font-black cursor-pointer disabled:opacity-50"
                  >
                    Confirm Reject
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}

      <ITRequestDetailModal
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        onUpdated={loadApprovals}
      />
    </div>
  );
}
