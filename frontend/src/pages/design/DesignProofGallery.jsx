import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Layers,
  Search,
  Sun,
  Moon,
  Lock,
  ExternalLink,
  RefreshCw,
  ArrowRight,
  X,
  Ruler,
  Zap
} from 'lucide-react';
import {
  designService,
  PROOF_STATUSES,
  resolveDesignFileUrl
} from '../../services/designService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function DesignProofGallery() {
  const { t } = useTranslation();
  const [proofItems, setProofItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyCurrent, setOnlyCurrent] = useState(true);

  // Lightbox
  const [lightboxProof, setLightboxProof] = useState(null);
  const [lightboxMode, setLightboxMode] = useState('daylight');

  const fetchAllProofs = async () => {
    setLoading(true);
    setError('');
    try {
      const tasksRes = await designService.getDesignTasks({ limit: 100 });
      const tasks = Array.isArray(tasksRes?.data) ? tasksRes.data : [];
      const proofsPerTask = await Promise.all(
        tasks.map(async (t) => {
          try {
            const pRes = await designService.getDesignProofsByTask(t._id);
            const list = Array.isArray(pRes?.data) ? pRes.data : [];
            return list.map((p) => ({ ...p, task: t }));
          } catch {
            return [];
          }
        })
      );
      const flattened = proofsPerTask
        .flat()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setProofItems(flattened);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load design proofs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllProofs();
  }, []);

  const filtered = useMemo(() => {
    return proofItems.filter((p) => {
      if (onlyCurrent && !p.isCurrentVersion) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const code = (p.proofCode || '').toLowerCase();
        const brief = (p.task?.briefTitle || '').toLowerCase();
        const client = (p.task?.clientId?.displayName || '').toLowerCase();
        const orderNo = (p.task?.orderId?.orderNumber || '').toLowerCase();
        if (!code.includes(q) && !brief.includes(q) && !client.includes(q) && !orderNo.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [proofItems, onlyCurrent, statusFilter, search]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#00ced1]" />
            <span>{t('design.proofsTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('design.proofsSubtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAllProofs}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('design.refresh')}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search proof code, brief, order #, or client..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#152238] text-xs font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#152238] text-xs font-semibold outline-hidden"
        >
          <option value="all">All Proof Statuses</option>
          {PROOF_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#152238] text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={onlyCurrent}
            onChange={(e) => setOnlyCurrent(e.target.checked)}
            className="accent-[#00ced1] w-4 h-4 rounded"
          />
          <span>{t('design.currentOnly')}</span>
        </label>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Gallery Grid */}
      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Loading design proofs...</div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-400 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800">
          No design proofs match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((proof) => (
            <div
              key={proof._id}
              className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs overflow-hidden flex flex-col"
            >
              {/* Preview Image */}
              <div
                onClick={() => {
                  setLightboxProof(proof);
                  setLightboxMode('daylight');
                }}
                className="relative h-48 bg-slate-100 dark:bg-[#070b12] cursor-pointer group overflow-hidden"
              >
                <img
                  src={resolveDesignFileUrl(proof.presentationMedia?.daylightMockupImageUrl)}
                  alt={proof.proofCode}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-xs text-[#00ced1] text-[11px] font-black">
                    {proof.proofCode}
                  </span>
                  {proof.isLockedForProduction && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-500/90 text-white text-[10px] font-black">
                      <Lock className="w-3 h-3" />
                      Locked
                    </span>
                  )}
                </div>
                {proof.presentationMedia?.nightIlluminatedMockupImageUrl && (
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/80 text-indigo-300 text-[10px] font-bold">
                    <Moon className="w-3 h-3" /> Night Render Included
                  </span>
                )}
              </div>

              {/* Card Body */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-400">
                      {proof.task?.orderId?.orderNumber || 'Order'} • V{proof.versionNumber}
                    </span>
                    <StatusBadge status={proof.status} size="sm" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white line-clamp-1">
                    {proof.task?.briefTitle || 'Design Brief'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {proof.task?.clientId?.displayName || proof.task?.clientId?.legalName || 'Client'}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                  <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Ruler className="w-3 h-3 text-[#00ced1]" />
                      {proof.engineeringSpecs?.overallWidthCm}×{proof.engineeringSpecs?.overallHeightCm}cm
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Zap className="w-3 h-3 text-amber-500" />
                      {proof.engineeringSpecs?.calculatedTotalWattage || 0}W
                    </span>
                  </div>

                  <Link
                    to={`/design/tasks/${proof.designTaskId}`}
                    className="inline-flex items-center gap-1 font-black text-[#00ced1] hover:underline"
                  >
                    <span>Workspace</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="w-full max-w-4xl rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="font-black text-xs text-[#00ced1]">{lightboxProof.proofCode}</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {lightboxProof.task?.briefTitle}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLightboxMode('daylight')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    lightboxMode === 'daylight' ? 'bg-amber-500/20 text-amber-500' : 'text-slate-400'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" /> Daylight
                </button>
                {lightboxProof.presentationMedia?.nightIlluminatedMockupImageUrl && (
                  <button
                    type="button"
                    onClick={() => setLightboxMode('night')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      lightboxMode === 'night' ? 'bg-indigo-500/20 text-indigo-400' : 'text-slate-400'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" /> Nighttime
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxProof(null)}
                  className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-950 flex items-center justify-center">
              <img
                src={resolveDesignFileUrl(
                  lightboxMode === 'night' && lightboxProof.presentationMedia?.nightIlluminatedMockupImageUrl
                    ? lightboxProof.presentationMedia.nightIlluminatedMockupImageUrl
                    : lightboxProof.presentationMedia?.daylightMockupImageUrl
                )}
                alt={lightboxProof.proofCode}
                className="max-h-[70vh] object-contain"
              />
            </div>

            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <a
                href={resolveDesignFileUrl(
                  lightboxMode === 'night' && lightboxProof.presentationMedia?.nightIlluminatedMockupImageUrl
                    ? lightboxProof.presentationMedia.nightIlluminatedMockupImageUrl
                    : lightboxProof.presentationMedia?.daylightMockupImageUrl
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#00ced1] hover:underline"
              >
                <span>Open Original Resolution</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Link
                to={`/design/tasks/${lightboxProof.designTaskId}`}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#00ced1] text-slate-950 font-black"
              >
                <span>Open Task Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
