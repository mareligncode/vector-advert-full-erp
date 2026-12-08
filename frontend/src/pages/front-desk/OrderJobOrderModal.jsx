import React, { useState, useEffect, useCallback } from 'react';
import { X, ClipboardList, CheckCircle2, AlertCircle } from 'lucide-react';
import machineService from '../../services/machineService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function OrderJobOrderModal({ order, onClose, onUpdated }) {
  const [jobOrder, setJobOrder] = useState(null);
  const [productionRequests, setProductionRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null);

  const [creating, setCreating] = useState(false);
  const [priority, setPriority] = useState('normal');
  const [targetCompletionDate, setTargetCompletionDate] = useState('');
  const [productionNotes, setProductionNotes] = useState('');

  const loadJobOrder = useCallback(async () => {
    if (!order?._id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await machineService.getJobOrders({ clientOrderId: order._id, limit: 20 });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const match =
        list.find(
          (j) =>
            (j.clientOrderId?._id || j.clientOrderId) === order._id ||
            (j.orderId?._id || j.orderId) === order._id
        ) || null;
      setJobOrder(match);
      if (match?._id) {
        const prRes = await machineService
          .getProductionRequests({ jobOrderId: match._id, limit: 50 })
          .catch(() => ({ data: [] }));
        const prList = Array.isArray(prRes?.data) ? prRes.data : Array.isArray(prRes) ? prRes : [];
        setProductionRequests(
          prList.filter(
            (pr) =>
              (pr.jobOrderId?._id || pr.jobOrderId) === match._id ||
              (pr.clientOrderId?._id || pr.clientOrderId) === order._id
          )
        );
      } else {
        setProductionRequests([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load job order');
    } finally {
      setLoading(false);
    }
  }, [order?._id]);

  useEffect(() => {
    loadJobOrder();
  }, [loadJobOrder]);

  const handleCreateJobOrder = async (e) => {
    e.preventDefault();
    if (!order?._id) return;
    setCreating(true);
    setBanner(null);
    try {
      const res = await machineService.releaseJobOrder(order._id, {
        priority,
        targetCompletionDate: targetCompletionDate || undefined,
        productionNotes: productionNotes.trim() || undefined
      });
      const created = res?.data || res?.jobOrder || null;
      if (created) {
        setJobOrder(created);
      } else {
        await loadJobOrder();
      }
      setBanner({ type: 'success', text: res?.message || 'Job order created for this order.' });
      onUpdated?.();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create job order'
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Job Order — {order?.orderCode || order?.projectTitle || 'Order'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {order?.clientId?.displayName || order?.clientId?.legalName || ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {banner && (
            <div
              className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${
                banner.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
              }`}
            >
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-slate-400">Checking job order...</div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500">
              {error}
            </div>
          ) : !jobOrder ? (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  No Job Order Associated
                </h4>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                  This order does not have a job order yet. Create one below to release it to production.
                </p>
              </div>
              <form onSubmit={handleCreateJobOrder} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                    >
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Target Completion Date
                    </label>
                    <input
                      type="date"
                      value={targetCompletionDate}
                      onChange={(e) => setTargetCompletionDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Production Notes
                  </label>
                  <textarea
                    rows={3}
                    value={productionNotes}
                    onChange={(e) => setProductionNotes(e.target.value)}
                    placeholder="Instructions for machine/production team..."
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-[#00ced1]"
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-4 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black hover:bg-[#00b8bb] disabled:opacity-50 cursor-pointer"
                  >
                    {creating ? 'Creating...' : 'Create Job Order'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="px-2 py-0.5 rounded bg-[#00ced1]/15 text-[#00ced1] font-black text-[11px]">
                    {jobOrder.jobOrderCode || jobOrder.jobCode || 'JOB'}
                  </span>
                </div>
                <StatusBadge status={jobOrder.status} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Priority</div>
                  <div className="font-bold uppercase text-slate-900 dark:text-white mt-0.5">
                    {jobOrder.priority || 'normal'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Target Date</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {jobOrder.targetCompletionDate
                      ? new Date(jobOrder.targetCompletionDate).toLocaleDateString()
                      : '—'}
                  </div>
                </div>
              </div>
              {jobOrder.productionNotes && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Production Notes
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {jobOrder.productionNotes}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Associated Production Jobs ({productionRequests.length})
                </div>
                {productionRequests.length === 0 ? (
                  <p className="text-slate-400">No production jobs created for this job order yet.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {productionRequests.map((pr) => (
                      <div
                        key={pr._id}
                        className="p-2.5 rounded-xl bg-white dark:bg-[#0d1526] border border-slate-200 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-[#00ced1]">
                            {pr.requestCode || 'PR'}
                            {pr.machineId?.machineName || pr.machineId?.name
                              ? ` — ${pr.machineId.machineName || pr.machineId.name}`
                              : ''}
                          </span>
                          <StatusBadge status={pr.status} />
                        </div>
                        {pr.notes && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{pr.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
