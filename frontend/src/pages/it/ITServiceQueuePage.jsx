import { useCallback, useEffect, useState } from 'react';
import {
  Inbox,
  Search,
  ShieldAlert,
  Clock,
  AlertTriangle,
  ChevronRight
} from 'lucide-react';
import itService from '../../services/itService';
import ITRequestDetailModal from './ITRequestDetailModal';
import {
  IT_CATEGORIES,
  IT_PRIORITIES,
  IT_STATUS_STYLES,
  IT_PRIORITY_STYLES,
  IT_APPROVAL_STYLES,
  formatITLabel,
  getSubcategoryLabel
} from './itConstants';

const QUEUE_STATUS_OPTIONS = [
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

export default function ITServiceQueuePage() {
  const [requests, setRequests] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [slaBreachedOnly, setSlaBreachedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedRequestId, setSelectedRequestId] = useState(null);

  const buildParams = useCallback(() => {
    const params = { limit: 60 };
    if (categoryFilter !== 'all') params.category = categoryFilter;
    if (statusFilter !== 'all') params.status = statusFilter;
    if (priorityFilter !== 'all') params.priority = priorityFilter;
    if (assignedToMe) params.assignedToMe = 'true';
    if (slaBreachedOnly) params.slaBreached = 'true';
    if (search.trim()) params.search = search.trim();
    return params;
  }, [categoryFilter, statusFilter, priorityFilter, assignedToMe, slaBreachedOnly, search]);

  const reloadQueue = useCallback(async () => {
    try {
      const res = await itService.getRequests(buildParams());
      if (res?.success) setRequests(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    let active = true;
    itService
      .getRequests(buildParams())
      .then((res) => {
        if (active && res?.success) {
          setRequests(res.data || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildParams]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Inbox className="w-5 h-5 text-[#00ced1]" />
          <span>IT Service Queue</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Triage, assign, resolve, and link Hardware, Software, and Security requests
        </p>
      </div>

      {/* Filters */}
      <div className="space-y-3">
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

          <button
            type="button"
            onClick={() => setAssignedToMe((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              assignedToMe
                ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30'
                : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Assigned to Me
          </button>

          <button
            type="button"
            onClick={() => setSlaBreachedOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              slaBreachedOnly
                ? 'bg-rose-500/20 text-rose-500 border border-rose-500/30'
                : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>SLA Breached</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter queue by status"
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
          >
            {QUEUE_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st === 'all' ? 'All Statuses' : formatITLabel(st)}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter queue by priority"
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
          >
            <option value="all">All Priorities</option>
            {IT_PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search request #, title, department..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-[#00ced1]"
            />
          </div>
        </div>
      </div>

      {/* Queue List */}
      {loading ? (
        <div className="text-xs text-slate-500 py-10 text-center">Loading service queue...</div>
      ) : requests.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No IT requests match the active queue filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {requests.map((item) => {
            const isOverdue =
              item.slaDueAt &&
              new Date(item.slaDueAt) < new Date() &&
              !['completed', 'verified', 'closed', 'rejected', 'cancelled'].includes(item.status);
            return (
              <button
                key={item._id}
                type="button"
                onClick={() => setSelectedRequestId(item._id)}
                className="w-full text-left p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 hover:border-[#00ced1]/60 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer shadow-xs"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-black text-[#008182] dark:text-[#00ced1]">
                      {item.requestNo}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                      {item.category} • {getSubcategoryLabel(item.category, item.subcategory)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        IT_PRIORITY_STYLES[item.priority] || ''
                      }`}
                    >
                      {item.priority}
                    </span>
                    {item.isConfidential && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500">
                        <ShieldAlert className="w-3 h-3" />
                        Restricted Security
                      </span>
                    )}
                    {isOverdue && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500">
                        <Clock className="w-3 h-3" />
                        SLA Overdue
                      </span>
                    )}
                  </div>

                  <h2 className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {item.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      From: {item.requestedByUserId?.email || 'User'} ({item.department})
                    </span>
                    <span>
                      Assignee: {item.assignedToUserId?.email || 'Unassigned'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.approvalRequired && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        IT_APPROVAL_STYLES[item.approvalStatus] || ''
                      }`}
                    >
                      {formatITLabel(item.approvalStatus)}
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                      IT_STATUS_STYLES[item.status] || ''
                    }`}
                  >
                    {formatITLabel(item.status)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ITRequestDetailModal
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        onUpdated={reloadQueue}
      />
    </div>
  );
}
