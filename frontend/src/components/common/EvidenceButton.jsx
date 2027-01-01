import { useState } from 'react';
import { Paperclip } from 'lucide-react';
import EvidenceDrawer from './EvidenceDrawer';

/**
 * Self-contained universal Evidence attachment button + drawer.
 * Drop into any table row or detail header across the ERP to attach, view,
 * and verify documents in the universal MongoDB `Evidence` table.
 */
export default function EvidenceButton({
  entityType,
  entityId,
  entityTitle,
  label = '',
  className = '',
  title = 'Attachments (Evidence)'
}) {
  const [open, setOpen] = useState(false);
  if (!entityType || !entityId) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={title}
        className={
          className ||
          'inline-flex items-center gap-1 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer'
        }
      >
        <Paperclip className="w-3.5 h-3.5" />
        {label && <span className="text-[11px] font-bold">{label}</span>}
      </button>
      {open && (
        <EvidenceDrawer
          isOpen={open}
          onClose={() => setOpen(false)}
          entityType={entityType}
          entityId={entityId}
          entityTitle={entityTitle || `${entityType} — ${entityId}`}
        />
      )}
    </>
  );
}
