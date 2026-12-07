import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Palette,
  Sun,
  Moon,
  Plus,
  Lock,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  Ruler,
  Zap,
  FileCode2,
  ExternalLink,
  User,
  Calendar,
  X,
  MessageSquareWarning,
  ShieldCheck,
  Save,
  Sparkles
} from 'lucide-react';
import {
  designService,
  DESIGN_TASK_STATUSES,
  REVISION_CATEGORIES,
  APPROVAL_METHODS,
  TECHNICAL_DELIVERABLE_OPTIONS,
  resolveDesignFileUrl
} from '../../services/designService';
import { employeeService } from '../../services/hrService';
import StatusBadge from '../../components/hr/StatusBadge';
import FileUploadField from './components/FileUploadField';

export default function DesignTaskDetail() {
  const { t } = useTranslation();
  const { id } = useParams();

  const [task, setTask] = useState(null);
  const [proofs, setProofs] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedProofId, setSelectedProofId] = useState(null);
  const [lightingMode, setLightingMode] = useState('daylight'); // 'daylight' | 'night' | 'split'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', text: string }

  // Status & Hours update
  const [statusInput, setStatusInput] = useState('');
  const [hoursInput, setHoursInput] = useState(0);
  const [savingStatus, setSavingStatus] = useState(false);

  // Submit Proof Modal
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofFormError, setProofFormError] = useState('');
  const [proofForm, setProofForm] = useState({
    daylightMockupImageUrl: '',
    nightIlluminatedMockupImageUrl: '',
    technicalDrawingPdfUrl: '',
    materialSamplePhotosText: '',
    overallWidthCm: '',
    overallHeightCm: '',
    strokeWidthMm: '',
    returnDepthCm: '10',
    acrylicThicknessMm: '3',
    backerThicknessMm: '10',
    calculatedTotalLedModules: '0',
    calculatedTotalWattage: '0',
    recommendedPowerSupplyCapacityWatts: '0',
    transformerCount: '1',
    cncLaserVectorCutUrl: '',
    letterFaceCutPath: '',
    letterBackerCutPath: '',
    letterReturnContourPath: '',
    fullScalePaperStencilPdfUrl: '',
    ledLayoutWiringPdfUrl: ''
  });

  // Client Review Modal
  const [reviewTargetProof, setReviewTargetProof] = useState(null);
  const [reviewDecision, setReviewDecision] = useState('approve'); // 'approve' | 'revision'
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewForm, setReviewForm] = useState({
    approverFullName: '',
    approverJobTitle: '',
    approvalMethod: 'official_email_confirmation',
    signatureImageUrl: '',
    signedProofDocumentUrl: '',
    witnessedByEmployeeId: '',
    reviewedByClientContactName: '',
    revisionCategory: 'dimension_scaling',
    feedbackNotes: ''
  });

  // Lock action
  const [lockingProofId, setLockingProofId] = useState(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [taskRes, empRes] = await Promise.all([
        designService.getDesignTaskById(id),
        employeeService.getEmployees({ limit: 200 }).catch(() => ({ data: [] }))
      ]);
      const fetchedTask = taskRes?.data;
      const fetchedProofs = Array.isArray(taskRes?.proofs) ? taskRes.proofs : [];
      setTask(fetchedTask);
      setProofs(fetchedProofs);
      setStatusInput(fetchedTask?.status || 'assigned');
      setHoursInput(fetchedTask?.totalDesignHours ?? 0);
      if (fetchedProofs.length > 0) {
        setSelectedProofId((prev) =>
          prev && fetchedProofs.some((p) => p._id === prev) ? prev : fetchedProofs[0]._id
        );
      } else {
        setSelectedProofId(null);
      }
      const empList = Array.isArray(empRes?.data) ? empRes.data : Array.isArray(empRes) ? empRes : [];
      setEmployees(empList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load design workspace');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const activeProof = proofs.find((p) => p._id === selectedProofId) || proofs[0] || null;

  const handleSaveStatusAndHours = async (e) => {
    e.preventDefault();
    setSavingStatus(true);
    setBanner(null);
    try {
      const payload = {
        status: statusInput,
        totalDesignHours: Number(hoursInput) || 0
      };
      if (statusInput === 'in_progress' && !task?.startedAt) {
        payload.startedAt = new Date().toISOString();
      }
      if (['client_approved', 'production_files_exported'].includes(statusInput) && !task?.completedAt) {
        payload.completedAt = new Date().toISOString();
      }
      await designService.updateDesignTaskStatus(id, payload);
      setBanner({ type: 'success', text: 'Task status and design hours updated.' });
      await loadWorkspace();
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data?.message || 'Failed to update task status' });
    } finally {
      setSavingStatus(false);
    }
  };

  const openSubmitProofModal = () => {
    // Pre-fill dimensions from order's first item if available
    const firstItem = task?.orderId?.requestedItems?.[0];
    setProofForm((prev) => ({
      ...prev,
      overallWidthCm: prev.overallWidthCm || (firstItem?.dimensions?.widthCm ? String(firstItem.dimensions.widthCm) : ''),
      overallHeightCm: prev.overallHeightCm || (firstItem?.dimensions?.heightCm ? String(firstItem.dimensions.heightCm) : ''),
      returnDepthCm: prev.returnDepthCm || (firstItem?.dimensions?.depthReturnCm ? String(firstItem.dimensions.depthReturnCm) : '10')
    }));
    setProofFormError('');
    setIsProofModalOpen(true);
  };

  const handleAutoCalculatePsu = () => {
    const wattage = Number(proofForm.calculatedTotalWattage) || 0;
    const recommended = Math.ceil((wattage * 1.25) / 50) * 50; // 25% safety headroom rounded to 50W
    const transformers = Math.max(1, Math.ceil(recommended / 300)); // 300W standard MeanWell unit
    setProofForm((prev) => ({
      ...prev,
      recommendedPowerSupplyCapacityWatts: String(recommended),
      transformerCount: String(transformers)
    }));
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!proofForm.daylightMockupImageUrl.trim()) {
      setProofFormError('Daylight mockup image is required.');
      return;
    }
    if (Number(proofForm.overallWidthCm) <= 0 || Number(proofForm.overallHeightCm) <= 0) {
      setProofFormError('Overall width and height (cm) must be greater than 0.');
      return;
    }

    setSubmittingProof(true);
    setProofFormError('');
    try {
      const payload = {
        presentationMedia: {
          daylightMockupImageUrl: proofForm.daylightMockupImageUrl.trim(),
          nightIlluminatedMockupImageUrl: proofForm.nightIlluminatedMockupImageUrl.trim() || undefined,
          technicalDrawingPdfUrl: proofForm.technicalDrawingPdfUrl.trim() || undefined,
          materialSamplePhotos: proofForm.materialSamplePhotosText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        },
        engineeringSpecs: {
          overallWidthCm: Number(proofForm.overallWidthCm),
          overallHeightCm: Number(proofForm.overallHeightCm),
          strokeWidthMm: proofForm.strokeWidthMm !== '' ? Number(proofForm.strokeWidthMm) : undefined,
          returnDepthCm: Number(proofForm.returnDepthCm) || 0,
          acrylicThicknessMm: proofForm.acrylicThicknessMm !== '' ? Number(proofForm.acrylicThicknessMm) : undefined,
          backerThicknessMm: proofForm.backerThicknessMm !== '' ? Number(proofForm.backerThicknessMm) : undefined,
          calculatedTotalLedModules: Number(proofForm.calculatedTotalLedModules) || 0,
          calculatedTotalWattage: Number(proofForm.calculatedTotalWattage) || 0,
          recommendedPowerSupplyCapacityWatts: Number(proofForm.recommendedPowerSupplyCapacityWatts) || 0,
          transformerCount: Number(proofForm.transformerCount) || 1
        },
        productionFiles: {
          cncLaserVectorCutUrl: proofForm.cncLaserVectorCutUrl.trim() || undefined,
          letterFaceCutPath: proofForm.letterFaceCutPath.trim() || undefined,
          letterBackerCutPath: proofForm.letterBackerCutPath.trim() || undefined,
          letterReturnContourPath: proofForm.letterReturnContourPath.trim() || undefined,
          fullScalePaperStencilPdfUrl: proofForm.fullScalePaperStencilPdfUrl.trim() || undefined,
          ledLayoutWiringPdfUrl: proofForm.ledLayoutWiringPdfUrl.trim() || undefined
        }
      };

      const res = await designService.submitDesignProofVersion(id, payload);
      setIsProofModalOpen(false);
      setBanner({ type: 'success', text: res?.message || 'New design proof version submitted.' });
      await loadWorkspace();
    } catch (err) {
      setProofFormError(err.response?.data?.message || 'Failed to submit design proof');
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleOpenReview = (proof, mode) => {
    setReviewTargetProof(proof);
    setReviewDecision(mode);
    setReviewError('');
    setReviewForm({
      approverFullName: task?.clientId?.displayName || '',
      approverJobTitle: '',
      approvalMethod: 'official_email_confirmation',
      signatureImageUrl: '',
      signedProofDocumentUrl: '',
      witnessedByEmployeeId: '',
      reviewedByClientContactName: task?.clientId?.displayName || '',
      revisionCategory: 'dimension_scaling',
      feedbackNotes: ''
    });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewTargetProof) return;
    setSubmittingReview(true);
    setReviewError('');
    try {
      const payload =
        reviewDecision === 'approve'
          ? {
              isApproved: true,
              approverFullName: reviewForm.approverFullName.trim(),
              approverJobTitle: reviewForm.approverJobTitle.trim(),
              approvalMethod: reviewForm.approvalMethod,
              signatureImageUrl: reviewForm.signatureImageUrl.trim() || undefined,
              signedProofDocumentUrl: reviewForm.signedProofDocumentUrl.trim() || undefined,
              witnessedByEmployeeId: reviewForm.witnessedByEmployeeId || undefined
            }
          : {
              isApproved: false,
              reviewedByClientContactName: reviewForm.reviewedByClientContactName.trim(),
              revisionCategory: reviewForm.revisionCategory,
              feedbackNotes: reviewForm.feedbackNotes.trim()
            };

      const res = await designService.processClientProofReview(reviewTargetProof._id, payload);
      setReviewTargetProof(null);
      setBanner({ type: 'success', text: res?.message || 'Client review processed.' });
      await loadWorkspace();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Failed to process client review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleLockForProduction = async (proof) => {
    setLockingProofId(proof._id);
    setBanner(null);
    try {
      const res = await designService.lockProofForProduction(proof._id);
      setBanner({
        type: 'success',
        text: res?.message || `Proof ${proof.proofCode} locked and exported for shop-floor production!`
      });
      await loadWorkspace();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to lock proof for production'
      });
    } finally {
      setLockingProofId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-xs font-semibold text-slate-400">
        Loading Design Studio workspace...
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="space-y-4">
        <Link
          to="/design/tasks"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00ced1] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Design Tasks</span>
        </Link>
        <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {error || 'Design task not found'}
        </div>
      </div>
    );
  }

  const designerName = task.assignedDesigner
    ? `${task.assignedDesigner.firstName || ''} ${task.assignedDesigner.lastName || ''}`.trim()
    : 'Unassigned';

  return (
    <div className="space-y-5">
      {/* Top Navigation & Title */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/design/tasks"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#00ced1] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('design.backToQueue')}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] text-xs font-black">
              {task.taskCode}
            </span>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">{task.briefTitle}</h1>
            <StatusBadge status={task.status} />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              Designer: <strong className="text-slate-700 dark:text-slate-200">{designerName}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              Target:{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {task.targetCompletionDate ? new Date(task.targetCompletionDate).toLocaleDateString() : '—'}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              Revisions: <strong className="text-slate-700 dark:text-slate-200">{task.revisionCount || 0}</strong>
            </span>
          </div>
        </div>

        {/* Status & Hours Quick Bar */}
        <form
          onSubmit={handleSaveStatusAndHours}
          className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xs"
        >
          <select
            value={statusInput}
            onChange={(e) => setStatusInput(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238] text-xs font-bold outline-hidden"
          >
            {DESIGN_TASK_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#152238]">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="number"
              min="0"
              step="0.5"
              value={hoursInput}
              onChange={(e) => setHoursInput(e.target.value)}
              className="w-14 bg-transparent text-xs font-bold outline-hidden"
              title="Total Design Hours"
            />
            <span className="text-[11px] font-bold text-slate-400">hrs</span>
          </div>

          <button
            type="submit"
            disabled={savingStatus}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingStatus ? t('design.saving') : t('design.update')}</span>
          </button>

          <button
            type="button"
            onClick={openSubmitProofModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Submit Proof V{proofs.length + 1}</span>
          </button>
        </form>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Two-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Left Column: Brief, Brand Assets & Order Specs */}
        <div className="space-y-5">
          {/* Client & Order Card */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Client & Order Brief
            </h2>
            <div>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {task.clientId?.displayName || task.clientId?.legalName || 'Client'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Order: <span className="font-bold text-[#00ced1]">{task.orderId?.orderNumber}</span> •{' '}
                {task.orderId?.projectTitle}
              </p>
            </div>

            {Array.isArray(task.orderId?.requestedItems) && task.orderId.requestedItems.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Requested Signage Items
                </p>
                {task.orderId.requestedItems.map((item, idx) => (
                  <div
                    key={item._id || idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/70 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-100">
                      <span>{item.itemTitle}</span>
                      <span className="text-[#00ced1]">×{item.quantity}</span>
                    </div>
                    {item.dimensions && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Dimensions: {item.dimensions.widthCm} × {item.dimensions.heightCm} cm
                        {item.dimensions.depthReturnCm ? ` (Depth: ${item.dimensions.depthReturnCm} cm)` : ''}
                      </p>
                    )}
                    {item.materialSpecs?.faceMaterial && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Face: {item.materialSpecs.faceMaterial}
                      </p>
                    )}
                    {item.materialSpecs?.ledModuleSpecs && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        LED: {item.materialSpecs.ledModuleSpecs}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Client Brand Assets */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Client Brand Assets
            </h2>
            {task.clientBrandAssets?.brandLogoVectorUrl ? (
              <a
                href={resolveDesignFileUrl(task.clientBrandAssets.brandLogoVectorUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#00ced1]/10 text-[#00ced1] text-xs font-bold hover:bg-[#00ced1]/20 transition-colors"
              >
                <FileCode2 className="w-4 h-4" />
                <span>Open Client Logo Vector</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <p className="text-xs text-slate-400">No brand vector uploaded.</p>
            )}

            {task.clientBrandAssets?.brandColorCodes?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-slate-500 mb-1.5">Brand Colors</p>
                <div className="flex flex-wrap gap-1.5">
                  {task.clientBrandAssets.brandColorCodes.map((color, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#111c30] text-[11px] font-bold"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-600"
                        style={{ backgroundColor: color.startsWith('#') ? color : '#00ced1' }}
                      />
                      {color}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {task.clientBrandAssets?.brandFonts?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-slate-500 mb-1">Typography</p>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {task.clientBrandAssets.brandFonts.join(', ')}
                </p>
              </div>
            )}

            {task.clientBrandAssets?.clientNotes && (
              <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs text-slate-700 dark:text-slate-300">
                <p className="font-bold text-amber-600 dark:text-amber-400 mb-0.5">Client Notes</p>
                <p>{task.clientBrandAssets.clientNotes}</p>
              </div>
            )}
          </div>

          {/* Required Technical Deliverables */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-2.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-400">
              Required Deliverables
            </h2>
            <div className="space-y-1.5">
              {TECHNICAL_DELIVERABLE_OPTIONS.map((opt) => {
                const required = task.technicalDeliverablesRequired?.[opt.key];
                return (
                  <div
                    key={opt.key}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold ${
                      required
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800/50 text-slate-400'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span>{required ? 'Required' : 'Optional'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 2 Columns: Proof Versioning & Interactive Viewer */}
        <div className="xl:col-span-2 space-y-5">
          {/* Proof Version Selector */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {proofs.length === 0 ? (
                <span className="text-xs text-slate-400 font-semibold">
                  No proof versions submitted yet.
                </span>
              ) : (
                proofs.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => setSelectedProofId(p._id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      activeProof?._id === p._id
                        ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                        : 'bg-slate-100 dark:bg-[#111c30] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>V{p.versionNumber}</span>
                    {p.isCurrentVersion && (
                      <span className="px-1.5 py-0.2 rounded bg-black/15 text-[10px]">Current</span>
                    )}
                    {p.isLockedForProduction && <Lock className="w-3 h-3" />}
                  </button>
                ))
              )}
            </div>

            {activeProof && (
              <div className="flex items-center gap-2">
                <StatusBadge status={activeProof.status} size="sm" />
                {activeProof.isLockedForProduction && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300 text-[11px] font-black">
                    <Lock className="w-3 h-3" />
                    Locked for Production
                  </span>
                )}
              </div>
            )}
          </div>

          {!activeProof ? (
            <div className="p-12 rounded-2xl bg-white dark:bg-[#0e1626] border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
              <Palette className="w-10 h-10 text-[#00ced1] mx-auto opacity-80" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Ready to Submit First Design Proof
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Upload 3D daylight & nighttime illumination mockups, engineering dimensions, LED wattage calculations,
                and CNC cut paths for client sign-off.
              </p>
              <button
                type="button"
                onClick={openSubmitProofModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Submit Proof V1</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Mockup Viewer Card */}
              <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white">
                      {activeProof.proofCode} — Presentation Mockups
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Submitted{' '}
                      {activeProof.submittedToClientDate
                        ? new Date(activeProof.submittedToClientDate).toLocaleString()
                        : new Date(activeProof.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {/* Daylight / Night Toggle */}
                  <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setLightingMode('daylight')}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        lightingMode === 'daylight'
                          ? 'bg-white dark:bg-[#1b2b48] text-amber-500 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>{t('design.daylight')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightingMode('night')}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        lightingMode === 'night'
                          ? 'bg-slate-900 text-[#00ced1] shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>{t('design.nighttime')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLightingMode('split')}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                        lightingMode === 'split'
                          ? 'bg-[#00ced1] text-slate-950 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      <span>{t('design.split')}</span>
                    </button>
                  </div>
                </div>

                {/* Image Display */}
                <div className={`grid gap-4 ${lightingMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                  {(lightingMode === 'daylight' || lightingMode === 'split') && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#070b12]">
                      <div className="px-3 py-1.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-black flex items-center justify-between">
                        <span className="inline-flex items-center gap-1">
                          <Sun className="w-3.5 h-3.5" /> Daylight 3D Render
                        </span>
                        <a
                          href={resolveDesignFileUrl(activeProof.presentationMedia?.daylightMockupImageUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline inline-flex items-center gap-1"
                        >
                          Full Size <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <img
                        src={resolveDesignFileUrl(activeProof.presentationMedia?.daylightMockupImageUrl)}
                        alt="Daylight Mockup"
                        className="w-full max-h-[380px] object-contain mx-auto"
                      />
                    </div>
                  )}

                  {(lightingMode === 'night' || lightingMode === 'split') && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                      <div className="px-3 py-1.5 bg-indigo-500/15 text-indigo-300 text-[11px] font-black flex items-center justify-between">
                        <span className="inline-flex items-center gap-1">
                          <Moon className="w-3.5 h-3.5" /> Night Illuminated Render
                        </span>
                        {activeProof.presentationMedia?.nightIlluminatedMockupImageUrl && (
                          <a
                            href={resolveDesignFileUrl(activeProof.presentationMedia.nightIlluminatedMockupImageUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:underline inline-flex items-center gap-1"
                          >
                            Full Size <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {activeProof.presentationMedia?.nightIlluminatedMockupImageUrl ? (
                        <img
                          src={resolveDesignFileUrl(activeProof.presentationMedia.nightIlluminatedMockupImageUrl)}
                          alt="Night Illuminated Mockup"
                          className="w-full max-h-[380px] object-contain mx-auto"
                        />
                      ) : (
                        <div className="py-20 text-center text-xs text-slate-500">
                          No nighttime illuminated render attached for this version.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Bar: Client Review & Production Lock */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    {!activeProof.isLockedForProduction && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenReview(activeProof, 'approve')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Record Client Approval</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenReview(activeProof, 'revision')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 text-xs font-black cursor-pointer transition-colors"
                        >
                          <MessageSquareWarning className="w-3.5 h-3.5" />
                          <span>Request Revision</span>
                        </button>
                      </>
                    )}
                  </div>

                  {activeProof.clientApproval?.isApproved && !activeProof.isLockedForProduction && (
                    <button
                      type="button"
                      disabled={lockingProofId === activeProof._id}
                      onClick={() => handleLockForProduction(activeProof)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {lockingProofId === activeProof._id ? 'Locking...' : 'Lock & Export for Production'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Client Feedback or Approval Banner */}
              {activeProof.clientApproval?.isApproved && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-1">
                  <p className="font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Client Approved by {activeProof.clientApproval.approverFullName || 'Client'}
                    {activeProof.clientApproval.approverJobTitle
                      ? ` (${activeProof.clientApproval.approverJobTitle})`
                      : ''}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    Method: {activeProof.clientApproval.approvalMethod?.replace(/_/g, ' ')} • Approved on{' '}
                    {activeProof.clientApproval.approvedAt
                      ? new Date(activeProof.clientApproval.approvedAt).toLocaleString()
                      : '—'}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {activeProof.clientApproval.signatureImageUrl && (
                      <a
                        href={resolveDesignFileUrl(activeProof.clientApproval.signatureImageUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#00ced1] font-bold hover:underline inline-flex items-center gap-1"
                      >
                        View Signature <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {activeProof.clientApproval.signedProofDocumentUrl && (
                      <a
                        href={resolveDesignFileUrl(activeProof.clientApproval.signedProofDocumentUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#00ced1] font-bold hover:underline inline-flex items-center gap-1"
                      >
                        Signed Proof PDF <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {activeProof.status === 'revision_requested' && activeProof.clientFeedback?.feedbackNotes && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1">
                  <p className="font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <MessageSquareWarning className="w-4 h-4" />
                    Revision Requested ({activeProof.clientFeedback.revisionCategory?.replace(/_/g, ' ')})
                  </p>
                  <p className="text-slate-700 dark:text-slate-200">{activeProof.clientFeedback.feedbackNotes}</p>
                  {activeProof.clientFeedback.reviewedByClientContactName && (
                    <p className="text-[11px] text-slate-500">
                      Reviewer: {activeProof.clientFeedback.reviewedByClientContactName}
                    </p>
                  )}
                </div>
              )}

              {/* Engineering Specs & Production Files */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-[#00ced1]" />
                    <span>Engineering & Electrical Specs</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30]">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Overall Size</p>
                      <p className="font-black text-slate-900 dark:text-white">
                        {activeProof.engineeringSpecs?.overallWidthCm} × {activeProof.engineeringSpecs?.overallHeightCm} cm
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30]">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Return / Acrylic / Backer</p>
                      <p className="font-black text-slate-900 dark:text-white">
                        {activeProof.engineeringSpecs?.returnDepthCm || 0}cm /{' '}
                        {activeProof.engineeringSpecs?.acrylicThicknessMm || 0}mm /{' '}
                        {activeProof.engineeringSpecs?.backerThicknessMm || 0}mm
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30]">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">LED Modules / Wattage</p>
                      <p className="font-black text-slate-900 dark:text-white inline-flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-500" />
                        {activeProof.engineeringSpecs?.calculatedTotalLedModules || 0} pcs •{' '}
                        {activeProof.engineeringSpecs?.calculatedTotalWattage || 0}W
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30]">
                      <p className="text-[10px] font-bold text-slate-400 uppercase">PSU & Transformers</p>
                      <p className="font-black text-slate-900 dark:text-white">
                        {activeProof.engineeringSpecs?.recommendedPowerSupplyCapacityWatts || 0}W (×
                        {activeProof.engineeringSpecs?.transformerCount || 1})
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FileCode2 className="w-3.5 h-3.5 text-[#00ced1]" />
                    <span>Production & CNC Files</span>
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {[
                      { label: 'Technical Drawing PDF', url: activeProof.presentationMedia?.technicalDrawingPdfUrl },
                      { label: 'CNC / Laser Vector Cut', url: activeProof.productionFiles?.cncLaserVectorCutUrl },
                      { label: 'Letter Face Cut Path', url: activeProof.productionFiles?.letterFaceCutPath },
                      { label: 'Letter Backer Cut Path', url: activeProof.productionFiles?.letterBackerCutPath },
                      { label: 'Letter Return Contour', url: activeProof.productionFiles?.letterReturnContourPath },
                      { label: '1:1 Mounting Stencil PDF', url: activeProof.productionFiles?.fullScalePaperStencilPdfUrl },
                      { label: 'LED Layout Wiring PDF', url: activeProof.productionFiles?.ledLayoutWiringPdfUrl }
                    ].map((file) => (
                      <div
                        key={file.label}
                        className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#111c30]"
                      >
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{file.label}</span>
                        {file.url ? (
                          <a
                            href={resolveDesignFileUrl(file.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#00ced1] hover:underline"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-400">Not attached</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Submit New Proof Version Modal */}
      {isProofModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-black flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#00ced1]" />
                <span>Submit Design Proof Version (V{proofs.length + 1})</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsProofModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitProof} className="p-6 space-y-5 overflow-y-auto text-xs">
              {proofFormError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
                  {proofFormError}
                </div>
              )}

              {/* Presentation Media */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/80 dark:border-slate-800 space-y-3">
                <h3 className="font-black uppercase tracking-wider text-slate-400">Presentation Media</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FileUploadField
                    label="Daylight 3D Mockup Image"
                    required
                    value={proofForm.daylightMockupImageUrl}
                    onChange={(v) => setProofForm((p) => ({ ...p, daylightMockupImageUrl: v }))}
                    accept="image/*"
                  />
                  <FileUploadField
                    label="Night Illuminated Mockup Image"
                    value={proofForm.nightIlluminatedMockupImageUrl}
                    onChange={(v) => setProofForm((p) => ({ ...p, nightIlluminatedMockupImageUrl: v }))}
                    accept="image/*"
                  />
                </div>
                <FileUploadField
                  label="Technical Drawing PDF"
                  value={proofForm.technicalDrawingPdfUrl}
                  onChange={(v) => setProofForm((p) => ({ ...p, technicalDrawingPdfUrl: v }))}
                  accept=".pdf,image/*"
                />
              </div>

              {/* Engineering Specs */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-black uppercase tracking-wider text-slate-400">Engineering & LED Specs</h3>
                  <button
                    type="button"
                    onClick={handleAutoCalculatePsu}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] font-bold hover:bg-[#00ced1]/25 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Auto-Calc PSU Capacity</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                  {[
                    { key: 'overallWidthCm', label: 'Width (cm) *', req: true },
                    { key: 'overallHeightCm', label: 'Height (cm) *', req: true },
                    { key: 'returnDepthCm', label: 'Depth (cm)' },
                    { key: 'strokeWidthMm', label: 'Stroke (mm)' },
                    { key: 'acrylicThicknessMm', label: 'Acrylic (mm)' },
                    { key: 'backerThicknessMm', label: 'Backer (mm)' },
                    { key: 'calculatedTotalLedModules', label: 'LED Modules' },
                    { key: 'calculatedTotalWattage', label: 'Total Watts (W)' },
                    { key: 'recommendedPowerSupplyCapacityWatts', label: 'PSU Cap (W)' },
                    { key: 'transformerCount', label: 'Transformers' }
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="block font-bold mb-1 text-[11px]">{field.label}</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required={field.req}
                        value={proofForm[field.key]}
                        onChange={(e) => setProofForm((p) => ({ ...p, [field.key]: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Production Files */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/80 dark:border-slate-800 space-y-3">
                <h3 className="font-black uppercase tracking-wider text-slate-400">
                  CNC & Shop-Floor Production Files
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FileUploadField
                    label="CNC / Laser Vector Cut Path"
                    value={proofForm.cncLaserVectorCutUrl}
                    onChange={(v) => setProofForm((p) => ({ ...p, cncLaserVectorCutUrl: v }))}
                  />
                  <FileUploadField
                    label="Letter Face Cut Path"
                    value={proofForm.letterFaceCutPath}
                    onChange={(v) => setProofForm((p) => ({ ...p, letterFaceCutPath: v }))}
                  />
                  <FileUploadField
                    label="Letter Backer Cut Path"
                    value={proofForm.letterBackerCutPath}
                    onChange={(v) => setProofForm((p) => ({ ...p, letterBackerCutPath: v }))}
                  />
                  <FileUploadField
                    label="Letter Return Contour Path"
                    value={proofForm.letterReturnContourPath}
                    onChange={(v) => setProofForm((p) => ({ ...p, letterReturnContourPath: v }))}
                  />
                  <FileUploadField
                    label="1:1 Mounting Paper Stencil PDF"
                    value={proofForm.fullScalePaperStencilPdfUrl}
                    onChange={(v) => setProofForm((p) => ({ ...p, fullScalePaperStencilPdfUrl: v }))}
                  />
                  <FileUploadField
                    label="LED Layout Wiring PDF"
                    value={proofForm.ledLayoutWiringPdfUrl}
                    onChange={(v) => setProofForm((p) => ({ ...p, ledLayoutWiringPdfUrl: v }))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProofModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingProof}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submittingProof ? 'Submitting...' : 'Submit Proof to Client'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Review Modal */}
      {reviewTargetProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-black">
                {reviewDecision === 'approve'
                  ? `Approve Proof ${reviewTargetProof.proofCode}`
                  : `Request Revision for ${reviewTargetProof.proofCode}`}
              </h2>
              <button
                type="button"
                onClick={() => setReviewTargetProof(null)}
                className="p-1.5 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="p-6 space-y-4 text-xs">
              {reviewError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
                  {reviewError}
                </div>
              )}

              {reviewDecision === 'approve' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Approver Full Name *</label>
                      <input
                        type="text"
                        required
                        value={reviewForm.approverFullName}
                        onChange={(e) => setReviewForm((f) => ({ ...f, approverFullName: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Approver Job Title</label>
                      <input
                        type="text"
                        value={reviewForm.approverJobTitle}
                        onChange={(e) => setReviewForm((f) => ({ ...f, approverJobTitle: e.target.value }))}
                        placeholder="e.g., Marketing Director"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Approval Method</label>
                      <select
                        value={reviewForm.approvalMethod}
                        onChange={(e) => setReviewForm((f) => ({ ...f, approvalMethod: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                      >
                        {APPROVAL_METHODS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Witnessed By Staff</label>
                      <select
                        value={reviewForm.witnessedByEmployeeId}
                        onChange={(e) => setReviewForm((f) => ({ ...f, witnessedByEmployeeId: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                      >
                        <option value="">-- Optional --</option>
                        {employees.map((emp) => (
                          <option key={emp._id} value={emp._id}>
                            {emp.firstName} {emp.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <FileUploadField
                    label="Client Signature Image"
                    value={reviewForm.signatureImageUrl}
                    onChange={(v) => setReviewForm((f) => ({ ...f, signatureImageUrl: v }))}
                    accept="image/*"
                  />
                  <FileUploadField
                    label="Signed Proof Sheet PDF"
                    value={reviewForm.signedProofDocumentUrl}
                    onChange={(v) => setReviewForm((f) => ({ ...f, signedProofDocumentUrl: v }))}
                    accept=".pdf,image/*"
                  />
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-bold mb-1">Client Contact Name *</label>
                    <input
                      type="text"
                      required
                      value={reviewForm.reviewedByClientContactName}
                      onChange={(e) =>
                        setReviewForm((f) => ({ ...f, reviewedByClientContactName: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Revision Category *</label>
                    <select
                      value={reviewForm.revisionCategory}
                      onChange={(e) => setReviewForm((f) => ({ ...f, revisionCategory: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                    >
                      {REVISION_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Feedback Notes *</label>
                    <textarea
                      rows={3}
                      required
                      value={reviewForm.feedbackNotes}
                      onChange={(e) => setReviewForm((f) => ({ ...f, feedbackNotes: e.target.value }))}
                      placeholder="Describe exact adjustments requested by the client..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden resize-none"
                    />
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTargetProof(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className={`px-5 py-2 rounded-xl font-black text-white cursor-pointer disabled:opacity-60 ${
                    reviewDecision === 'approve'
                      ? 'bg-emerald-500 hover:bg-emerald-600'
                      : 'bg-amber-500 hover:bg-amber-600'
                  }`}
                >
                  {submittingReview
                    ? 'Saving...'
                    : reviewDecision === 'approve'
                    ? 'Confirm Client Approval'
                    : 'Submit Revision Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
