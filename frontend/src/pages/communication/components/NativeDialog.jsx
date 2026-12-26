import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible modal dialog built on the native HTML <dialog> element.
 */
export default function NativeDialog({
  isOpen,
  onClose,
  title,
  maxWidthClass = 'max-w-lg',
  children
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={handleClose}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 p-0 shadow-2xl backdrop:bg-slate-950/70 backdrop:backdrop-blur-sm`}
    >
      {isOpen && (
        <div className="flex flex-col max-h-[88vh]">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <h1 id={titleId} className="text-base font-black text-slate-900 dark:text-white">
              {title}
            </h1>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close dialog"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-6 overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}
