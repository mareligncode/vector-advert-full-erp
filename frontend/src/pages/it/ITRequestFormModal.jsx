import { useId, useState } from 'react';
import { Paperclip, ShieldAlert, CheckCircle2, X } from 'lucide-react';
import NativeDialog from '../communication/components/NativeDialog';
import itService from '../../services/itService';
import {
  IT_CATEGORIES,
  IT_SUBCATEGORIES_BY_CATEGORY,
  IT_PRIORITIES,
  IT_APPROVAL_REQUIRED_SUBCATEGORIES,
  IT_CONFIDENTIAL_SUBCATEGORIES
} from './itConstants';

const createInitialForm = () => ({
  category: 'hardware',
  subcategory: 'maintenance',
  title: '',
  description: '',
  priority: 'medium',
  department: '',
  assetId: '',
  notes: '',
  isConfidential: false,
  attachments: []
});

export default function ITRequestFormModal({
  isOpen,
  onClose,
  onCreated,
  assignedAssets = []
}) {
  const [form, setForm] = useState(createInitialForm);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const categoryId = useId();
  const subcategoryId = useId();
  const priorityId = useId();
  const titleId = useId();
  const descId = useId();
  const assetSelectId = useId();
  const deptId = useId();
  const notesId = useId();
  const fileId = useId();

  const subcategories = IT_SUBCATEGORIES_BY_CATEGORY[form.category] || [];
  const requiresApproval = IT_APPROVAL_REQUIRED_SUBCATEGORIES.has(form.subcategory);
  const autoConfidential = IT_CONFIDENTIAL_SUBCATEGORIES.has(form.subcategory);

  const handleClose = () => {
    setForm(createInitialForm());
    setErrorMsg('');
    onClose?.();
  };

  const handleCategoryChange = (nextCategory) => {
    const firstSub = IT_SUBCATEGORIES_BY_CATEGORY[nextCategory]?.[0]?.value || '';
    setForm((prev) => ({
      ...prev,
      category: nextCategory,
      subcategory: firstSub
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      setUploading(true);
      setErrorMsg('');
      const uploaded = [];
      for (const file of files) {
        const res = await itService.uploadAttachment(file);
        if (res?.success && res.data) {
          uploaded.push(res.data);
        }
      }
      if (uploaded.length > 0) {
        setForm((prev) => ({
          ...prev,
          attachments: [...prev.attachments, ...uploaded]
        }));
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Attachment upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      const payload = {
        category: form.category,
        subcategory: form.subcategory,
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        notes: form.notes.trim(),
        isConfidential: autoConfidential || form.isConfidential,
        attachments: form.attachments
      };
      if (form.department.trim()) payload.department = form.department.trim();
      if (form.assetId) payload.assetId = form.assetId;

      const res = await itService.createRequest(payload);
      if (res?.success) {
        setForm(createInitialForm());
        await onCreated?.(res.data);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit IT request');
    } finally {
      setSaving(false);
    }
  };

  return (
    <NativeDialog
      isOpen={isOpen}
      onClose={handleClose}
      title="Submit IT Service Request"
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor={categoryId} className="block font-bold mb-1">
              Category *
            </label>
            <select
              id={categoryId}
              value={form.category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              {IT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={subcategoryId} className="block font-bold mb-1">
              Service Type *
            </label>
            <select
              id={subcategoryId}
              value={form.subcategory}
              onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              {subcategories.map((sub) => (
                <option key={sub.value} value={sub.value}>
                  {sub.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={priorityId} className="block font-bold mb-1">
              Priority
            </label>
            <select
              id={priorityId}
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              {IT_PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(requiresApproval || autoConfidential) && (
          <div className="flex flex-wrap gap-2">
            {requiresApproval && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Requires management / IT Lead approval before execution</span>
              </span>
            )}
            {autoConfidential && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-500/15 text-rose-500 text-[11px] font-bold">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Confidential security ticket (restricted access)</span>
              </span>
            )}
          </div>
        )}

        <div>
          <label htmlFor={titleId} className="block font-bold mb-1">
            Request Title *
          </label>
          <input
            id={titleId}
            type="text"
            required
            autoFocus
            maxLength={200}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Brief summary of the issue or service needed"
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
          />
        </div>

        <div>
          <label htmlFor={descId} className="block font-bold mb-1">
            Description *
          </label>
          <textarea
            id={descId}
            rows={3}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Provide full details, error messages, device location, or justification..."
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={assetSelectId} className="block font-bold mb-1">
              Related Device (optional)
            </label>
            <select
              id={assetSelectId}
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              <option value="">None / Not device-specific</option>
              {assignedAssets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.assetTag} — {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={deptId} className="block font-bold mb-1">
              Department Override (optional)
            </label>
            <input
              id={deptId}
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              placeholder="Auto-filled from your HR profile"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        <div>
          <label htmlFor={notesId} className="block font-bold mb-1">
            Additional Notes (optional)
          </label>
          <input
            id={notesId}
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Best time to reach you, desk number, etc."
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
          />
        </div>

        {!autoConfidential && (
          <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={form.isConfidential}
              onChange={(e) => setForm({ ...form, isConfidential: e.target.checked })}
              className="w-4 h-4 rounded accent-[#00ced1]"
            />
            <span>Mark this request as confidential (restrict to IT Security leadership)</span>
          </label>
        )}

        <div className="space-y-2">
          <label htmlFor={fileId} className="block font-bold">
            Attachments (screenshots, logs, documents)
          </label>
          <input
            id={fileId}
            type="file"
            multiple
            onChange={handleFileUpload}
            disabled={uploading}
            className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-[#00ced1]/20 file:cursor-pointer"
          />
          {uploading && <span className="text-[11px] text-[#00ced1]">Uploading...</span>}
          {form.attachments.length > 0 && (
            <ul className="space-y-1">
              {form.attachments.map((att, idx) => (
                <li
                  key={att.fileUrl || idx}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800"
                >
                  <span className="flex items-center gap-1.5 text-[11px] text-[#00ced1] truncate">
                    <Paperclip className="w-3 h-3 shrink-0" />
                    <span className="truncate">{att.originalName || att.fileName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        attachments: prev.attachments.filter((_, i) => i !== idx)
                      }))
                    }
                    aria-label="Remove attachment"
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Submitting...' : 'Submit Request'}
          </button>
        </div>
      </form>
    </NativeDialog>
  );
}
