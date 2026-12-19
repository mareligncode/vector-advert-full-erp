import { useEffect, useId, useRef, useState } from 'react';
import {
  X,
  Upload,
  Link2,
  Trash2,
  ExternalLink,
  Loader2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2
} from 'lucide-react';
import { creativeService, resolveCreativeFileUrl } from '../../../services/creativeService';

const STATUS_BADGE_MAP = {
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  planned: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  in_review: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  in_progress: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  in_fabrication: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  submitted: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300',
  testing: 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300',
  revision_required: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300',
  rework: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300',
  hold: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950/60 dark:text-yellow-300',
  blocked: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  available: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  shortage: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  purchase_request: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
};

export function CreativeStatusBadge({ value }) {
  if (!value) return <span className="text-xs text-slate-400">—</span>;
  const cls =
    STATUS_BADGE_MAP[value] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize whitespace-nowrap ${cls}`}
    >
      {String(value).replace(/_/g, ' ')}
    </span>
  );
}

export function CreativeDialog({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-3xl',
  children
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const handleClose = () => {
    const dlg = dialogRef.current;
    if (dlg) dlg.returnValue = '';
    onClose?.();
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={handleClose}
      className={`m-auto w-[calc(100%-1.5rem)] ${maxWidth} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-slate-900 dark:text-slate-100 shadow-2xl p-0 overflow-hidden`}
    >
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111c30]">
        <div className="min-w-0">
          <h1 id={titleId} className="text-base font-black text-slate-900 dark:text-white truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close dialog"
          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
    </dialog>
  );
}

function CreativeReviewForm({ options, initialStatus, submitting, onClose, onSubmit }) {
  const [status, setStatus] = useState(initialStatus || options[0]?.value || 'approved');
  const [reviewSummary, setReviewSummary] = useState('');
  const summaryId = useId();

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit?.({ status, reviewSummary });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-xs font-bold text-slate-700 dark:text-slate-200">
          Decision
        </legend>
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => (
            <label
              key={opt.value}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                status === opt.value
                  ? 'border-[#00ced1] bg-[#00ced1]/15 text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <input
                type="radio"
                name="review_decision"
                value={opt.value}
                checked={status === opt.value}
                onChange={(e) => setStatus(e.target.value)}
                className="accent-[#00ced1]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label
          htmlFor={summaryId}
          className="block text-xs font-bold text-slate-700 dark:text-slate-200"
        >
          Review Summary / Notes
        </label>
        <textarea
          id={summaryId}
          name="reviewSummary"
          rows={3}
          value={reviewSummary}
          onChange={(e) => setReviewSummary(e.target.value)}
          placeholder="Add decision notes, feedback, or next actions..."
          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs font-medium focus:outline-2 focus:outline-[#00ced1]"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black cursor-pointer disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
          <span>Submit Review</span>
        </button>
      </div>
    </form>
  );
}

export function CreativeReviewModal({
  open,
  onClose,
  title = 'Review Item',
  options = [
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' }
  ],
  initialStatus,
  submitting = false,
  onSubmit
}) {
  return (
    <CreativeDialog open={open} onClose={onClose} title={title} maxWidth="max-w-lg">
      {open && (
        <CreativeReviewForm
          options={options}
          initialStatus={initialStatus}
          submitting={submitting}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </CreativeDialog>
  );
}

export function CreativeFileListEditor({ label, files = [], onChange, accept }) {
  const [uploading, setUploading] = useState(false);
  const [manualLabel, setManualLabel] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const handleUpload = async (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const uploaded = [];
      for (const file of selected) {
        const res = await creativeService.uploadFile(file);
        if (res?.data?.fileUrl) {
          uploaded.push({
            label: res.data.originalName || res.data.fileName,
            fileName: res.data.fileName,
            originalName: res.data.originalName,
            fileUrl: res.data.fileUrl,
            fileSize: res.data.fileSize,
            mimeType: res.data.fileType
          });
        }
      }
      onChange([...files, ...uploaded]);
    } catch (err) {
      setError(err.response?.data?.message || 'File upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleAddUrl = () => {
    if (!manualUrl.trim()) return;
    onChange([
      ...files,
      {
        label: manualLabel.trim() || manualUrl.trim().split('/').pop() || 'Link',
        fileUrl: manualUrl.trim()
      }
    ]);
    setManualLabel('');
    setManualUrl('');
  };

  const removeAt = (idx) => {
    onChange(files.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#111c30]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{label}</span>
        <div>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept={accept}
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-60"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00ced1]" /> : <Upload className="w-3.5 h-3.5 text-[#00ced1]" />}
            <span>{uploading ? 'Uploading...' : 'Upload Files'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={manualLabel}
          onChange={(e) => setManualLabel(e.target.value)}
          placeholder="Label (optional)"
          className="w-36 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
        />
        <div className="relative flex-1 min-w-[180px]">
          <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            placeholder="Or paste file URL..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-xs"
          />
        </div>
        <button
          type="button"
          onClick={handleAddUrl}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#00ced1] cursor-pointer"
        >
          Add URL
        </button>
      </div>

      {error && (
        <p role="status" className="text-xs font-semibold text-rose-500">
          {error}
        </p>
      )}

      {files.length > 0 && (
        <ul className="space-y-1 pt-1">
          {files.map((f, idx) => (
            <li
              key={`${f.fileUrl}-${idx}`}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 text-xs"
            >
              <a
                href={resolveCreativeFileUrl(f.fileUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#008182] dark:text-[#00ced1] hover:underline truncate"
              >
                <span className="truncate">{f.label || f.originalName || f.fileName || f.fileUrl}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <div className="flex items-center gap-2 shrink-0">
                {f.fileSize ? (
                  <span className="text-[11px] text-slate-400">
                    {(Number(f.fileSize) / 1024).toFixed(1)} KB
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  aria-label="Remove file"
                  className="p-1 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CreativePagination({ meta, onPageChange }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-3 text-xs">
      <span className="text-slate-500 dark:text-slate-400 font-medium">
        Page {meta.page} of {meta.pages} ({meta.total} total)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>
        <button
          type="button"
          disabled={meta.page >= meta.pages}
          onClick={() => onPageChange(meta.page + 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
