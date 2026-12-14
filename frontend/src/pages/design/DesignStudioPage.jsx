import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ClipboardList,
  MapPin,
  Palette,
  Layers,
  MessageSquare,
  ExternalLink,
  Send,
  Plus,
  X,
  Printer,
  CheckCircle2
} from 'lucide-react';
import { designService, resolveDesignFileUrl } from '../../services/designService';
import machineService from '../../services/machineService';
import StatusBadge from '../../components/hr/StatusBadge';
import FileUploadField from '../../components/common/FileUploadField';

const STUDIO_TABS = [
  { key: 'order', label: 'Order Details', icon: ClipboardList },
  { key: 'site', label: 'Attached Site', icon: MapPin },
  { key: 'design', label: 'Design Details', icon: Palette },
  { key: 'proofs', label: 'Design Version & Proof', icon: Layers },
  { key: 'chat', label: 'Chat with that Design', icon: MessageSquare },
  { key: 'production', label: 'Send to Production', icon: Printer }
];

export default function DesignStudioPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    STUDIO_TABS.some((t) => t.key === initialTab) ? initialTab : 'order'
  );
  const [task, setTask] = useState(null);
  const [proofs, setProofs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Proof submission state
  const [showProofForm, setShowProofForm] = useState(false);
  const [proofTitle, setProofTitle] = useState('');
  const [daylightUrl, setDaylightUrl] = useState('');
  const [nightUrl, setNightUrl] = useState('');
  const [proofNotes, setProofNotes] = useState('');
  const [widthCm, setWidthCm] = useState('100');
  const [heightCm, setHeightCm] = useState('100');
  const [submittingProof, setSubmittingProof] = useState(false);

  // Local chat messages state
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([]);

  // Send to Production state
  const [machines, setMachines] = useState([]);
  const [jobOrder, setJobOrder] = useState(null);
  const [productionRequests, setProductionRequests] = useState([]);
  const [machineAssignments, setMachineAssignments] = useState([]);
  const [finishingChecklist, setFinishingChecklist] = useState([]);
  const [checklistInput, setChecklistInput] = useState('');
  const [sendingProduction, setSendingProduction] = useState(false);
  const [productionMsg, setProductionMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await designService.getDesignTaskById(id);
      const t = res?.data || null;
      setTask(t);
      setProofs(Array.isArray(res?.proofs) ? res.proofs : []);
      setMessages(Array.isArray(t?.chatMessages) ? t.chatMessages : []);
      if (Array.isArray(t?.productionAssignments) && t.productionAssignments.length > 0) {
        setMachineAssignments(t.productionAssignments);
      }
      if (Array.isArray(t?.finishingChecklist)) {
        setFinishingChecklist(t.finishingChecklist);
      }

      const [machinesRes, jobsRes] = await Promise.all([
        machineService.getMachines({ limit: 100 }).catch(() => ({ data: [] })),
        t?.orderId?._id || t?.orderId
          ? machineService
              .getJobOrders({
                clientOrderId: t.orderId?._id || t.orderId,
                limit: 20
              })
              .catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] })
      ]);
      const mList = Array.isArray(machinesRes?.data)
        ? machinesRes.data
        : Array.isArray(machinesRes)
          ? machinesRes
          : [];
      setMachines(mList);

      const jList = Array.isArray(jobsRes?.data)
        ? jobsRes.data
        : Array.isArray(jobsRes)
          ? jobsRes
          : [];
      const orderIdStr = t?.orderId?._id || t?.orderId;
      const matchedJob =
        jList.find(
          (j) =>
            (j.clientOrderId?._id || j.clientOrderId) === orderIdStr ||
            (j.orderId?._id || j.orderId) === orderIdStr
        ) || null;
      setJobOrder(matchedJob);
      if (matchedJob?._id) {
        const prRes = await machineService
          .getProductionRequests({ jobOrderId: matchedJob._id, limit: 20 })
          .catch(() => ({ data: [] }));
        const prList = Array.isArray(prRes?.data)
          ? prRes.data
          : Array.isArray(prRes)
            ? prRes
            : [];
        const matchedPrs = prList.filter(
          (pr) => (pr.jobOrderId?._id || pr.jobOrderId) === matchedJob._id
        );
        setProductionRequests(matchedPrs);
        if (matchedPrs.length > 0) {
          const pr = matchedPrs[0];
          if (Array.isArray(pr.finishingChecklist)) {
            setFinishingChecklist(pr.finishingChecklist);
          }
          if (Array.isArray(pr.machineAssignments) && pr.machineAssignments.length > 0) {
            setMachineAssignments(pr.machineAssignments);
          }
        }
      } else {
        setProductionRequests([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load design studio');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!daylightUrl) return;
    setSubmittingProof(true);
    try {
      await designService.submitDesignProofVersion(id, {
        versionTitle: proofTitle.trim() || `Version ${proofs.length + 1}`,
        presentationMedia: {
          daylightMockupImageUrl: daylightUrl,
          nightIlluminatedMockupImageUrl: nightUrl || undefined
        },
        engineeringSpecs: {
          overallWidthCm: Number(widthCm),
          overallHeightCm: Number(heightCm)
        },
        designerNotes: proofNotes.trim() || undefined
      });
      setShowProofForm(false);
      setProofTitle('');
      setDaylightUrl('');
      setNightUrl('');
      setProofNotes('');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit proof version');
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    try {
      const res = await designService.sendDesignChatMessage(id, text);
      if (Array.isArray(res?.data)) {
        setMessages(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message');
    }
  };

  const toggleMachineAssignment = (machine) => {
    setMachineAssignments((prev) => {
      const exists = prev.some((a) => a.machineId === machine._id);
      if (exists) {
        return prev.filter((a) => a.machineId !== machine._id);
      }
      return [
        ...prev,
        {
          machineId: machine._id,
          machineName: machine.name || machine.machineName || machine.machineCode || 'Machine',
          assignedFileUrl: '',
          measurement: '',
          coloring: '',
          materials: '',
          specification: ''
        }
      ];
    });
  };

  const updateAssignmentField = (machineId, field, value) => {
    setMachineAssignments((prev) =>
      prev.map((a) => (a.machineId === machineId ? { ...a, [field]: value } : a))
    );
  };

  const handleSendToProduction = async (e) => {
    e.preventDefault();
    if (machineAssignments.length === 0) return;
    setSendingProduction(true);
    setProductionMsg('');
    setError('');
    try {
      const res = await designService.sendToProduction(id, {
        jobOrderId: jobOrder?._id,
        assignments: machineAssignments,
        finishingChecklist
      });
      setProductionMsg(res?.message || 'Design & machine specifications sent to production.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send to production');
    } finally {
      setSendingProduction(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-xs text-slate-400">Loading Design Studio...</div>;
  }

  if (error || !task) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/design/tasks')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Design Tasks
        </button>
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {error || 'Design task not found.'}
        </div>
      </div>
    );
  }

  const order = task.orderId && typeof task.orderId === 'object' ? task.orderId : null;
  const client = task.clientId && typeof task.clientId === 'object' ? task.clientId : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/design/tasks')}
            className="p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#00ced1]/15 text-[#00ced1] font-black text-xs">
                {task.taskCode}
              </span>
              <h1 className="text-lg font-black text-slate-900 dark:text-white">
                {task.briefTitle}
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Design Studio Workspace
            </p>
          </div>
        </div>
        <StatusBadge status={task.status} />
      </div>

      {/* Studio Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                isActive
                  ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-xs">
        {activeTab === 'order' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Order Code</div>
              <div className="font-bold text-slate-900 dark:text-white mt-1">
                {order?.orderCode || '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Project Title</div>
              <div className="font-bold text-slate-900 dark:text-white mt-1">
                {order?.projectTitle || '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Client</div>
              <div className="font-bold text-slate-900 dark:text-white mt-1">
                {client?.displayName || client?.legalName || '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400">Order Status</div>
              <div className="font-bold text-slate-900 dark:text-white mt-1">
                {order?.status || '—'}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'site' && (() => {
          const site =
            order?.siteSurveyId && typeof order.siteSurveyId === 'object'
              ? order.siteSurveyId
              : null;
          if (!site && !order?.siteLocation) {
            return (
              <div className="py-8 text-center text-slate-400">
                No site survey or site location attached to this order.
              </div>
            );
          }
          const addr = site?.siteAddress;
          const addressParts = [
            addr?.city,
            addr?.subCity,
            addr?.woreda ? `Woreda ${addr.woreda}` : '',
            addr?.specificLandmark
          ].filter(Boolean);
          const photos = Array.isArray(site?.photos)
            ? site.photos
            : Array.isArray(site?.sitePhotos)
              ? site.sitePhotos
              : [];

          return (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {site?.surveyCode && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Survey Code</div>
                    <div className="font-black text-[#00ced1] mt-1">{site.surveyCode}</div>
                  </div>
                )}
                {(site?.surveyTitle || site?.siteName || site?.title) && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Survey Title</div>
                    <div className="font-bold text-slate-900 dark:text-white mt-1">
                      {site.surveyTitle || site.siteName || site.title}
                    </div>
                  </div>
                )}
                {site?.status && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Survey Status</div>
                    <div className="mt-1">
                      <StatusBadge status={site.status} />
                    </div>
                  </div>
                )}
                {site?.scheduledDate && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Scheduled Date</div>
                    <div className="font-bold text-slate-900 dark:text-white mt-1">
                      {new Date(site.scheduledDate).toLocaleDateString()}
                    </div>
                  </div>
                )}
                {site?.actualSurveyDate && (
                  <div>
                    <div className="text-[11px] font-bold uppercase text-slate-400">Actual Survey Date</div>
                    <div className="font-bold text-slate-900 dark:text-white mt-1">
                      {new Date(site.actualSurveyDate).toLocaleDateString()}
                    </div>
                  </div>
                )}
                {(addressParts.length > 0 || site?.locationAddress || site?.address || order?.siteLocation) && (
                  <div className="sm:col-span-2">
                    <div className="text-[11px] font-bold uppercase text-slate-400">Site Address</div>
                    <div className="font-bold text-slate-900 dark:text-white mt-1">
                      {addressParts.length > 0
                        ? addressParts.join(', ')
                        : site?.locationAddress || site?.address || order?.siteLocation}
                    </div>
                    {addr?.gpsCoordinates?.lat && addr?.gpsCoordinates?.lng && (
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        GPS: {addr.gpsCoordinates.lat}, {addr.gpsCoordinates.lng}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {site?.measurements && Object.keys(site.measurements).length > 0 && (
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Measurements
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {Object.entries(site.measurements)
                      .filter(([, v]) => v !== null && v !== undefined && v !== '')
                      .map(([k, v]) => (
                        <div
                          key={k}
                          className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800"
                        >
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            {k.replace(/([A-Z])/g, ' $1').trim()}
                          </div>
                          <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                            {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {(site?.surveyNotes || site?.technicalNotes || site?.notes) && (
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] font-bold uppercase text-slate-400 mb-1">
                    Survey Notes
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {site.surveyNotes || site.technicalNotes || site.notes}
                  </p>
                </div>
              )}

              {photos.length > 0 && (
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Site Photos ({photos.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {photos.map((photo, idx) => {
                      const url = typeof photo === 'string' ? photo : photo?.url || photo?.fileUrl;
                      if (!url) return null;
                      return (
                        <a
                          key={`${url}-${idx}`}
                          href={resolveDesignFileUrl(url)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-[#00ced1] hover:underline font-medium"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>{photo?.caption || photo?.name || `Photo ${idx + 1}`}</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === 'design' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Priority</div>
                <div className="font-bold uppercase text-slate-900 dark:text-white mt-1">
                  {task.priority || 'normal'}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Target Date</div>
                <div className="font-bold text-slate-900 dark:text-white mt-1">
                  {task.targetCompletionDate
                    ? new Date(task.targetCompletionDate).toLocaleDateString()
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Status</div>
                <div className="mt-1">
                  <StatusBadge status={task.status} />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase text-slate-400 mb-1">
                Brief Description
              </div>
              {task.briefDescription || task.clientBrandAssets?.clientNotes ? (
                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {task.briefDescription || task.clientBrandAssets?.clientNotes}
                </p>
              ) : (
                <p className="text-slate-400">No brief description provided.</p>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase text-slate-400 mb-2">
                Reference Documents
              </div>
              {Array.isArray(task.referenceDocuments) && task.referenceDocuments.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {task.referenceDocuments.map((doc, idx) => (
                    <a
                      key={`${doc.url}-${idx}`}
                      href={resolveDesignFileUrl(doc.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-[#00ced1] hover:underline font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span>{doc.name || `Document ${idx + 1}`}</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">No reference documents uploaded.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'proofs' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-slate-900 dark:text-white">
                Proof Versions ({proofs.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowProofForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 font-black hover:bg-[#00b8bb] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Submit Proof Version
              </button>
            </div>

            {showProofForm && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
                <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      Submit Proof Version
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowProofForm(false)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <form onSubmit={handleSubmitProof} className="p-6 overflow-y-auto space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Version Title
                  </label>
                  <input
                    type="text"
                    value={proofTitle}
                    onChange={(e) => setProofTitle(e.target.value)}
                    placeholder={`Version ${proofs.length + 1}`}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                  />
                </div>
                <FileUploadField
                  label="Daylight Render *"
                  required
                  value={daylightUrl}
                  onChange={setDaylightUrl}
                />
                <FileUploadField
                  label="Night Render (Optional)"
                  value={nightUrl}
                  onChange={setNightUrl}
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Overall Width (cm) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={widthCm}
                      onChange={(e) => setWidthCm(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Overall Height (cm) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Designer Notes
                  </label>
                  <textarea
                    rows={2}
                    value={proofNotes}
                    onChange={(e) => setProofNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowProofForm(false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingProof || !daylightUrl}
                    className="px-4 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 font-black disabled:opacity-50 cursor-pointer"
                  >
                    {submittingProof ? 'Submitting...' : 'Submit Proof'}
                  </button>
                </div>
                  </form>
                </div>
              </div>
            )}

            {proofs.length === 0 ? (
              <div className="py-8 text-center text-slate-400">
                No proof versions submitted yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {proofs.map((p, idx) => (
                  <div
                    key={p._id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-900 dark:text-white">
                        {p.versionTitle || `v${p.versionNumber || idx + 1}`}
                      </span>
                      <StatusBadge status={p.status} />
                    </div>
                    {p.designerNotes && (
                      <p className="text-slate-600 dark:text-slate-300">{p.designerNotes}</p>
                    )}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Daylight
                        </div>
                        {p.presentationMedia?.daylightMockupImageUrl || p.daylightRenderUrl ? (
                          <a
                            href={resolveDesignFileUrl(
                              p.presentationMedia?.daylightMockupImageUrl || p.daylightRenderUrl
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#00ced1] hover:underline font-bold"
                          >
                            <ExternalLink className="w-3 h-3" /> View Daylight
                          </a>
                        ) : (
                          <span className="text-slate-400">Not provided</span>
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Night
                        </div>
                        {p.presentationMedia?.nightIlluminatedMockupImageUrl || p.nightRenderUrl ? (
                          <a
                            href={resolveDesignFileUrl(
                              p.presentationMedia?.nightIlluminatedMockupImageUrl || p.nightRenderUrl
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#00ced1] hover:underline font-bold"
                          >
                            <ExternalLink className="w-3 h-3" /> View Night
                          </a>
                        ) : (
                          <span className="text-slate-400">Not provided</span>
                        )}
                      </div>
                    </div>

                    {(() => {
                      const feedbackList =
                        Array.isArray(p.feedbackHistory) && p.feedbackHistory.length > 0
                          ? p.feedbackHistory
                          : p.clientFeedback?.feedbackNotes
                            ? [p.clientFeedback]
                            : [];
                      if (feedbackList.length === 0) return null;
                      return (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                            Revision Feedback ({feedbackList.length})
                          </div>
                          <div className="space-y-1.5">
                            {feedbackList.map((fb, fIdx) => (
                              <div
                                key={fb._id || fIdx}
                                className="p-2.5 rounded-xl bg-white dark:bg-[#0d1526] border border-amber-500/20 space-y-0.5"
                              >
                                <div className="flex items-center justify-between gap-2 text-[10px]">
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
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="space-y-4">
            <div className="h-64 overflow-y-auto p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-3">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400">
                  No messages yet. Start a conversation about {task.taskCode}.
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div key={m._id || m.id || idx} className="space-y-0.5">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-black text-[#00ced1]">
                        {m.senderName || m.sender || 'User'}
                      </span>
                      <span className="text-slate-400">
                        {m.createdAt
                          ? new Date(m.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : m.time || ''}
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
                placeholder="Write a message about this design..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>
        )}

        {activeTab === 'production' && (() => {
          const isProductionLocked = productionRequests.length > 0;
          const isProductionDisabled = isProductionLocked || !jobOrder;
          const sentAt = productionRequests[0]?.sentToProductionAt || productionRequests[0]?.createdAt;
          return (
          <form onSubmit={handleSendToProduction} className="space-y-5">
            {productionMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{productionMsg}</span>
              </div>
            )}

            {/* Assigned Job Order Summary */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">
                  Assigned Job Order
                </div>
                {jobOrder ? (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-2 py-0.5 rounded bg-[#00ced1]/15 text-[#00ced1] font-black text-xs">
                      {jobOrder.jobOrderNumber || jobOrder.jobOrderCode || jobOrder.jobCode || 'JOB'}
                    </span>
                    <StatusBadge status={jobOrder.status} />
                  </div>
                ) : (
                  <div className="text-slate-400 mt-1">
                    No job order associated with this order yet.
                  </div>
                )}
              </div>
              {sentAt && (
                <div className="text-[11px] text-emerald-500 font-bold">
                  Last sent: {new Date(sentAt).toLocaleString()}
                </div>
              )}
            </div>

            {/* Machine Selection */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase text-slate-400">
                Select Machines ({machineAssignments.length} selected)
              </div>
              {machines.length === 0 ? (
                <div className="text-slate-400">No machines available.</div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {machines.map((m) => {
                    const selected = machineAssignments.some((a) => a.machineId === m._id);
                    return (
                      <button
                        key={m._id}
                        type="button"
                        disabled={isProductionDisabled}
                        onClick={() => toggleMachineAssignment(m)}
                        className={`px-3 py-1.5 rounded-xl font-bold border transition-all ${
                          isProductionDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                        } ${
                          selected
                            ? 'bg-[#00ced1] text-slate-950 border-[#00ced1]'
                            : 'bg-slate-50 dark:bg-[#111c30] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m.name || m.machineName || m.machineCode}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Per-Machine Specifications */}
            {machineAssignments.length > 0 && (
              <div className="space-y-4">
                {machineAssignments.map((a) => (
                  <div
                    key={a.machineId}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-slate-900 dark:text-white">
                        {a.machineName}
                      </h4>
                      {!isProductionLocked && (
                        <button
                          type="button"
                          onClick={() =>
                            setMachineAssignments((prev) =>
                              prev.filter((item) => item.machineId !== a.machineId)
                            )
                          }
                          className="text-rose-500 hover:text-rose-400 font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <FileUploadField
                      label="Assigned File"
                      value={a.assignedFileUrl}
                      onChange={(val) => updateAssignmentField(a.machineId, 'assignedFileUrl', val)}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Measurement
                        </label>
                        <input
                          type="text"
                          disabled={isProductionDisabled}
                          value={a.measurement}
                          onChange={(e) =>
                            updateAssignmentField(a.machineId, 'measurement', e.target.value)
                          }
                          placeholder="e.g., 240cm x 120cm"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1] disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Coloring
                        </label>
                        <input
                          type="text"
                          disabled={isProductionDisabled}
                          value={a.coloring}
                          onChange={(e) =>
                            updateAssignmentField(a.machineId, 'coloring', e.target.value)
                          }
                          placeholder="e.g., CMYK / Pantone 185C"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1] disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Materials
                        </label>
                        <input
                          type="text"
                          disabled={isProductionDisabled}
                          value={a.materials}
                          onChange={(e) =>
                            updateAssignmentField(a.machineId, 'materials', e.target.value)
                          }
                          placeholder="e.g., 3mm Acrylic + Alucobond"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1] disabled:opacity-60"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Specification
                      </label>
                      <textarea
                        rows={2}
                        disabled={isProductionDisabled}
                        value={a.specification}
                        onChange={(e) =>
                          updateAssignmentField(a.machineId, 'specification', e.target.value)
                        }
                        placeholder="Machine cutting, printing, or finishing specifications..."
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1] disabled:opacity-60"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Finishing Checklist */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-[11px] font-bold uppercase text-slate-400">
                Finishing Checklist ({finishingChecklist.length})
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={isProductionDisabled}
                  value={checklistInput}
                  onChange={(e) => setChecklistInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (!isProductionDisabled && checklistInput.trim()) {
                        setFinishingChecklist((prev) => [...prev, checklistInput.trim()]);
                        setChecklistInput('');
                      }
                    }
                  }}
                  placeholder="e.g., Edge polishing, Lamination, Eyelets, Packing..."
                  className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1] disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={isProductionDisabled}
                  onClick={() => {
                    if (checklistInput.trim()) {
                      setFinishingChecklist((prev) => [...prev, checklistInput.trim()]);
                      setChecklistInput('');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add
                </button>
              </div>
              {finishingChecklist.length > 0 && (
                <ul className="space-y-1.5">
                  {finishingChecklist.map((item, idx) => (
                    <li
                      key={`${item}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-800"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {idx + 1}. {item}
                      </span>
                      {!isProductionLocked && (
                        <button
                          type="button"
                          onClick={() =>
                            setFinishingChecklist((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-500 hover:text-rose-400 font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end pt-2">
              {isProductionLocked ? (
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/15 text-emerald-500 font-black">
                  <CheckCircle2 className="w-4 h-4" />
                  Sent to Production (Read-only)
                </span>
              ) : (
                <button
                  type="submit"
                  disabled={sendingProduction || machineAssignments.length === 0 || !jobOrder}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 font-black hover:bg-[#00b8bb] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {sendingProduction
                      ? 'Sending...'
                      : !jobOrder
                        ? 'Job Order Required'
                        : 'Send to Production'}
                  </span>
                </button>
              )}
            </div>
          </form>
          );
        })()}
      </div>
    </div>
  );
}
