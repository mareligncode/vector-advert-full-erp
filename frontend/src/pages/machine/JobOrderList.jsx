import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  Search,
  RefreshCw,
  Eye,
  AlertTriangle,
  X,
  DollarSign
} from 'lucide-react';
import machineService, { JOB_ORDER_STATUSES } from '../../services/machineService';
import EvidenceButton from '../../components/common/EvidenceButton';

const STATUS_BADGE = {
  pending: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  queued: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300',
  in_progress: 'bg-[#00ced1]/10 text-[#00ced1]',
  paused: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300',
  completed: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  cancelled: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300'
};

export default function JobOrderList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [jobOrders, setJobOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedJob, setSelectedJob] = useState(null);
  const [costSummary, setCostSummary] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchJobOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await machineService.getJobOrders();
      const list = Array.isArray(res) ? res : res?.data || res?.jobOrders || res?.items || [];
      setJobOrders(list);
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የስራ ትዕዛዞችን መጫን አልተቻለም' : 'Failed to load job orders'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    fetchJobOrders();
  }, [fetchJobOrders]);

  const handleStatusChange = async (id, newStatus) => {
    setUpdatingId(id);
    try {
      await machineService.updateJobOrderStatus(id, newStatus);
      setJobOrders((prev) => prev.map((j) => (j.id === id ? { ...j, status: newStatus } : j)));
      if (selectedJob?.id === id) {
        setSelectedJob((prev) => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ሁኔታውን ማዘመን አልተቻለም' : 'Failed to update job order status'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleViewDetails = async (job) => {
    setSelectedJob(job);
    setCostSummary(null);
    try {
      const costRes = await machineService.getJobOrderCostSummary(job._id || job.id);
      setCostSummary(costRes?.data || costRes);
    } catch {
      // Cost summary optional
    }
  };

  const filtered = jobOrders.filter((j) => {
    const matchesStatus = statusFilter === 'all' || j.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (j.jobOrderNumber || j.jobNumber || j.job_number || '').toLowerCase().includes(q) ||
      (j.projectTitle || j.title || j.description || '').toLowerCase().includes(q) ||
      String(j._id || j.id).toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <ClipboardList className="w-6 h-6 text-[#00ced1]" />
            {isAmharic ? 'የስራ ትዕዛዞች (Job Orders)' : 'Job Orders (Shop-Floor Travelers)'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የተለቀቁ የስራ ትዕዛዞችን ይከታተሉ፣ የምርት ሂደትን ያዘምኑ እና የወጪ ማጠቃለያን ይመልከቱ።'
              : 'Track released job orders, update production progress, and inspect cost summaries.'}
          </p>
        </div>
        <button
          onClick={fetchJobOrders}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {isAmharic ? 'አድስ' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAmharic ? 'በስራ ቁጥር፣ ርዕስ ወይም መለያ ይፈልጉ...' : 'Search by job number, title, or ID...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          {JOB_ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">{isAmharic ? 'የስራ ቁጥር' : 'Job #'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ርዕስ / መግለጫ' : 'Title / Description'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ቅድሚያ' : 'Priority'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የማጠናቀቂያ ቀን' : 'Due Date'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {isAmharic ? 'የስራ ትዕዛዞችን በመጫን ላይ...' : 'Loading job orders...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    {isAmharic ? 'ምንም የስራ ትዕዛዝ አልተገኘም።' : 'No job orders match your filters.'}
                  </td>
                </tr>
              ) : (
                filtered.map((job) => {
                  const jobId = job._id || job.id;
                  const due = job.targetCompletionDate || job.dueDate || job.due_date;
                  return (
                  <tr key={jobId} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#00ced1] font-mono">
                      {job.jobOrderNumber || job.jobNumber || job.job_number || `JO-${jobId}`}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {job.projectTitle || job.title || job.description || (isAmharic ? 'የምርት ስራ' : 'Production Job')}
                    </td>
                    <td className="py-3.5 px-4 capitalize text-slate-600 dark:text-slate-300">
                      {job.priority || 'normal'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      {due ? new Date(due).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={job.status || 'pending'}
                        disabled={updatingId === jobId}
                        onChange={(e) => handleStatusChange(jobId, e.target.value)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize border-0 cursor-pointer focus:ring-2 focus:ring-[#00ced1]/40 ${
                          STATUS_BADGE[job.status] || STATUS_BADGE.pending
                        }`}
                      >
                        {JOB_ORDER_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                            {s.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <EvidenceButton entityType="JobOrder" entityId={job._id || job.id} entityTitle={`Job Order — ${job.jobOrderNumber || job.code || job._id}`} />
                        <button
                          onClick={() => handleViewDetails(job)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {isAmharic ? 'ዝርዝር' : 'Details'}
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Job Order Detail Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {selectedJob.jobNumber || selectedJob.job_number || `Job Order #${selectedJob.id}`}
              </h3>
              <button
                onClick={() => setSelectedJob(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{isAmharic ? 'ሁኔታ' : 'Status'}</p>
                  <p className="font-semibold capitalize text-slate-900 dark:text-white mt-0.5">
                    {(selectedJob.status || 'pending').replace(/_/g, ' ')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{isAmharic ? 'ቅድሚያ' : 'Priority'}</p>
                  <p className="font-semibold capitalize text-slate-900 dark:text-white mt-0.5">
                    {selectedJob.priority || 'normal'}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{isAmharic ? 'መግለጫ' : 'Description'}</p>
                <p className="text-slate-800 dark:text-slate-200 mt-1">
                  {selectedJob.description || selectedJob.title || (isAmharic ? 'ምንም መግለጫ የለም።' : 'No description provided.')}
                </p>
              </div>
              {costSummary && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/80 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                    {isAmharic ? 'የወጪ ማጠቃለያ' : 'Cost Summary'}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <span className="text-slate-500">{isAmharic ? 'ጠቅላላ የቁሳቁስ ወጪ:' : 'Total Material Cost:'}</span>
                    <span className="font-semibold text-right text-slate-900 dark:text-white">
                      {costSummary.totalMaterialCost ?? costSummary.materialCost ?? 0}
                    </span>
                    <span className="text-slate-500">{isAmharic ? 'የብክነት ወጪ:' : 'Wastage Cost:'}</span>
                    <span className="font-semibold text-right text-slate-900 dark:text-white">
                      {costSummary.wastageCost ?? 0}
                    </span>
                  </div>
                </div>
              )}
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700"
              >
                {isAmharic ? 'ዝጋ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
