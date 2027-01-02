import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  Paperclip,
  UploadCloud,
  FileText,
  CheckCircle,
  XCircle,
  Trash2,
  ExternalLink,
  MessageSquare,
  AlertCircle,
  Clock,
  ShieldCheck,
  Plus
} from 'lucide-react';
import { evidenceService } from '../../services/hrService';
import { useAuth } from '../../context/AuthContext';

export default function EvidenceDrawer({
  isOpen,
  onClose,
  entityType,
  entityId,
  entityTitle
}) {
  const { t, i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const displayTitle = entityTitle || 'Record Evidence';

  const [evidence, setEvidence] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileTitle, setFileTitle] = useState('');
  const [fileDescription, setFileDescription] = useState('');
  const [newNote, setNewNote] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const MARKETING_TYPES = [
    'MarketingPlan',
    'MarketingActivity',
    'MarketingActivityApprovalRequest',
    'MarketingActivityReport',
    'MarketResearch',
    'MarketingProposal',
    'MarketingBudgetRequest',
    'Tender',
    'TenderCPORecord',
    'MarketingKPITracker',
    'MarketingProductSnapshot'
  ];
  const COO_TYPES = [
    ...MARKETING_TYPES,
    'Lead',
    'Client',
    'FollowUp',
    'SiteSurvey',
    'ClientOrder',
    'Invoice',
    'PaymentCollection',
    'CustomerComplaint',
    'CustomerFeedback',
    'WarrantyClaim',
    'DesignTask',
    'DesignProof',
    'JobOrder',
    'ProductionRequest',
    'ProductionWastage',
    'MachineMaintenanceLog',
    'MachineRepairOrder',
    'SiteInstallation',
    'CreativeProductIdea',
    'CreativeProductDesign',
    'CreativeProductPrototype',
    'CreativeProductFabrication'
  ];

  const FLEET_TYPES = [
    'Vehicle',
    'VehicleRental',
    'Driver',
    'VehicleAssignment',
    'VehicleRequest',
    'Trip',
    'VehicleExpense',
    'FuelChargingLog',
    'TrafficPenalty',
    'ProjectDelivery',
    'ImportPickup',
    'VehicleInsurance',
    'VehicleMaintenance',
    'VehicleInspection',
    'VehicleIncident',
    'FleetApprovalRequest',
    'FleetReminder',
    'FleetAuditLog'
  ];

  // Authorized roles for reviewing and verifying attachments (scoped by module)
  const canVerify = user?.roles?.some((r) => {
    if (FLEET_TYPES.includes(entityType)) {
      return ['superadmin', 'ceo', 'cao'].includes(r);
    }
    if (['superadmin', 'ceo', 'hrmanager', 'hrofficer', 'departmenthead', 'manager', 'storekeeper', 'purchasing', 'finance'].includes(r)) {
      return true;
    }
    if (r === 'cao') return !MARKETING_TYPES.includes(entityType);
    if (r === 'coo') return COO_TYPES.includes(entityType);
    if (r === 'marketinghead') return MARKETING_TYPES.includes(entityType);
    return false;
  });

  const fetchEvidence = async () => {
    if (!entityType || !entityId) return;
    try {
      setLoading(true);
      setError('');
      const res = await evidenceService.getByEntity(entityType, entityId);
      if (res && res.success) {
        setEvidence(res.data);
      } else {
        setEvidence(null);
      }
    } catch (err) {
      if (err.response?.status !== 404) {
        console.error('Failed to load evidence:', err);
      }
      setEvidence(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchEvidence();
    }
  }, [isOpen, entityType, entityId]);

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (selectedFiles.length === 0) return;
    try {
      setUploading(true);
      setError('');
      await evidenceService.addAttachment(entityType, entityId, selectedFiles, {
        title: fileTitle || selectedFiles[0].name,
        description: fileDescription
      });
      setSuccess(isAmharic ? 'ፋይሉ በተሳካ ሁኔታ ተያይዟል!' : 'Attachment uploaded successfully!');
      setSelectedFiles([]);
      setFileTitle('');
      setFileDescription('');
      fetchEvidence();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload attachment');
    } finally {
      setUploading(false);
    }
  };

  const handleReviewAttachment = async (attachmentId, status, rejectionReason = '') => {
    try {
      await evidenceService.reviewAttachment(entityType, entityId, attachmentId, status, rejectionReason);
      setSuccess(`Attachment marked as ${status}`);
      fetchEvidence();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update attachment status');
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!window.confirm('Are you sure you want to delete this attachment?')) return;
    try {
      await evidenceService.deleteAttachment(entityType, entityId, attachmentId);
      fetchEvidence();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete attachment');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    try {
      setAddingNote(true);
      await evidenceService.addNote(entityType, entityId, newNote.trim());
      setNewNote('');
      fetchEvidence();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add audit note');
    } finally {
      setAddingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    if (!window.confirm('Are you sure you want to delete this note?')) return;
    try {
      await evidenceService.deleteNote(entityType, entityId, noteId);
      fetchEvidence();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete note');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-xl h-full bg-white dark:bg-[#0e1626] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col justify-between overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center">
              <Paperclip className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{isAmharic ? 'የማስረጃና ሰነዶች ማህደር' : 'Universal Evidence & Notes'}</span>
                <span className="px-2 py-0.5 rounded-md bg-[#00ced1]/10 text-[#00ced1] font-mono text-[10px] uppercase">
                  {entityType}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-sm">
                {displayTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Upload Form */}
          <form
            onSubmit={handleFileUpload}
            className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-700/80 space-y-3"
          >
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4 text-[#00ced1]" />
              <span>{isAmharic ? 'አዲስ ማስረጃ / ሰነድ ጫን' : 'Attach Document or Receipt Scan'}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder={isAmharic ? 'የሰነዱ ርዕስ (ምሳሌ፡ የግብይት ደረሰኝ)' : 'Document Title (e.g. Supplier Invoice / Delivery Slip)'}
                value={fileTitle}
                onChange={(e) => setFileTitle(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#00ced1]"
              />
              <input
                type="file"
                multiple
                onChange={(e) => setSelectedFiles(Array.from(e.target.files))}
                className="text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#00ced1]/15 file:text-[#00ced1] hover:file:bg-[#00ced1]/25 cursor-pointer"
              />
            </div>
            <textarea
              placeholder={isAmharic ? 'ተጨማሪ ማብራሪያ ወይም ማስታወሻ...' : 'Description, vendor stamp details, or notes...'}
              value={fileDescription}
              onChange={(e) => setFileDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#00ced1] resize-none"
            />
            <button
              type="submit"
              disabled={uploading || selectedFiles.length === 0}
              className="w-full py-2 px-3 rounded-xl text-xs font-bold text-slate-950 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: '#00ced1' }}
            >
              {uploading
                ? isAmharic
                  ? 'በመጫን ላይ...'
                  : 'Uploading Document...'
                : isAmharic
                  ? 'ሰነዱን ያያይዙ'
                  : 'Upload & Save to Evidence'}
            </button>
          </form>

          {/* Attachments List */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between">
              <span>{isAmharic ? 'የተያያዙ ሰነዶች' : 'Attached Documents'}</span>
              <span className="font-mono text-[#00ced1]">({evidence?.attachments?.length || 0})</span>
            </h4>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {isAmharic ? 'ሰነዶች በመጫን ላይ...' : 'Loading evidence attachments...'}
              </div>
            ) : !evidence || !evidence.attachments || evidence.attachments.length === 0 ? (
              <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                {isAmharic ? 'ምንም የተያያዘ ሰነድ የለም።' : 'No documents attached to this record yet.'}
              </div>
            ) : (
              evidence.attachments.map((att) => (
                <div
                  key={att._id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-[#152238] border border-slate-200/80 dark:border-slate-700/80 flex flex-col gap-2.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {att.title || att.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {att.fileName} &bull; {(att.fileSize ? att.fileSize / 1024 : 0).toFixed(1)} KB
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${att.status === 'verified'
                          ? 'bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                          : att.status === 'rejected'
                            ? 'bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                            : 'bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                        }`}
                    >
                      {att.status || 'pending'}
                    </span>
                  </div>

                  {att.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0e1626] p-2 rounded-xl">
                      {att.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <a
                      href={att.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#00ced1] hover:underline flex items-center gap-1"
                    >
                      <span>{isAmharic ? 'ሰነዱን ክፈት' : 'View / Download'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    <div className="flex items-center gap-1.5">
                      {canVerify && att.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReviewAttachment(att._id, 'verified')}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                            title="Verify Attachment"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const reason = window.prompt('Enter reason for rejecting attachment:');
                              if (reason) handleReviewAttachment(att._id, 'rejected', reason);
                            }}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Reject Attachment"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteAttachment(att._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Notes / Audit Commentary Log */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#00ced1]" />
              <span>{isAmharic ? 'የኦዲት ማስታወሻዎችና አስተያየቶች' : 'Audit Notes & Commentary'}</span>
            </h4>

            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                placeholder={isAmharic ? 'አዲስ ማስታወሻ ይጻፉ...' : 'Add a note or internal verification comment...'}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#00ced1]"
              />
              <button
                type="submit"
                disabled={addingNote || !newNote.trim()}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-950 shrink-0 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: '#00ced1' }}
              >
                {addingNote ? '...' : isAmharic ? 'መዝግብ' : 'Post Note'}
              </button>
            </form>

            <div className="space-y-2 max-h-52 overflow-y-auto">
              {!evidence?.notes || evidence.notes.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400">
                  {isAmharic ? 'እስካሁን የተመዘገበ ማስታወሻ የለም።' : 'No notes recorded yet.'}
                </div>
              ) : (
                evidence.notes.map((n) => (
                  <div
                    key={n._id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] text-xs space-y-1 relative group"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {n.author?.email || 'User'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(n.createdAt).toLocaleDateString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(n._id)}
                          className="text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Delete Note"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200">{n.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {isAmharic ? 'ዝጋ' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
