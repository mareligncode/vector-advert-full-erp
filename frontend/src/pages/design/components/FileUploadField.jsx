import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, Link2, CheckCircle2, Loader2, ExternalLink, X } from 'lucide-react';
import { designService, resolveDesignFileUrl } from '../../../services/designService';

export default function FileUploadField({
  label,
  required = false,
  value = '',
  onChange,
  accept = 'image/*,.pdf,.svg,.ai,.eps,.dxf,.cdr',
  placeholder = 'https://... or upload a file'
}) {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const res = await designService.uploadSingleFile(file);
      const fileUrl = res?.data?.fileUrl;
      if (fileUrl) {
        onChange(fileUrl);
      } else {
        setUploadError('Upload succeeded but no fileUrl returned');
      }
    } catch (err) {
      setUploadError(err.response?.data?.message || 'File upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const resolved = resolveDesignFileUrl(value);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
        {value && (
          <a
            href={resolved}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00ced1] hover:underline"
          >
            <span>{t('design.preview')}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] text-xs font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
              title="Clear"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111c30] hover:border-[#00ced1] text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00ced1]" />
          ) : value ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <Upload className="w-3.5 h-3.5 text-[#00ced1]" />
          )}
          <span>{uploading ? t('design.uploading') : t('design.upload')}</span>
        </button>
      </div>

      {uploadError && <p className="text-[11px] font-semibold text-rose-500">{uploadError}</p>}
    </div>
  );
}
