import { useEffect, useId, useMemo, useState } from 'react';
import {
  Paperclip,
  ShieldAlert,
  Clock,
  CheckCircle2,
  RotateCcw,
  Ban,
  Send,
  History,
  UserCheck,
  Link2,
  Lock
} from 'lucide-react';
import NativeDialog from '../communication/components/NativeDialog';
import itService from '../../services/itService';
import communicationService from '../../services/communicationService';
import storeRequestService from '../../services/storeRequestService';
import procurementService from '../../services/procurementService';
import { useAuth } from '../../context/AuthContext';
import {
  IT_TEAM_ROLES,
  IT_SECURITY_ROLES,
  canManageITQueue,
  canApproveITRequests,
  canViewConfidentialIT,
  hasAnyRole
} from '../../utils/rbac';
import {
  IT_STATUS_STYLES,
  IT_PRIORITY_STYLES,
  IT_APPROVAL_STYLES,
  IT_WAITING_REASONS,
  IT_ALLOWED_TRANSITIONS,
  formatITLabel,
  getSubcategoryLabel
} from './itConstants';

const EXECUTION_STATUS_OPTIONS = [
  'under_review',
  'in_progress',
  'waiting',
  'completed',
  'closed'
];

export default function ITRequestDetailModal({
  requestId,
  onClose,
  onUpdated
}) {
  const { user } = useAuth();
  const isITStaff = canManageITQueue(user);
  const isApprover = canApproveITRequests(user);
  const hasSecurityAccess = canViewConfidentialIT(user);

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [allUsers, setAllUsers] = useState([]);
  const [staffRequests, setStaffRequests] = useState([]);
  const [purchaseRequests, setPurchaseRequests] = useState([]);

  const [approvalComment, setApprovalComment] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [assignNote, setAssignNote] = useState('');

  const [nextStatus, setNextStatus] = useState('');
  const [waitingReason, setWaitingReason] = useState('waiting_on_requester');
  const [resolutionText, setResolutionText] = useState('');
  const [rootCauseText, setRootCauseText] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const [selectedStaffReqId, setSelectedStaffReqId] = useState('');
  const [selectedPurchaseReqId, setSelectedPurchaseReqId] = useState('');

  const [commentBody, setCommentBody] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState('');

  const commentInputId = useId();
  const verifyInputId = useId();
  const assigneeSelectId = useId();
  const statusSelectId = useId();
  const waitingSelectId = useId();
  const resolutionId = useId();

  useEffect(() => {
    if (!requestId) return undefined;
    let active = true;

    itService
      .getRequestById(requestId)
      .then((res) => {
        if (active && res?.success) {
          const data = res.data;
          setTicket(data);
          setAssigneeId(data.assignedToUserId?._id || data.assignedToUserId || '');
          setSelectedStaffReqId(
            data.linkedStaffRequestId?._id || data.linkedStaffRequestId || ''
          );
          setSelectedPurchaseReqId(
            data.linkedPurchaseRequestId?._id || data.linkedPurchaseRequestId || ''
          );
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

  useEffect(() => {
    if (!requestId || (!isITStaff && !isApprover)) return undefined;
    let active = true;

    Promise.allSettled([
      communicationService.getUsers(),
      storeRequestService.getStaffRequests({ limit: 40 }),
      procurementService.getPurchaseRequests({ limit: 40 })
    ]).then(([usersRes, srRes, prRes]) => {
      if (!active) return;
      if (usersRes.status === 'fulfilled' && usersRes.value?.success) {
        setAllUsers(usersRes.value.data || []);
      }
      if (srRes.status === 'fulfilled' && srRes.value?.success) {
        setStaffRequests(srRes.value.data || []);
      }
      if (prRes.status === 'fulfilled' && prRes.value?.success) {
        setPurchaseRequests(prRes.value.data || []);
      }
    });

    return () => {
      active = false;
    };
  }, [requestId, isITStaff, isApprover]);

  const assignableTechs = useMemo(() => {
    const allowedRoleSet = ticket?.isConfidential ? IT_SECURITY_ROLES : IT_TEAM_ROLES;
    return allUsers.filter((u) => hasAnyRole(u, allowedRoleSet));
  }, [allUsers, ticket?.isConfidential]);

  const allowedExecutionStatuses = useMemo(() => {
    if (!ticket) return [];
    const allowed = IT_ALLOWED_TRANSITIONS[ticket.status] || [];
    if (ticket.approvalRequired && ticket.approvalStatus === 'pending') {
      return allowed.filter((s) => !['assigned', 'in_progress', 'completed'].includes(s));
    }
    if (ticket.approvalStatus === 'rejected') return [];
    return EXECUTION_STATUS_OPTIONS.filter((s) => allowed.includes(s));
  }, [ticket]);

  const handleClose = () => {
    setTicket(null);
    setApprovalComment('');
    setAssignNote('');
    setNextStatus('');
    setResolutionText('');
    setRootCauseText('');
    setStatusNote('');
    setCommentBody('');
    setIsInternalComment(false);
    setVerifyFeedback('');
    setErrorMsg('');
    onClose?.();
  };

  const applyUpdatedTicket = async (updatedDoc) => {
    setTicket(updatedDoc);
    setAssigneeId(updatedDoc.assignedToUserId?._id || updatedDoc.assignedToUserId || '');
    await onUpdated?.(updatedDoc);
  };

  const handleApproval = async (action) => {
    if (!ticket) return;
    if (action === 'rejected' && !approvalComment.trim()) {
      setErrorMsg('Please enter a rejection reason before rejecting.');
      return;
    }
    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.reviewApproval(ticket._id, {
        action,
        comment: approvalComment.trim()
      });
      if (res?.success) {
        setApprovalComment('');
        await applyUpdatedTicket(res.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Approval update failed');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!ticket || !assigneeId) return;
    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.assignRequest(ticket._id, {
        assignedToUserId: assigneeId,
        note: assignNote.trim()
      });
      if (res?.success) {
        setAssignNote('');
        await applyUpdatedTicket(res.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to assign request');
    } finally {
      setActionBusy(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    const targetStatus = nextStatus || allowedExecutionStatuses[0];
    if (!ticket || !targetStatus) return;

    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.updateStatus(ticket._id, {
        status: targetStatus,
        waitingReason: targetStatus === 'waiting' ? waitingReason : null,
        resolution: targetStatus === 'completed' ? resolutionText.trim() : '',
        rootCause: targetStatus === 'completed' ? rootCauseText.trim() : '',
        note: statusNote.trim()
      });
      if (res?.success) {
        setNextStatus('');
        setResolutionText('');
        setRootCauseText('');
        setStatusNote('');
        await applyUpdatedTicket(res.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Status update failed');
    } finally {
      setActionBusy(false);
    }
  };

  const handleLinkProcurement = async (e) => {
    e.preventDefault();
    if (!ticket) return;
    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.linkProcurement(ticket._id, {
        linkedStaffRequestId: selectedStaffReqId || null,
        linkedPurchaseRequestId: selectedPurchaseReqId || null
      });
      if (res?.success) {
        await applyUpdatedTicket(res.data);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to link Store/Procurement record');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!ticket || !commentBody.trim()) return;
    try {
      setActionBusy(true);
      setErrorMsg('');
      const res = await itService.addComment(ticket._id, {
        body: commentBody.trim(),
        isInternal: isITStaff ? isInternalComment : false
      });
      if (res?.success) {
        setCommentBody('');
        setIsInternalComment(false);
        await applyUpdatedTicket(res.data);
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
        setVerifyFeedback('');
        await applyUpdatedTicket(res.data);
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
        await applyUpdatedTicket(res.data);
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

  const canApproveThisTicket =
    ticket &&
    ticket.approvalStatus === 'pending' &&
    ['submitted', 'under_review'].includes(ticket.status) &&
    (ticket.isConfidential ? hasSecurityAccess : isApprover);

  const canAssignThisTicket =
    ticket &&
    (ticket.isConfidential ? hasSecurityAccess : isApprover) &&
    !(ticket.approvalRequired && ticket.approvalStatus === 'pending') &&
    !['rejected', 'cancelled', 'closed'].includes(ticket.status);

  const canExecuteThisTicket =
    ticket &&
    isITStaff &&
    (!ticket.isConfidential || hasSecurityAccess) &&
    allowedExecutionStatuses.length > 0;

  const canCancel =
    isRequester &&
    ['submitted', 'under_review', 'approved', 'assigned', 'waiting'].includes(ticket?.status);

  const canVerify =
    (isRequester || isApprover) && ticket?.status === 'completed';

  const effectiveTargetStatus = nextStatus || allowedExecutionStatuses[0] || '';

  return (
    <NativeDialog
      isOpen={Boolean(requestId)}
      onClose={handleClose}
      title={ticket ? `${ticket.requestNo} — ${ticket.title}` : 'IT Service Request Details'}
      maxWidthClass="max-w-3xl"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/80 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Requester
                  </span>
                  <span className="font-semibold">
                    {ticket.requestedByUserId?.email || 'User'} ({ticket.department})
                  </span>
                </div>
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
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Linked Asset
                    </span>
                    <span className="font-semibold">
                      {ticket.assetId.assetTag} — {ticket.assetId.name}
                    </span>
                  </div>
                )}
                {(ticket.linkedStaffRequestId || ticket.linkedPurchaseRequestId) && (
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-bold">
                      Store / Procurement Link
                    </span>
                    <span className="font-semibold">
                      {ticket.linkedStaffRequestId?.requestCode || ''}{' '}
                      {ticket.linkedPurchaseRequestId?.requestCode || ''}
                    </span>
                  </div>
                )}
              </div>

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
                  {ticket.rootCause && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <strong>Root Cause:</strong> {ticket.rootCause}
                    </p>
                  )}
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

              {canApproveThisTicket && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <div className="font-black text-slate-900 dark:text-white">
                    Approval Decision Required
                  </div>
                  <input
                    type="text"
                    value={approvalComment}
                    onChange={(e) => setApprovalComment(e.target.value)}
                    placeholder="Approval note (required if rejecting)..."
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleApproval('approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white font-black cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleApproval('rejected')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/15 text-rose-500 font-bold cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              )}

              {canAssignThisTicket && (
                <form
                  onSubmit={handleAssign}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#00ced1]" />
                    <span>Assign IT Personnel</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor={assigneeSelectId} className="sr-only">
                        Select IT Technician
                      </label>
                      <select
                        id={assigneeSelectId}
                        required
                        value={assigneeId}
                        onChange={(e) => setAssigneeId(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="">Select IT Staff...</option>
                        {assignableTechs.map((u) => (
                          <option key={u._id} value={u._id}>
                            {u.fullName ? `${u.fullName} (${u.email})` : u.email}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={assignNote}
                      onChange={(e) => setAssignNote(e.target.value)}
                      placeholder="Assignment note (optional)"
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={actionBusy || !assigneeId}
                    className="px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
                  >
                    Assign Ticket
                  </button>
                </form>
              )}

              {canExecuteThisTicket && (
                <form
                  onSubmit={handleStatusUpdate}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="font-black text-slate-900 dark:text-white">
                    Update Execution Status
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor={statusSelectId} className="block font-bold mb-1">
                        Next Status
                      </label>
                      <select
                        id={statusSelectId}
                        value={effectiveTargetStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                      >
                        {allowedExecutionStatuses.map((st) => (
                          <option key={st} value={st}>
                            {formatITLabel(st)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {effectiveTargetStatus === 'waiting' && (
                      <div>
                        <label htmlFor={waitingSelectId} className="block font-bold mb-1">
                          Waiting Reason *
                        </label>
                        <select
                          id={waitingSelectId}
                          value={waitingReason}
                          onChange={(e) => setWaitingReason(e.target.value)}
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                        >
                          {IT_WAITING_REASONS.map((w) => (
                            <option key={w.value} value={w.value}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {effectiveTargetStatus === 'completed' && (
                    <div className="space-y-2">
                      <label htmlFor={resolutionId} className="block font-bold">
                        Resolution Summary *
                      </label>
                      <textarea
                        id={resolutionId}
                        rows={2}
                        required
                        value={resolutionText}
                        onChange={(e) => setResolutionText(e.target.value)}
                        placeholder="Describe what was fixed, installed, configured, or delivered..."
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                      />
                      <input
                        type="text"
                        value={rootCauseText}
                        onChange={(e) => setRootCauseText(e.target.value)}
                        placeholder="Root cause (optional)"
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                      />
                    </div>
                  )}

                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Progress note (optional)"
                    className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                  />

                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
                  >
                    Apply Status Update
                  </button>
                </form>
              )}

              {isITStaff && (!ticket.isConfidential || hasSecurityAccess) && (
                <form
                  onSubmit={handleLinkProcurement}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-[#00ced1]" />
                    <span>Link Store / Procurement Request</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={selectedStaffReqId}
                      onChange={(e) => setSelectedStaffReqId(e.target.value)}
                      aria-label="Store Staff Request"
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="">No Store Requisition</option>
                      {staffRequests.map((sr) => (
                        <option key={sr._id} value={sr._id}>
                          {sr.requestCode} ({sr.status})
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedPurchaseReqId}
                      onChange={(e) => setSelectedPurchaseReqId(e.target.value)}
                      aria-label="Purchase Request"
                      className="w-full p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="">No Purchase Request</option>
                      {purchaseRequests.map((pr) => (
                        <option key={pr._id} value={pr._id}>
                          {pr.requestCode} ({pr.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:text-[#00ced1] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Save Store / Procurement Link
                  </button>
                </form>
              )}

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

              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h3 className="font-black text-slate-900 dark:text-white">
                  Comments ({ticket.comments?.length || 0})
                </h3>
                {ticket.comments?.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {ticket.comments.map((c) => (
                      <div
                        key={c._id}
                        className={`p-3 rounded-2xl border space-y-1 ${
                          c.isInternal
                            ? 'bg-amber-500/10 border-amber-500/30'
                            : 'bg-slate-50 dark:bg-[#121c2e] border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                            <span>{c.author?.email || 'User'}</span>
                            {c.isInternal && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 font-black">
                                <Lock className="w-2.5 h-2.5" />
                                Internal IT
                              </span>
                            )}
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

                <form onSubmit={handleAddComment} className="space-y-2">
                  {isITStaff && (
                    <label className="inline-flex items-center gap-2 text-[11px] font-bold text-amber-600 dark:text-amber-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isInternalComment}
                        onChange={(e) => setIsInternalComment(e.target.checked)}
                        className="w-3.5 h-3.5 rounded accent-amber-500"
                      />
                      <span>Internal IT note (hidden from requester)</span>
                    </label>
                  )}
                  <div className="flex items-center gap-2">
                    <label htmlFor={commentInputId} className="sr-only">
                      Add comment
                    </label>
                    <input
                      id={commentInputId}
                      type="text"
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder={
                        isInternalComment
                          ? 'Write an internal IT technician note...'
                          : 'Write a comment or follow-up update...'
                      }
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
                  </div>
                </form>
              </div>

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
