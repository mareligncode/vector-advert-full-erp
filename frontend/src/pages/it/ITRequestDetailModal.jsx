import { useEffect, useId, useState } from 'react';
import {
  Paperclip,
  ShieldAlert,
  Clock,
  CheckCircle2,
  RotateCcw,
  Ban,
  Send,
  History
} from 'lucide-react';
import NativeDialog from '../communication/components/NativeDialog';
import itService from '../../services/itService';
import { useAuth } from '../../context/AuthContext';
import {
  IT_STATUS_STYLES,
  IT_PRIORITY_STYLES,
  IT_APPROVAL_STYLES,
  formatITLabel,
  getSubcategoryLabel
} from './itConstants';

export default function ITRequestDetailModal({
  requestId,
  onClose,
  onUpdated
}) {
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const commentInputId = useId();
  const verifyInputId = useId();

  useEffect(() => {
    if (!requestId) return undefined;
    let active = true;

    itService
      .getRequestById(requestId)
      .then((res) => {
        if (active && res?.success) {
          setTicket(res.data);
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.response?.data?.message || 'Failed to load IT request details');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestId]);

  const handleClose = () => {
    setTicket(null);
    setCommentBody('');
    setVerifyFeedback('');
    setErrorMsg('');
    onClose?.();
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!ticket || !commentBody.trim()) return;
    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.addComment(ticket._id, {
        body: commentBody.trim(),
        isInternal: false
      });
      if (res?.success) {
        setTicket(res.data);
        setCommentBody('');
        await onUpdated?.(res.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to post comment');
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerify = async (verified) => {
    if (!ticket) return;
    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.verifyRequest(ticket._id, {
        verified,
        feedback: verifyFeedback.trim(),
        closeImmediately: verified
      });
      if (res?.success) {
        setTicket(res.data);
        setVerifyFeedback('');
        await onUpdated?.(res.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Verification action failed');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!ticket) return;
    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.updateStatus(ticket._id, {
        status: 'cancelled',
        note: 'Cancelled by requester'
      });
      if (res?.success) {
        setTicket(res.data);
        await onUpdated?.(res.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to cancel request');
    } finally {
      setActionBusy(false);
    }
  };

  const isRequester =
    ticket &&
    String(ticket.requestedByUserId?._id || ticket.requestedByUserId) === String(user?._id);

  const canCancel =
    isRequester &&
    ['submitted', 'under_review', 'approved', 'assigned', 'waiting'].includes(ticket?.status);

  const canVerify = isRequester && ticket?.status === 'completed';

  return (
    <NativeDialog
      isOpen={Boolean(requestId)}
      onClose={handleClose}
      title={ticket ? `${ticket.requestNo} — ${ticket.title}` : 'IT Service Request Details'}
      maxWidthClass="max-w-2xl"
    >
      {loading && !ticket ? (
        <div className="py-10 text-center text-xs text-slate-500">Loading request details...</div>
      ) : (
        <div className="space-y-5 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
              {errorMsg}
            </div>
          )}

          {ticket && (
            <>
              {/* Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]">
                  {ticket.category} • {getSubcategoryLabel(ticket.category, ticket.subcategory)}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    IT_STATUS_STYLES[ticket.status] || ''
                  }`}
                >
                  {formatITLabel(ticket.status)}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    IT_PRIORITY_STYLES[ticket.priority] || ''
                  }`}
                >
                  {ticket.priority}
                </span>
                {ticket.approvalRequired && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      IT_APPROVAL_STYLES[ticket.approvalStatus] || ''
                    }`}
                  >
                    Approval: {formatITLabel(ticket.approvalStatus)}
                  </span>
                )}
                {ticket.isConfidential && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-500/15 text-rose-500">
                    <ShieldAlert className="w-3 h-3" />
                    Confidential
                  </span>
                )}
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/80 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Submitted
                  </span>
                  <span className="font-semibold">
                    {new Date(ticket.requestDate).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Department
                  </span>
                  <span className="font-semibold">{ticket.department}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Assigned To
                  </span>
                  <span className="font-semibold">
                    {ticket.assignedToUserId?.email || 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    SLA Target
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Clock className="w-3 h-3 text-[#00ced1]" />
                    {ticket.slaDueAt ? new Date(ticket.slaDueAt).toLocaleString() : '—'}
                  </span>
                </div>
                {ticket.assetId && (
                  <div className="sm:col-span-2">
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Linked Asset
                    </span>
                    <span className="font-semibold">
                      {ticket.assetId.assetTag} — {ticket.assetId.name}
                    </span>
                  </div>
                )}
              </div>

              {/* Description & Notes */}
              <div className="space-y-2">
                <h2 className="font-black text-slate-900 dark:text-white">Description</h2>
                <p className="whitespace-pre-wrap text-slate-600 dark:text-slate-300 leading-relaxed">
                  {ticket.description}
                </p>
                {ticket.notes && (
                  <p className="text-[11px] text-slate-500">
                    <strong>Notes:</strong> {ticket.notes}
                  </p>
                )}
              </div>

              {ticket.waitingReason && ticket.status === 'waiting' && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300">
                  <strong>Waiting Reason:</strong> {formatITLabel(ticket.waitingReason)}
                </div>
              )}

              {ticket.rejectionReason && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-500">
                  <strong>Rejection Reason:</strong> {ticket.rejectionReason}
                </div>
              )}

              {ticket.resolution && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-1">
                  <div className="font-black text-emerald-700 dark:text-emerald-300">
                    Resolution Summary
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                    {ticket.resolution}
                  </p>
                </div>
              )}

              {ticket.attachments?.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="font-black text-slate-900 dark:text-white">Attachments</h3>
                  <div className="space-y-1">
                    {ticket.attachments.map((att, idx) => (
                      <a
                        key={att._id || idx}
                        href={att.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[#00ced1] hover:underline truncate"
                      >
                        <Paperclip className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{att.originalName || att.fileName}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Requester Verification Panel */}
              {canVerify && (
                <div className="p-4 rounded-2xl bg-[#00ced1]/10 border border-[#00ced1]/30 space-y-3">
                  <div className="font-black text-slate-900 dark:text-white">
                    Confirm Resolution
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    IT has marked this request as completed. Please verify whether the issue is resolved or reopen it.
                  </p>
                  <label htmlFor={verifyInputId} className="sr-only">
                    Verification feedback
                  </label>
                  <input
                    id={verifyInputId}
                    type="text"
                    value={verifyFeedback}
                    onChange={(e) => setVerifyFeedback(e.target.value)}
                    placeholder="Optional feedback or reason for reopening..."
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleVerify(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white font-black cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verify &amp; Close</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleVerify(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reopen Request</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Comments */}
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h3 className="font-black text-slate-900 dark:text-white">
                  Comments ({ticket.comments?.length || 0})
                </h3>
                {ticket.comments?.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {ticket.comments.map((c) => (
                      <div
                        key={c._id}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/80 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="font-bold text-slate-700 dark:text-slate-200">
                            {c.author?.email || 'User'}
                          </span>
                          <span>{new Date(c.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                          {c.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddComment} className="flex items-center gap-2">
                  <label htmlFor={commentInputId} className="sr-only">
                    Add comment
                  </label>
                  <input
                    id={commentInputId}
                    type="text"
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Write a comment or follow-up update..."
                    className="flex-1 p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="submit"
                    disabled={actionBusy || !commentBody.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Post</span>
                  </button>
                </form>
              </div>

              {/* Status History */}
              {ticket.statusHistory?.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#00ced1]" />
                    <span>Activity History</span>
                  </h3>
                  <ul className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {ticket.statusHistory.map((h) => (
                      <li key={h._id} className="flex items-start justify-between gap-2">
                        <span>
                          <strong className="text-slate-700 dark:text-slate-200">
                            {formatITLabel(h.action)}
                          </strong>
                          {h.toStatus ? ` → ${formatITLabel(h.toStatus)}` : ''}
                          {h.note ? ` (${h.note})` : ''}
                        </span>
                        <span className="shrink-0 text-[10px]">
                          {new Date(h.timestamp).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {canCancel && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 text-rose-500 font-bold hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>Cancel Request</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </NativeDialog>
  );
}
