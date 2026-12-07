import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertCircle,
  FileCode2,
  ExternalLink,
  RefreshCw,
  ArrowRight,
  Banknote
} from 'lucide-react';
import { designService, resolveDesignFileUrl } from '../../services/designService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function ProductionHandoffList() {
  const { t } = useTranslation();
  const [handoffRows, setHandoffRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState(null);
  const [lockingId, setLockingId] = useState(null);

  const fetchHandoffs = async () => {
    setLoading(true);
    setError('');
    try {
      const tasksRes = await designService.getDesignTasks({ limit: 100 });
      const tasks = Array.isArray(tasksRes?.data) ? tasksRes.data : [];
      const relevant = tasks.filter((t) =>
        ['client_approved', 'production_files_exported'].includes(t.status)
      );

      const enriched = await Promise.all(
        relevant.map(async (t) => {
          try {
            const detail = await designService.getDesignTaskById(t._id);
            const proofs = Array.isArray(detail?.proofs) ? detail.proofs : [];
            const approvedOrLocked =
              proofs.find((p) => p.isLockedForProduction) ||
              proofs.find((p) => p.clientApproval?.isApproved) ||
              proofs[0] ||
              null;
            return {
              task: detail?.data || t,
              proof: approvedOrLocked
            };
          } catch {
            return { task: t, proof: null };
          }
        })
      );
      setHandoffRows(enriched);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load production handoffs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHandoffs();
  }, []);

  const handleLock = async (proof) => {
    if (!proof) return;
    setLockingId(proof._id);
    setActionMsg(null);
    try {
      const res = await designService.lockProofForProduction(proof._id);
      setActionMsg({
        type: 'success',
        text: res?.message || `Proof ${proof.proofCode} locked and exported for production!`
      });
      await fetchHandoffs();
    } catch (err) {
      setActionMsg({
        type: 'error',
        text: err.response?.data?.message || 'Unable to lock proof (check financial clearance / credit hold)'
      });
    } finally {
      setLockingId(null);
    }
  };

  const counts = useMemo(() => {
    const readyToLock = handoffRows.filter((r) => r.proof && !r.proof.isLockedForProduction).length;
    const locked = handoffRows.filter((r) => r.proof?.isLockedForProduction).length;
    return { readyToLock, locked };
  }, [handoffRows]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00ced1]" />
            <span>{t('design.handoffTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('design.handoffSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black">
            {counts.readyToLock} Ready to Lock
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-300 text-xs font-black">
            {counts.locked} Locked & Exported
          </span>
          <button
            type="button"
            onClick={fetchHandoffs}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('design.refresh')}</span>
          </button>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            actionMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
          }`}
        >
          {actionMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Loading production handoffs...</div>
      ) : handoffRows.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-400">
          No client-approved proofs are currently in the production handoff queue.
        </div>
      ) : (
        <div className="space-y-3">
          {handoffRows.map(({ task, proof }) => {
            const order = task.orderId || {};
            const clearance = order.productionClearance || {};
            const pf = proof?.productionFiles || {};
            const attachedFiles = [
              { label: 'CNC Vector', url: pf.cncLaserVectorCutUrl },
              { label: 'Face Cut', url: pf.letterFaceCutPath },
              { label: 'Backer Cut', url: pf.letterBackerCutPath },
              { label: '1:1 Stencil', url: pf.fullScalePaperStencilPdfUrl },
              { label: 'LED Wiring', url: pf.ledLayoutWiringPdfUrl }
            ].filter((f) => Boolean(f.url));

            return (
              <div
                key={task._id}
                className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#00ced1]/10 text-[#00ced1] text-[11px] font-black">
                      {task.taskCode}
                    </span>
                    {proof && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-black">
                        {proof.proofCode}
                      </span>
                    )}
                    <StatusBadge status={task.status} size="sm" />
                    {proof?.isLockedForProduction && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-300 text-[11px] font-black">
                        <Lock className="w-3 h-3" />
                        Production Locked
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-black text-slate-900 dark:text-white">{task.briefTitle}</h3>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Order: <strong className="text-slate-700 dark:text-slate-200">{order.orderNumber || '—'}</strong>
                    </span>
                    <span>
                      Client:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {task.clientId?.displayName || task.clientId?.legalName || 'Client'}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Banknote className="w-3.5 h-3.5 text-emerald-500" />
                      Clearance:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {(clearance.financialClearanceStatus || 'pending_setup').replace(/_/g, ' ')}
                      </strong>
                    </span>
                  </div>

                  {/* Production Files */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {attachedFiles.length === 0 ? (
                      <span className="text-[11px] text-amber-500 font-semibold">
                        No CNC/wiring files attached yet
                      </span>
                    ) : (
                      attachedFiles.map((f) => (
                        <a
                          key={f.label}
                          href={resolveDesignFileUrl(f.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#111c30] hover:bg-[#00ced1]/15 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-[#00ced1] transition-colors"
                        >
                          <FileCode2 className="w-3 h-3" />
                          <span>{f.label}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/design/tasks/${task._id}`}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-[#00ced1] transition-colors"
                  >
                    <span>Inspect</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  {proof && !proof.isLockedForProduction && (
                    <button
                      type="button"
                      disabled={lockingId === proof._id}
                      onClick={() => handleLock(proof)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{lockingId === proof._id ? t('design.locking') : t('design.lockForProduction')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
