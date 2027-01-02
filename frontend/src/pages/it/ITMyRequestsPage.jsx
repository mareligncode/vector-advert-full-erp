import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  Plus,
  Search,
  Laptop,
  Clock,
  ShieldAlert,
  ChevronRight
} from 'lucide-react';
import itService from '../../services/itService';
import ITRequestFormModal from './ITRequestFormModal';
import ITRequestDetailModal from './ITRequestDetailModal';
import {
  IT_CATEGORIES,
  IT_STATUS_STYLES,
  IT_PRIORITY_STYLES,
  IT_APPROVAL_STYLES,
  formatITLabel,
  getSubcategoryLabel
} from './itConstants';

const STATUS_FILTER_OPTIONS = [
  'all',
  'submitted',
  'under_review',
  'approved',
  'assigned',
  'in_progress',
  'waiting',
  'completed',
  'verified',
  'closed',
  'rejected'
];

export default function ITMyRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [assignedAssets, setAssignedAssets] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const params = { mine: 'true', limit: 50 };
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (statusFilter !== 'all') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();

      const [reqRes, assetRes] = await Promise.all([
        itService.getRequests(params),
        itService.getAssets({ limit: 20 })
      ]);

      if (reqRes?.success) setRequests(reqRes.data || []);
      if (assetRes?.success) setAssignedAssets(assetRes.data || []);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, search]);

  useEffect(() => {
    let active = true;
    const params = { mine: 'true', limit: 50 };
    if (categoryFilter !== 'all') params.category = categoryFilter;
    if (statusFilter !== 'all') params.status = statusFilter;
    if (search.trim()) params.search = search.trim();

    Promise.all([itService.getRequests(params), itService.getAssets({ limit: 20 })])
      .then(([reqRes, assetRes]) => {
        if (!active) return;
        if (reqRes?.success) setRequests(reqRes.data || []);
        if (assetRes?.success) setAssignedAssets(assetRes.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [categoryFilter, statusFilter, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#00ced1]" />
            <span>My IT Service Requests</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submit and track Hardware, Software, and Security requests with IT support
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black hover:brightness-95 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New IT Request</span>
        </button>
      </div>

      {/* Assigned Equipment Strip */}
      {assignedAssets.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-slate-700 dark:text-slate-200">
            <Laptop className="w-4 h-4 text-[#00ced1]" />
            <span>Equipment Assigned to You ({assignedAssets.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {assignedAssets.map((asset) => (
              <div
                key={asset._id}
                className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200/80 dark:border-slate-700/70 text-xs"
              >
                <div className="font-black text-slate-900 dark:text-white">
                  {asset.assetTag} • {asset.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {formatITLabel(asset.assetType)} • {formatITLabel(asset.status)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#00ced1] text-[#020617]'
                : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All Categories
          </button>
          {IT_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategoryFilter(cat.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                categoryFilter === cat.value
                  ? 'bg-[#00ced1] text-[#020617]'
                  : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
          >
            {STATUS_FILTER_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st === 'all' ? 'All Statuses' : formatITLabel(st)}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search request # or title..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-[#00ced1]"
            />
          </div>
        </div>
      </div>

      {/* Request List */}
      {loading ? (
        <div className="text-xs text-slate-500 py-10 text-center">Loading your IT requests...</div>
      ) : requests.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <p className="text-xs text-slate-500">
            No IT service requests found matching your current filter.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Submit First Request</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {requests.map((reqItem) => (
            <button
              key={reqItem._id}
              type="button"
              onClick={() => setSelectedRequestId(reqItem._id)}
              className="w-full text-left p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 hover:border-[#00ced1]/60 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer shadow-xs"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-black text-[#008182] dark:text-[#00ced1]">
                    {reqItem.requestNo}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                    {reqItem.category} • {getSubcategoryLabel(reqItem.category, reqItem.subcategory)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      IT_PRIORITY_STYLES[reqItem.priority] || ''
                    }`}
                  >
                    {reqItem.priority}
                  </span>
                  {reqItem.isConfidential && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-500">
                      <ShieldAlert className="w-3 h-3" />
                      Confidential
                    </span>
                  )}
                </div>

                <h2 className="text-sm font-black text-slate-900 dark:text-white truncate">
                  {reqItem.title}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{new Date(reqItem.requestDate).toLocaleDateString()}</span>
                  {reqItem.assignedToUserId?.email && (
                    <span>Assigned: {reqItem.assignedToUserId.email}</span>
                  )}
                  {reqItem.slaDueAt && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      SLA: {new Date(reqItem.slaDueAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {reqItem.approvalRequired && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      IT_APPROVAL_STYLES[reqItem.approvalStatus] || ''
                    }`}
                  >
                    {formatITLabel(reqItem.approvalStatus)}
                  </span>
                )}
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                    IT_STATUS_STYLES[reqItem.status] || ''
                  }`}
                >
                  {formatITLabel(reqItem.status)}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>
          ))}
        </div>
      )}

      <ITRequestFormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadData}
        assignedAssets={assignedAssets}
      />

      <ITRequestDetailModal
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        onUpdated={loadData}
      />
    </div>
  );
}
