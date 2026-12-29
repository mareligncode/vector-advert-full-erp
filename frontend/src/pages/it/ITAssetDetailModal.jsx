import { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  RotateCcw,
  Trash2,
  Wrench,
  History,
  ShieldAlert
} from 'lucide-react';
import NativeDialog from '../communication/components/NativeDialog';
import itService from '../../services/itService';
import { useAuth } from '../../context/AuthContext';
import { canApproveITRequests, getEmployeeFullName } from '../../utils/rbac';
import {
  IT_ASSET_STATUS_STYLES,
  IT_ASSET_CONDITIONS,
  IT_DISPOSAL_METHODS,
  IT_MAINTENANCE_STATUS_STYLES,
  formatITLabel
} from './itConstants';

export default function ITAssetDetailModal({
  assetId,
  onClose,
  onUpdated,
  employees = []
}) {
  const { user } = useAuth();
  const canDispose = canApproveITRequests(user);

  const [asset, setAsset] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'history' | 'maintenance'

  // Lifecycle forms
  const [toEmployeeId, setToEmployeeId] = useState('');
  const [toDepartment, setToDepartment] = useState('');
  const [handoverCondition, setHandoverCondition] = useState('good');
  const [handoverNotes, setHandoverNotes] = useState('');

  const [disposalMethod, setDisposalMethod] = useState('scrapped');
  const [disposalReason, setDisposalReason] = useState('');

  useEffect(() => {
    if (!assetId) return undefined;
    let active = true;

    itService
      .getAssetById(assetId)
      .then((res) => {
        if (active && res?.success) {
          setAsset(res.data);
          setHandoverCondition(res.data.condition || 'good');
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.response?.data?.message || 'Failed to load IT asset');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [assetId]);

  const reloadDetail = async () => {
    if (!assetId) return;
    const res = await itService.getAssetById(assetId);
    if (res?.success) {
      setAsset(res.data);
      await onUpdated?.(res.data);
    }
  };

  const handleClose = () => {
    setAsset(null);
    setActiveTab('overview');
    setToEmployeeId('');
    setToDepartment('');
    setHandoverNotes('');
    setDisposalReason('');
    setErrorMsg('');
    onClose?.();
  };

  const handleTransferOrAssign = async (e) => {
    e.preventDefault();
    if (!asset || !toEmployeeId) return;
    try {
      setBusy(true);
      setErrorMsg('');
      const action = asset.assignedToEmployeeId ? 'transferred' : 'assigned';
      await itService.transferAsset(asset._id, {
        action,
        toEmployeeId,
        toDepartment: toDepartment.trim(),
        condition: handoverCondition,
        notes: handoverNotes.trim()
      });
      setToEmployeeId('');
      setToDepartment('');
      setHandoverNotes('');
      await reloadDetail();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to transfer IT asset');
    } finally {
      setBusy(false);
    }
  };

  const handleReturnToStock = async () => {
    if (!asset) return;
    try {
      setBusy(true);
      setErrorMsg('');
      await itService.transferAsset(asset._id, {
        action: 'returned',
        condition: handoverCondition,
        notes: handoverNotes.trim() || 'Returned to IT inventory'
      });
      setHandoverNotes('');
      await reloadDetail();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to return asset');
    } finally {
      setBusy(false);
    }
  };

  const handleDispose = async (e) => {
    e.preventDefault();
    if (!asset || !disposalReason.trim()) return;
    try {
      setBusy(true);
      setErrorMsg('');
      await itService.disposeAsset(asset._id, {
        method: disposalMethod,
        reason: disposalReason.trim()
      });
      setDisposalReason('');
      await reloadDetail();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to dispose asset');
    } finally {
      setBusy(false);
    }
  };

  return (
    <NativeDialog
      isOpen={Boolean(assetId)}
      onClose={handleClose}
      title={asset ? `${asset.assetTag} — ${asset.name}` : 'IT Asset Details'}
      maxWidthClass="max-w-3xl"
    >
      {loading && !asset ? (
        <div className="py-10 text-center text-xs text-slate-500">Loading asset details...</div>
      ) : (
        <div className="space-y-5 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold">
              {errorMsg}
            </div>
          )}

          {asset && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800">
                  {formatITLabel(asset.assetType)}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    IT_ASSET_STATUS_STYLES[asset.status] || ''
                  }`}
                >
                  {formatITLabel(asset.status)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                  Condition: {formatITLabel(asset.condition)}
                </span>
                {asset.isSecuritySensitive && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500">
                    <ShieldAlert className="w-3 h-3" />
                    Security Infrastructure
                  </span>
                )}
              </div>

              {/* Sub-tabs */}
              <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
                {[
                  { id: 'overview', label: 'Overview & Lifecycle Actions' },
                  { id: 'history', label: `Assignment History (${asset.assignmentHistory?.length || 0})` },
                  { id: 'maintenance', label: `Maintenance (${asset.maintenanceLogs?.length || 0})` }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-[#00ced1] text-[#020617]'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'overview' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/80 dark:border-slate-800">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Assigned Employee
                      </span>
                      <span className="font-semibold">
                        {asset.assignedToEmployeeId
                          ? getEmployeeFullName(asset.assignedToEmployeeId)
                          : 'Unassigned (IT Stock)'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Department / Location
                      </span>
                      <span className="font-semibold">
                        {asset.assignedDepartment || '—'}
                        {asset.physicalLocation ? ` • ${asset.physicalLocation}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Brand / Model / Serial
                      </span>
                      <span className="font-semibold">
                        {[asset.brand, asset.model, asset.serialNumber].filter(Boolean).join(' • ') || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Warranty
                      </span>
                      <span className="font-semibold">
                        {asset.warranty?.endDate
                          ? `${asset.warranty.provider || 'Covered'} until ${new Date(
                              asset.warranty.endDate
                            ).toLocaleDateString()}`
                          : 'No warranty recorded'}
                      </span>
                    </div>
                  </div>

                  {asset.specifications && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/80 dark:border-slate-800">
                      {Object.entries(asset.specifications)
                        .filter(([, val]) => Boolean(val))
                        .map(([key, val]) => (
                          <div key={key}>
                            <span className="text-[10px] uppercase text-slate-400 block font-bold">
                              {key}
                            </span>
                            <span className="font-semibold break-all">{val}</span>
                          </div>
                        ))}
                    </div>
                  )}

                  {asset.status !== 'disposed' ? (
                    <>
                      {/* Assign / Transfer Form */}
                      <form
                        onSubmit={handleTransferOrAssign}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <div className="font-black flex items-center gap-1.5 text-slate-900 dark:text-white">
                          <ArrowRightLeft className="w-4 h-4 text-[#00ced1]" />
                          <span>
                            {asset.assignedToEmployeeId ? 'Transfer Asset' : 'Assign Asset'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <select
                            required
                            value={toEmployeeId}
                            onChange={(e) => setToEmployeeId(e.target.value)}
                            aria-label="Target Employee"
                            className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                          >
                            <option value="">Select Employee...</option>
                            {employees.map((emp) => (
                              <option key={emp._id} value={emp._id}>
                                {getEmployeeFullName(emp)} ({emp.employeeNumber})
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={toDepartment}
                            onChange={(e) => setToDepartment(e.target.value)}
                            placeholder="Department (auto if blank)"
                            className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                          />
                          <select
                            value={handoverCondition}
                            onChange={(e) => setHandoverCondition(e.target.value)}
                            aria-label="Handover Condition"
                            className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                          >
                            {IT_ASSET_CONDITIONS.map((c) => (
                              <option key={c} value={c}>
                                {formatITLabel(c)}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={handoverNotes}
                            onChange={(e) => setHandoverNotes(e.target.value)}
                            placeholder="Handover notes..."
                            className="flex-1 p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                          />
                          <button
                            type="submit"
                            disabled={busy || !toEmployeeId}
                            className="px-4 py-2.5 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
                          >
                            {asset.assignedToEmployeeId ? 'Transfer' : 'Assign'}
                          </button>
                          {asset.assignedToEmployeeId && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={handleReturnToStock}
                              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 font-bold cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Return to Stock</span>
                            </button>
                          )}
                        </div>
                      </form>

                      {/* Disposal Panel */}
                      {canDispose && (
                        <form
                          onSubmit={handleDispose}
                          className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/25 space-y-3"
                        >
                          <div className="font-black text-rose-500 flex items-center gap-1.5">
                            <Trash2 className="w-4 h-4" />
                            <span>Dispose Damaged / Obsolete Asset</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <select
                              value={disposalMethod}
                              onChange={(e) => setDisposalMethod(e.target.value)}
                              aria-label="Disposal Method"
                              className="p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                            >
                              {IT_DISPOSAL_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {formatITLabel(m)}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              required
                              value={disposalReason}
                              onChange={(e) => setDisposalReason(e.target.value)}
                              placeholder="Disposal reason *"
                              className="sm:col-span-2 p-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={busy || !disposalReason.trim()}
                            className="px-4 py-2 rounded-xl bg-rose-500 text-white font-black cursor-pointer disabled:opacity-50"
                          >
                            Confirm Disposal
                          </button>
                        </form>
                      )}
                    </>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-500">
                      <strong>Disposed ({formatITLabel(asset.disposal?.method)}):</strong>{' '}
                      {asset.disposal?.reason}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'history' && (
                <div className="space-y-2">
                  {(asset.assignmentHistory || []).length === 0 ? (
                    <p className="text-slate-500 py-4 text-center">No assignment history yet.</p>
                  ) : (
                    [...asset.assignmentHistory].reverse().map((h) => (
                      <div
                        key={h._id}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="font-black flex items-center gap-1.5">
                            <History className="w-3.5 h-3.5 text-[#00ced1]" />
                            <span>{formatITLabel(h.action)}</span>
                            <span className="text-[10px] font-bold text-slate-400">
                              ({formatITLabel(h.conditionAtHandover)})
                            </span>
                          </div>
                          <div className="text-slate-600 dark:text-slate-300">
                            {h.fromEmployeeId ? getEmployeeFullName(h.fromEmployeeId) : 'Stock'} →{' '}
                            {h.toEmployeeId ? getEmployeeFullName(h.toEmployeeId) : 'Stock/Disposed'}
                            {h.toDepartment ? ` (${h.toDepartment})` : ''}
                          </div>
                          {h.notes && <div className="text-[11px] text-slate-400">{h.notes}</div>}
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {new Date(h.actionDate).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'maintenance' && (
                <div className="space-y-2">
                  {(asset.maintenanceLogs || []).length === 0 ? (
                    <p className="text-slate-500 py-4 text-center">
                      No maintenance records logged for this asset yet.
                    </p>
                  ) : (
                    asset.maintenanceLogs.map((m) => (
                      <div
                        key={m._id}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="font-black flex items-center gap-1.5">
                            <Wrench className="w-3.5 h-3.5 text-[#00ced1]" />
                            <span>
                              {m.maintenanceNo} • {formatITLabel(m.maintenanceType)}
                            </span>
                          </div>
                          <div className="text-slate-700 dark:text-slate-200">{m.summary}</div>
                          {m.workPerformed && (
                            <div className="text-[11px] text-slate-500">{m.workPerformed}</div>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                            IT_MAINTENANCE_STATUS_STYLES[m.status] || ''
                          }`}
                        >
                          {formatITLabel(m.status)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </NativeDialog>
  );
}
