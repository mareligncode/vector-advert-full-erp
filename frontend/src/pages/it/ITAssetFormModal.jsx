import { useId, useState } from 'react';
import NativeDialog from '../communication/components/NativeDialog';
import itService from '../../services/itService';
import { useAuth } from '../../context/AuthContext';
import { canViewConfidentialIT, getEmployeeFullName } from '../../utils/rbac';
import {
  IT_ASSET_TYPES,
  IT_ASSET_CONDITIONS,
  formatITLabel
} from './itConstants';

const toDateInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

const buildInitialAssetForm = (asset) => ({
  assetTag: asset?.assetTag || '',
  name: asset?.name || '',
  assetType: asset?.assetType || 'laptop',
  brand: asset?.brand || '',
  model: asset?.model || '',
  serialNumber: asset?.serialNumber || '',
  condition: asset?.condition || 'new',
  assignedToEmployeeId: asset?.assignedToEmployeeId?._id || asset?.assignedToEmployeeId || '',
  assignedDepartment: asset?.assignedDepartment || '',
  branch: asset?.branch || '',
  physicalLocation: asset?.physicalLocation || '',
  isSecuritySensitive: Boolean(asset?.isSecuritySensitive),
  cpu: asset?.specifications?.cpu || '',
  ram: asset?.specifications?.ram || '',
  storage: asset?.specifications?.storage || '',
  operatingSystem: asset?.specifications?.operatingSystem || '',
  hostname: asset?.specifications?.hostname || '',
  ipAddress: asset?.specifications?.ipAddress || '',
  macAddress: asset?.specifications?.macAddress || '',
  purchaseDate: toDateInput(asset?.purchaseDate),
  purchaseCost: asset?.purchaseCost ?? '',
  warrantyProvider: asset?.warranty?.provider || '',
  warrantyStart: toDateInput(asset?.warranty?.startDate),
  warrantyEnd: toDateInput(asset?.warranty?.endDate),
  notes: asset?.notes || ''
});

export default function ITAssetFormModal({
  isOpen,
  onClose,
  onSaved,
  editingAsset = null,
  employees = []
}) {
  const { user } = useAuth();
  const canSetSecurity = canViewConfidentialIT(user);

  const [form, setForm] = useState(() => buildInitialAssetForm(editingAsset));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const nameId = useId();
  const typeId = useId();
  const tagId = useId();
  const serialId = useId();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      const payload = {
        name: form.name.trim(),
        assetType: form.assetType,
        brand: form.brand.trim(),
        model: form.model.trim(),
        condition: form.condition,
        assignedDepartment: form.assignedDepartment.trim(),
        branch: form.branch.trim(),
        physicalLocation: form.physicalLocation.trim(),
        specifications: {
          cpu: form.cpu.trim(),
          ram: form.ram.trim(),
          storage: form.storage.trim(),
          operatingSystem: form.operatingSystem.trim(),
          hostname: form.hostname.trim(),
          ipAddress: form.ipAddress.trim(),
          macAddress: form.macAddress.trim()
        },
        purchaseDate: form.purchaseDate || null,
        purchaseCost: form.purchaseCost === '' ? 0 : Number(form.purchaseCost),
        warranty: {
          provider: form.warrantyProvider.trim(),
          startDate: form.warrantyStart || null,
          endDate: form.warrantyEnd || null
        },
        notes: form.notes.trim()
      };

      if (canSetSecurity) {
        payload.isSecuritySensitive = Boolean(form.isSecuritySensitive);
      }
      if (form.serialNumber.trim()) {
        payload.serialNumber = form.serialNumber.trim();
      }
      if (!editingAsset) {
        if (form.assetTag.trim()) payload.assetTag = form.assetTag.trim().toUpperCase();
        if (form.assignedToEmployeeId) payload.assignedToEmployeeId = form.assignedToEmployeeId;
      }

      const res = editingAsset
        ? await itService.updateAsset(editingAsset._id, payload)
        : await itService.createAsset(payload);

      if (res?.success) {
        await onSaved?.(res.data);
        onClose?.();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save IT asset');
    } finally {
      setSaving(false);
    }
  };

  return (
    <NativeDialog
      isOpen={isOpen}
      onClose={onClose}
      title={editingAsset ? `Edit ${editingAsset.assetTag}` : 'Register IT Asset'}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor={nameId} className="block font-bold mb-1">
              Asset Name *
            </label>
            <input
              id={nameId}
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Dell Latitude 5540 / Ubiquiti UniFi Switch"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label htmlFor={typeId} className="block font-bold mb-1">
              Asset Type *
            </label>
            <select
              id={typeId}
              value={form.assetType}
              onChange={(e) => setForm({ ...form, assetType: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              {IT_ASSET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {formatITLabel(t)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {!editingAsset && (
            <div>
              <label htmlFor={tagId} className="block font-bold mb-1">
                Asset Tag (auto)
              </label>
              <input
                id={tagId}
                type="text"
                value={form.assetTag}
                onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                placeholder="IT-AST-0001"
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
          )}
          <div>
            <label className="block font-bold mb-1">Brand</label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Model</label>
            <input
              type="text"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label htmlFor={serialId} className="block font-bold mb-1">
              Serial Number
            </label>
            <input
              id={serialId}
              type="text"
              value={form.serialNumber}
              onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold mb-1">Condition</label>
            <select
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              {IT_ASSET_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {formatITLabel(c)}
                </option>
              ))}
            </select>
          </div>

          {!editingAsset && (
            <div>
              <label className="block font-bold mb-1">Initial Assignee (optional)</label>
              <select
                value={form.assignedToEmployeeId}
                onChange={(e) => setForm({ ...form, assignedToEmployeeId: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                <option value="">Keep in IT Stock</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {getEmployeeFullName(emp)} ({emp.employeeNumber})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">Department / Location</label>
            <input
              type="text"
              value={form.assignedDepartment}
              onChange={(e) => setForm({ ...form, assignedDepartment: e.target.value })}
              placeholder="e.g. Creative & Design"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        <fieldset className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
          <legend className="px-1 font-bold text-slate-700 dark:text-slate-200">
            Technical &amp; Network Specifications
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={form.cpu}
              onChange={(e) => setForm({ ...form, cpu: e.target.value })}
              placeholder="CPU"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
            <input
              type="text"
              value={form.ram}
              onChange={(e) => setForm({ ...form, ram: e.target.value })}
              placeholder="RAM"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
            <input
              type="text"
              value={form.storage}
              onChange={(e) => setForm({ ...form, storage: e.target.value })}
              placeholder="Storage"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
            <input
              type="text"
              value={form.operatingSystem}
              onChange={(e) => setForm({ ...form, operatingSystem: e.target.value })}
              placeholder="OS"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
            <input
              type="text"
              value={form.hostname}
              onChange={(e) => setForm({ ...form, hostname: e.target.value })}
              placeholder="Hostname"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
            <input
              type="text"
              value={form.ipAddress}
              onChange={(e) => setForm({ ...form, ipAddress: e.target.value })}
              placeholder="IP Address"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
            <input
              type="text"
              value={form.macAddress}
              onChange={(e) => setForm({ ...form, macAddress: e.target.value })}
              placeholder="MAC Address"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
            <input
              type="text"
              value={form.physicalLocation}
              onChange={(e) => setForm({ ...form, physicalLocation: e.target.value })}
              placeholder="Desk / Rack"
              className="p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-bold mb-1">Purchase Date</label>
            <input
              type="date"
              value={form.purchaseDate}
              onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Purchase Cost</label>
            <input
              type="number"
              min="0"
              value={form.purchaseCost}
              onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Warranty Provider</label>
            <input
              type="text"
              value={form.warrantyProvider}
              onChange={(e) => setForm({ ...form, warrantyProvider: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Warranty End Date</label>
            <input
              type="date"
              value={form.warrantyEnd}
              onChange={(e) => setForm({ ...form, warrantyEnd: e.target.value })}
              className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        {canSetSecurity && (
          <label className="inline-flex items-center gap-2 font-bold text-rose-500 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isSecuritySensitive}
              onChange={(e) => setForm({ ...form, isSecuritySensitive: e.target.checked })}
              className="w-4 h-4 rounded accent-rose-500"
            />
            <span>Security-sensitive infrastructure asset (Firewall, Server, NVR)</span>
          </label>
        )}

        <div>
          <label className="block font-bold mb-1">Notes</label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
          />
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingAsset ? 'Update Asset' : 'Register Asset'}
          </button>
        </div>
      </form>
    </NativeDialog>
  );
}
