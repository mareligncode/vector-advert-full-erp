import React, { useState } from 'react';
import { Printer, Plus, X } from 'lucide-react';
import FileUploadField from '../common/FileUploadField';

export default function SendToProductionForm({
  machines = [],
  machineAssignments = [],
  setMachineAssignments,
  finishingChecklist = [],
  setFinishingChecklist,
  disabled = false,
  locked = false,
  submitting = false,
  submitLabel = 'Send to Production',
  onSubmit,
  onCancel,
  eligibleTasks,
  selectedTaskId,
  onSelectTask
}) {
  const [checklistInput, setChecklistInput] = useState('');

  const toggleMachineAssignment = (m) => {
    setMachineAssignments((prev) => {
      const exists = prev.some((a) => a.machineId === m._id);
      if (exists) return prev.filter((a) => a.machineId !== m._id);
      return [
        ...prev,
        {
          machineId: m._id,
          machineName: m.name || m.machineName || m.machineCode || 'Machine',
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

  return (
    <form onSubmit={onSubmit} className="space-y-5 text-xs">
      {Array.isArray(eligibleTasks) && (
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
            Design Task (with Job Order)
          </label>
          <select
            value={selectedTaskId}
            onChange={(e) => onSelectTask?.(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
            required
          >
            <option value="">Select a design task...</option>
            {eligibleTasks.map((t) => (
              <option key={t._id} value={t._id}>
                {t.taskCode} — {t.briefTitle}
                {t.orderId?.orderNumber ? ` (${t.orderId.orderNumber})` : ''}
              </option>
            ))}
          </select>
          {eligibleTasks.length === 0 && (
            <p className="text-[11px] text-amber-500 mt-1">
              No design tasks currently have an attached job order.
            </p>
          )}
        </div>
      )}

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
                  disabled={disabled}
                  onClick={() => toggleMachineAssignment(m)}
                  className={`px-3 py-1.5 rounded-xl font-bold border transition-all ${
                    disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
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
                <h4 className="font-black text-slate-900 dark:text-white">{a.machineName}</h4>
                {!locked && (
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
                    disabled={disabled}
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
                    disabled={disabled}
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
                    disabled={disabled}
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
                  disabled={disabled}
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
            disabled={disabled}
            value={checklistInput}
            onChange={(e) => setChecklistInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (!disabled && checklistInput.trim()) {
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
            disabled={disabled || !checklistInput.trim()}
            onClick={() => {
              if (checklistInput.trim()) {
                setFinishingChecklist((prev) => [...prev, checklistInput.trim()]);
                setChecklistInput('');
              }
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        {finishingChecklist.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {finishingChecklist.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#00ced1] font-bold"
              >
                {item}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() =>
                      setFinishingChecklist((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={disabled || submitting || machineAssignments.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] text-slate-950 font-black hover:bg-[#00b8bb] disabled:opacity-50 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          {submitting ? 'Sending...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
