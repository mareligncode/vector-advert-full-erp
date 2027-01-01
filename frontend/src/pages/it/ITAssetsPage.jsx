import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Laptop,
  Plus,
  Search,
  Edit2,
  Eye,
  ShieldAlert,
  AlertCircle
} from 'lucide-react';
import itService from '../../services/itService';
import { employeeService } from '../../services/hrService';
import { getEmployeeFullName } from '../../utils/rbac';
import ITAssetFormModal from './ITAssetFormModal';
import ITAssetDetailModal from './ITAssetDetailModal';
import EvidenceButton from '../../components/common/EvidenceButton';
import {
  IT_ASSET_TYPES,
  IT_ASSET_STATUSES,
  IT_ASSET_STATUS_STYLES,
  formatITLabel
} from './itConstants';

export default function ITAssetsPage() {
  const [assets, setAssets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [selectedAssetId, setSelectedAssetId] = useState(null);
  const [referenceNow] = useState(() => Date.now());

  const buildParams = useCallback(() => {
    const params = { limit: 100 };
    if (typeFilter !== 'all') params.assetType = typeFilter;
    if (statusFilter !== 'all') params.status = statusFilter;
    if (expiringOnly) params.expiringWithinDays = 30;
    if (search.trim()) params.search = search.trim();
    return params;
  }, [typeFilter, statusFilter, expiringOnly, search]);

  const reloadAssets = useCallback(async () => {
    try {
      const res = await itService.getAssets(buildParams());
      if (res?.success) setAssets(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    itService
      .getAssets(buildParams())
      .then((res) => {
        if (active && res?.success) setAssets(res.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    employeeService
      .getEmployees({ limit: 100 })
      .then((res) => {
        if (active && res?.success) setEmployees(res.data || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const cutoff = referenceNow + 30 * 86400_000;
    return {
      total: assets.length,
      inUse: assets.filter((a) => a.status === 'in_use').length,
      inStock: assets.filter((a) => a.status === 'in_stock' || a.status === 'returned').length,
      maintenance: assets.filter((a) => a.status === 'maintenance').length,
      expiring: assets.filter((a) => {
        if (a.status === 'disposed' || !a.warranty?.endDate) return false;
        const endMs = new Date(a.warranty.endDate).getTime();
        return endMs >= referenceNow && endMs <= cutoff;
      }).length
    };
  }, [assets, referenceNow]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Laptop className="w-5 h-5 text-[#00ced1]" />
            <span>IT Asset Registry</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track IT equipment, network devices, assignments, transfers, warranties, and disposals
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingAsset(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black hover:brightness-95 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Register IT Asset</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Listed Assets', value: stats.total },
          { label: 'In Use', value: stats.inUse },
          { label: 'In Stock / Returned', value: stats.inStock },
          { label: 'Under Maintenance', value: stats.maintenance },
          { label: 'Warranty Expiring (30d)', value: stats.expiring }
        ].map((card) => (
          <div
            key={card.label}
            className="p-3.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800"
          >
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {card.label}
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {loading ? '—' : card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by asset type"
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
          >
            <option value="all">All Asset Types</option>
            {IT_ASSET_TYPES.map((t) => (
              <option key={t} value={t}>
                {formatITLabel(t)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by asset status"
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
          >
            <option value="all">All Statuses</option>
            {IT_ASSET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatITLabel(s)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setExpiringOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              expiringOnly
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Warranty Expiring (30d)</span>
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tag, name, serial, hostname..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-[#00ced1]"
          />
        </div>
      </div>

      {/* Assets List */}
      {loading ? (
        <div className="text-xs text-slate-500 py-10 text-center">Loading IT assets...</div>
      ) : assets.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No IT assets found matching your filter.
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#121c2e] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-black">Asset Tag</th>
                  <th className="px-4 py-3 font-black">Device / Equipment</th>
                  <th className="px-4 py-3 font-black">Type</th>
                  <th className="px-4 py-3 font-black">Assigned To</th>
                  <th className="px-4 py-3 font-black">Status</th>
                  <th className="px-4 py-3 font-black text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {assets.map((asset) => (
                  <tr
                    key={asset._id}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#152238]/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-black text-[#008182] dark:text-[#00ced1] whitespace-nowrap">
                      {asset.assetTag}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{asset.name}</span>
                        {asset.isSecuritySensitive && (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {[asset.brand, asset.model, asset.serialNumber]
                          .filter(Boolean)
                          .join(' • ') || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatITLabel(asset.assetType)}
                    </td>
                    <td className="px-4 py-3">
                      {asset.assignedToEmployeeId ? (
                        <div>
                          <div className="font-semibold">
                            {getEmployeeFullName(asset.assignedToEmployeeId)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {asset.assignedDepartment || '—'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">IT Stock</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          IT_ASSET_STATUS_STYLES[asset.status] || ''
                        }`}
                      >
                        {formatITLabel(asset.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <EvidenceButton entityType="AssetRegister" entityId={asset._id} entityTitle={`IT Asset — ${asset.assetName || asset.assetCode || asset._id}`} />
                        <button
                          type="button"
                          onClick={() => setSelectedAssetId(asset._id)}
                          title="Inspect & Manage Asset"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Manage</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAsset(asset);
                            setFormOpen(true);
                          }}
                          title="Edit Asset"
                          className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <ITAssetFormModal
          key={editingAsset?._id || 'create'}
          isOpen={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingAsset(null);
          }}
          onSaved={reloadAssets}
          editingAsset={editingAsset}
          employees={employees}
        />
      )}

      <ITAssetDetailModal
        assetId={selectedAssetId}
        onClose={() => setSelectedAssetId(null)}
        onUpdated={reloadAssets}
        employees={employees}
      />
    </div>
  );
}
