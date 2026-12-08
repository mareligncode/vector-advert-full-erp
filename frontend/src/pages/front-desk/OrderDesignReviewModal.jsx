import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Palette,
  Sun,
  Moon,
  CheckCircle2,
  MessageSquareWarning,
  Lock,
  ExternalLink,
  AlertCircle,
  User,
  Calendar,
  Ruler,
  Zap,
  ShieldCheck,
  Send
} from 'lucide-react';
import {
  designService,
  REVISION_CATEGORIES,
  APPROVAL_METHODS,
  resolveDesignFileUrl
} from '../../services/designService';
import StatusBadge from '../../components/hr/StatusBadge';
import FileUploadField from '../../components/common/FileUploadField';

export default function OrderDesignReviewModal({ order, onClose, onUpdated }) {
  const [task, setTask] = useState(null);
  const [proofs, setProofs] = useState([]);
  const [selectedProofId, setSelectedProofId] = useState(null);
  const [lightingMode, setLightingMode] = useState('daylight');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null);

  // Review form state
  const [reviewMode, setReviewMode] = useState(null); // 'approve' | 'revision' | null
  const [submitting, setSubmitting] = useState(false);
  const [approverFullName, setApproverFullName] = useState('');
  const [approverJobTitle, setApproverJobTitle] = useState('');
  const [approvalMethod, setApprovalMethod] = useState('official_email_confirmation');
  const [signatureImageUrl, setSignatureImageUrl] = useState('');
  const [signedProofDocumentUrl, setSignedProofDocumentUrl] = useState('');
  const [reviewedByClientContactName, setReviewedByClientContactName] = useState('');
  const [revisionCategory, setRevisionCategory] = useState('dimension_scaling');
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [locking, setLocking] = useState(false);
  const [modalTab, setModalTab] = useState('review'); // 'review' | 'chat'
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // Create / Assign Design Task state when order has no design task yet
  const [createdTaskId, setCreatedTaskId] = useState(null);
  const [creatingTask, setCreatingTask] = useState(false);
  const [briefTitle, setBriefTitle] = useState(
    () => `Design for ${order?.orderCode || order?.title || 'Order'}`
  );
  const [briefDescription, setBriefDescription] = useState('');
  const [priority, setPriority] = useState('normal');
  const [targetCompletionDate, setTargetCompletionDate] = useState('');
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  const taskId =
    createdTaskId || order?.designTask?.designTaskId?._id || order?.designTask?.designTaskId;

  const loadDesignData = useCallback(async () => {
    if (!taskId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await designService.getDesignTaskById(taskId);
      const t = res?.data;
      const list = Array.isArray(res?.proofs) ? res.proofs : [];
      setTask(t);
      setProofs(list);
      setChatMessages(Array.isArray(t?.chatMessages) ? t.chatMessages : []);
      if (list.length > 0) {
        setSelectedProofId((prev) => (prev && list.some((p) => p._id === prev) ? prev : list[0]._id));
      }
      const clientName = order?.clientId?.displayName || order?.clientId?.legalName || '';
      setApproverFullName((prev) => prev || clientName);
      setReviewedByClientContactName((prev) => prev || clientName);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load design task & proofs');
    } finally {
      setLoading(false);
    }
  }, [taskId, order]);

  useEffect(() => {
    loadDesignData();
  }, [loadDesignData]);

  const activeProof = proofs.find((p) => p._id === selectedProofId) || proofs[0] || null;

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!activeProof) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const payload =
        reviewMode === 'approve'
          ? {
            isApproved: true,
            approverFullName: approverFullName.trim(),
            approverJobTitle: approverJobTitle.trim(),
            approvalMethod,
            signatureImageUrl: signatureImageUrl.trim() || undefined,
            signedProofDocumentUrl: signedProofDocumentUrl.trim() || undefined
          }
          : {
            isApproved: false,
            reviewedByClientContactName:
              reviewedByClientContactName.trim() ||
              order?.clientId?.displayName ||
              order?.clientId?.legalName ||
              'Client',
            revisionCategory,
            feedbackNotes: feedbackNotes.trim()
          };

      const res = await designService.processClientProofReview(activeProof._id, payload);
      setReviewMode(null);
      setFeedbackNotes('');
      setBanner({ type: 'success', text: res?.message || 'Client review recorded and sent to designer.' });
      await loadDesignData();
      onUpdated?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to submit client review' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectApprove = async () => {
    if (!activeProof) return;
    setSubmitting(true);
    setBanner(null);
    try {
      await designService.processClientProofReview(activeProof._id, {
        isApproved: true,
        approverFullName:
          order?.clientId?.displayName || order?.clientId?.legalName || 'Client',
        approvalMethod: 'official_email_confirmation'
      });
      const lockRes = await designService.lockProofForProduction(activeProof._id);
      setReviewMode(null);
      setBanner({
        type: 'success',
        text: lockRes?.message || 'Design version approved and locked for production.'
      });
      await loadDesignData();
      onUpdated?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to approve proof' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLock = async () => {
    if (!activeProof) return;
    setLocking(true);
    setBanner(null);
    try {
      const res = await designService.lockProofForProduction(activeProof._id);
      setBanner({ type: 'success', text: res?.message || 'Proof locked for production!' });
      await loadDesignData();
      onUpdated?.();
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to lock proof for production' });
    } finally {
      setLocking(false);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!task?._id || !chatInput.trim()) return;
    setSendingChat(true);
    try {
      const res = await designService.sendDesignChatMessage(task._id, chatInput.trim());
      if (Array.isArray(res?.data)) {
        setChatMessages(res.data);
      }
      setChatInput('');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to send message'
      });
    } finally {
      setSendingChat(false);
    }
  };

  const handleUploadFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0) return;
    setUploadingDocs(true);
    setBanner(null);
    try {
      const res = await designService.uploadMultipleFiles(files);
      const uploaded = Array.isArray(res?.data) ? res.data : res?.files || [];
      const normalized = uploaded
        .map((item, idx) => ({
          url:
            item?.fileUrl ||
            item?.url ||
            item?.path ||
            (typeof item === 'string' ? item : ''),
          name: item?.originalname || item?.name || files[idx]?.name || `Document ${idx + 1}`
        }))
        .filter((d) => Boolean(d.url));
      setUploadedDocs((prev) => [...prev, ...normalized]);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to upload documents'
      });
    } finally {
      setUploadingDocs(false);
    }
  };

  const handlePasteDocs = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files = [];
    for (let i = 0; i < items.length; i += 1) {
      if (items[i].kind === 'file') {
        const f = items[i].getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      handleUploadFiles(files);
    }
  };

  const handleCreateDesignTask = async (e) => {
    e.preventDefault();
    if (!order?._id) return;
    setCreatingTask(true);
    setBanner(null);
    try {
      const payload = {
        briefTitle: briefTitle.trim(),
        briefDescription: briefDescription.trim() || undefined,
        priority,
        targetCompletionDate: targetCompletionDate || undefined,
        referenceDocuments: uploadedDocs.length > 0 ? uploadedDocs : undefined
      };
      const res = await designService.assignDesignTask(order._id, payload);
      const newTaskId =
        res?.data?._id ||
        res?.data?.designTask?.designTaskId?._id ||
        res?.data?.designTask?.designTaskId ||
        res?.designTask?._id;
      if (newTaskId) {
        setCreatedTaskId(newTaskId);
      }
      setBanner({ type: 'success', text: 'Design task created and assigned to this order.' });
      onUpdated?.();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create design task'
      });
    } finally {
      setCreatingTask(false);
    }
  };

  const designerName = task?.assignedDesigner
    ? `${task.assignedDesigner.firstName || ''} ${task.assignedDesigner.lastName || ''}`.trim()
    : 'Assigned Designer';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-[#152238]/60">
          <div>
            <h2 className="text-sm font-black flex items-center gap-2 text-slate-900 dark:text-white">
              <Palette className="w-4 h-4 text-[#00ced1]" />
              <span>Design & Proof Check — {order.orderNumber}</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {order.projectTitle} • {order.clientId?.displayName || 'Client'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto text-xs">
          {banner && (
            <div
              className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${banner.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                }`}
            >
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-slate-400">Loading design task & proofs...</div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500">{error}</div>
          ) : !task ? (
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/80 dark:border-slate-800 space-y-4">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  No Design Task Assigned
                </h4>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                  This order does not have a design task yet. Create one below to start the design workflow.
                </p>
              </div>
              <form onSubmit={handleCreateDesignTask} className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Brief Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={briefTitle}
                    onChange={(e) => setBriefTitle(e.target.value)}
                    placeholder="e.g., Banner & Signage Design"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Brief Description
                  </label>
                  <textarea
                    rows={3}
                    value={briefDescription}
                    onChange={(e) => setBriefDescription(e.target.value)}
                    placeholder="Dimensions, colors, branding notes, or client requirements..."
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                    >
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Target Completion Date
                    </label>
                    <input
                      type="date"
                      value={targetCompletionDate}
                      onChange={(e) => setTargetCompletionDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Reference Documents (Upload or Ctrl+V to paste)
                  </label>
                  <div
                    onPaste={handlePasteDocs}
                    tabIndex={0}
                    className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1526] focus:border-[#00ced1] outline-none space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">
                        {uploadingDocs
                          ? 'Uploading documents...'
                          : 'Click here and press Ctrl+V to paste, or select multiple files'}
                      </span>
                      <label className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold cursor-pointer">
                        Choose Files
                        <input
                          type="file"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            handleUploadFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    {uploadedDocs.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {uploadedDocs.map((doc, idx) => (
                          <li
                            key={`${doc.url}-${idx}`}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800"
                          >
                            <a
                              href={resolveDesignFileUrl(doc.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate text-[#00ced1] hover:underline font-medium"
                            >
                              {doc.name}
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setUploadedDocs((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-rose-500 hover:text-rose-400 font-bold cursor-pointer"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={creatingTask || !briefTitle.trim()}
                    className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black hover:bg-[#00b8bb] disabled:opacity-50 cursor-pointer transition-all"
                  >
                    {creatingTask ? 'Creating...' : 'Create Design Task'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <>
              {/* Task Summary Strip */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#00ced1]/15 text-[#00ced1] font-black text-[11px]">
                        {task.taskCode}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">{task.briefTitle}</span>
                      {task.priority && (
                        <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px] uppercase">
                          {task.priority}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3 h-3" /> {designerName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Target:{' '}
                        {task.targetCompletionDate
                          ? new Date(task.targetCompletionDate).toLocaleDateString()
                          : '—'}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={task.status} />
                </div>

                {task.briefDescription && (
                  <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap border-t border-slate-200/70 dark:border-slate-800 pt-2.5">
                    {task.briefDescription}
                  </p>
                )}

                {Array.isArray(task.referenceDocuments) && task.referenceDocuments.length > 0 && (
                  <div className="border-t border-slate-200/70 dark:border-slate-800 pt-2.5 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Uploaded Reference Documents ({task.referenceDocuments.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {task.referenceDocuments.map((doc, idx) => (
                        <a
                          key={`${doc.url}-${idx}`}
                          href={resolveDesignFileUrl(doc.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-[#00ced1] hover:underline font-medium text-[11px]"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[220px]">
                            {doc.name || `Document ${idx + 1}`}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Tab Menu */}
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setModalTab('review')}
                  className={`px-3.5 py-1.5 rounded-xl font-bold cursor-pointer transition-all ${
                    modalTab === 'review'
                      ? 'bg-[#00ced1] text-slate-950'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Review & Proofs
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('chat')}
                  className={`px-3.5 py-1.5 rounded-xl font-bold cursor-pointer transition-all ${
                    modalTab === 'chat'
                      ? 'bg-[#00ced1] text-slate-950'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Chat with Design ({chatMessages.length})
                </button>
              </div>

              {modalTab === 'chat' ? (
                <div className="space-y-3">
                  <div className="h-64 overflow-y-auto p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-3">
                    {chatMessages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-slate-400">
                        No messages yet. Start a conversation about {task.taskCode}.
                      </div>
                    ) : (
                      chatMessages.map((m, idx) => (
                        <div key={m._id || idx} className="space-y-0.5">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-black text-[#00ced1]">
                              {m.senderName || 'User'}
                            </span>
                            <span className="text-slate-400">
                              {m.createdAt
                                ? new Date(m.createdAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })
                                : ''}
                            </span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-200">{m.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendChat} className="flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Write a message to the designer..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                    />
                    <button
                      type="submit"
                      disabled={sendingChat || !chatInput.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingChat ? 'Sending...' : 'Send'}
                    </button>
                  </form>
                </div>
              ) : (
                <>
              {/* Proof Versions */}
              {proofs.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-slate-400">
                  The designer has not submitted a proof version yet.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {proofs.map((p) => (
                        <button
                          key={p._id}
                          type="button"
                          onClick={() => {
                            setSelectedProofId(p._id);
                            setReviewMode(null);
                          }}
                          className={`px-3 py-1.5 rounded-xl font-black cursor-pointer transition-all ${activeProof?._id === p._id
                              ? 'bg-[#00ced1] text-slate-950'
                              : 'bg-slate-100 dark:bg-[#111c30] text-slate-600 dark:text-slate-300'
                            }`}
                        >
                          V{p.versionNumber} {p.isCurrentVersion ? '(Current)' : ''}
                        </button>
                      ))}
                    </div>

                    {activeProof && (
                      <div className="flex items-center gap-2">
                        <StatusBadge status={activeProof.status} size="sm" />
                        {activeProof.isLockedForProduction && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300 font-black text-[11px]">
                            <Lock className="w-3 h-3" /> Locked
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {activeProof && (
                    <div className="space-y-4">
                      {/* Lighting Toggle + Image */}
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-[#070b12]">
                        <div className="px-4 py-2 bg-white dark:bg-[#111c30] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setLightingMode('daylight')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${lightingMode === 'daylight'
                                  ? 'bg-amber-500/15 text-amber-500'
                                  : 'text-slate-400'
                                }`}
                            >
                              <Sun className="w-3.5 h-3.5" /> Daylight
                            </button>
                            {activeProof.presentationMedia?.nightIlluminatedMockupImageUrl && (
                              <button
                                type="button"
                                onClick={() => setLightingMode('night')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${lightingMode === 'night'
                                    ? 'bg-indigo-500/20 text-indigo-400'
                                    : 'text-slate-400'
                                  }`}
                              >
                                <Moon className="w-3.5 h-3.5" /> Nighttime
                              </button>
                            )}
                          </div>
                          <a
                            href={resolveDesignFileUrl(
                              lightingMode === 'night' &&
                                activeProof.presentationMedia?.nightIlluminatedMockupImageUrl
                                ? activeProof.presentationMedia.nightIlluminatedMockupImageUrl
                                : activeProof.presentationMedia?.daylightMockupImageUrl
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#00ced1] hover:underline"
                          >
                            Full Image <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <img
                          src={resolveDesignFileUrl(
                            lightingMode === 'night' &&
                              activeProof.presentationMedia?.nightIlluminatedMockupImageUrl
                              ? activeProof.presentationMedia.nightIlluminatedMockupImageUrl
                              : activeProof.presentationMedia?.daylightMockupImageUrl
                          )}
                          alt={activeProof.proofCode}
                          className="w-full max-h-[300px] object-contain mx-auto"
                        />
                      </div>

                      {/* Specs */}
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 px-1">
                        <span className="inline-flex items-center gap-1 font-bold">
                          <Ruler className="w-3.5 h-3.5 text-[#00ced1]" />
                          {activeProof.engineeringSpecs?.overallWidthCm} ×{' '}
                          {activeProof.engineeringSpecs?.overallHeightCm} cm
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold">
                          <Zap className="w-3.5 h-3.5 text-amber-500" />
                          {activeProof.engineeringSpecs?.calculatedTotalLedModules || 0} LEDs •{' '}
                          {activeProof.engineeringSpecs?.calculatedTotalWattage || 0}W
                        </span>
                      </div>

                      {/* Existing Feedback / Approval */}
                      {activeProof.status === 'revision_requested' &&
                        activeProof.clientFeedback?.feedbackNotes && (
                          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
                            <p className="font-black">
                              Revision Requested ({activeProof.clientFeedback.revisionCategory?.replace(/_/g, ' ')})
                            </p>
                            <p className="mt-0.5">{activeProof.clientFeedback.feedbackNotes}</p>
                          </div>
                        )}

                      {activeProof.clientApproval?.isApproved && (
                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                          <p className="font-black">
                            Approved by {activeProof.clientApproval.approverFullName} (
                            {activeProof.clientApproval.approvalMethod?.replace(/_/g, ' ')})
                          </p>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                          {!activeProof.isLockedForProduction && (
                            <>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={handleDirectApprove}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black cursor-pointer disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{submitting ? 'Approving...' : 'Approve on Behalf of Client'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setReviewMode('revision')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 font-black cursor-pointer"
                              >
                                <MessageSquareWarning className="w-3.5 h-3.5" />
                                <span>Send Revision Feedback</span>
                              </button>
                            </>
                          )}
                        </div>

                        {activeProof.clientApproval?.isApproved && !activeProof.isLockedForProduction && (
                          <button
                            type="button"
                            disabled={locking}
                            onClick={handleLock}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black cursor-pointer disabled:opacity-60"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>{locking ? 'Locking...' : 'Lock for Production'}</span>
                          </button>
                        )}
                      </div>

                      {/* Revision Feedback List for Selected Version */}
                      {(() => {
                        const feedbackList =
                          Array.isArray(activeProof.feedbackHistory) &&
                          activeProof.feedbackHistory.length > 0
                            ? activeProof.feedbackHistory
                            : activeProof.clientFeedback?.feedbackNotes
                              ? [activeProof.clientFeedback]
                              : [];
                        if (feedbackList.length === 0) return null;
                        return (
                          <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-2.5">
                            <div className="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                              Revision Feedback ({feedbackList.length})
                            </div>
                            <div className="space-y-2">
                              {feedbackList.map((fb, idx) => (
                                <div
                                  key={fb._id || idx}
                                  className="p-3 rounded-xl bg-white dark:bg-[#0d1526] border border-amber-500/20 space-y-1"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <span className="font-bold text-amber-600 dark:text-amber-400 uppercase">
                                      {fb.revisionCategory?.replace(/_/g, ' ') || 'Revision'}
                                    </span>
                                    <span className="text-slate-400">
                                      {fb.reviewedAt
                                        ? new Date(fb.reviewedAt).toLocaleString()
                                        : ''}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                                    {fb.feedbackNotes}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Inline Review Form */}
                      {reviewMode && (
                        <form
                          onSubmit={handleSubmitReview}
                          className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="font-black text-slate-900 dark:text-white">
                              {reviewMode === 'approve'
                                ? 'Record Client Proof Approval'
                                : 'Send Revision Request to Designer'}
                            </h4>
                            <button
                              type="button"
                              onClick={() => setReviewMode(null)}
                              className="text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {reviewMode === 'approve' ? (
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <input
                                  type="text"
                                  required
                                  placeholder="Approver Full Name *"
                                  value={approverFullName}
                                  onChange={(e) => setApproverFullName(e.target.value)}
                                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                                />
                                <input
                                  type="text"
                                  placeholder="Job Title"
                                  value={approverJobTitle}
                                  onChange={(e) => setApproverJobTitle(e.target.value)}
                                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                                />
                                <select
                                  value={approvalMethod}
                                  onChange={(e) => setApprovalMethod(e.target.value)}
                                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                                >
                                  {APPROVAL_METHODS.map((m) => (
                                    <option key={m.value} value={m.value}>
                                      {m.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <FileUploadField
                                  label="Signature Image"
                                  value={signatureImageUrl}
                                  onChange={setSignatureImageUrl}
                                  accept="image/*"
                                />
                                <FileUploadField
                                  label="Signed Proof PDF"
                                  value={signedProofDocumentUrl}
                                  onChange={setSignedProofDocumentUrl}
                                  accept=".pdf,image/*"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div>
                                <select
                                  value={revisionCategory}
                                  onChange={(e) => setRevisionCategory(e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                                >
                                  {REVISION_CATEGORIES.map((c) => (
                                    <option key={c.value} value={c.value}>
                                      {c.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <textarea
                                rows={3}
                                required
                                placeholder="Exact feedback / changes requested for the designer..."
                                value={feedbackNotes}
                                onChange={(e) => setFeedbackNotes(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden resize-none"
                              />
                            </div>
                          )}

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReviewMode(null)}
                              className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={submitting}
                              className={`px-4 py-1.5 rounded-xl font-black text-white cursor-pointer disabled:opacity-60 ${reviewMode === 'approve'
                                  ? 'bg-emerald-500 hover:bg-emerald-600'
                                  : 'bg-amber-500 hover:bg-amber-600'
                                }`}
                            >
                              {submitting ? 'Saving...' : 'Submit'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </>
              )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
