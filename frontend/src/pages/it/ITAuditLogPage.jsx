import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Search } from 'lucide-react';
import itService from '../../services/itService';
import { formatITLabel } from './itConstants';

const ENTITY_OPTIONS = [
  { value: '', label: 'All Entities' },
  { value: 'ITServiceRequest', label: 'Service Requests' },
  { value: 'ITAsset', label: 'IT Assets' },
  { value: 'ITAssetMaintenance', label: 'Maintenance Logs' }
];

export default function ITAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [entityType, setEntityType] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const buildParams = useCallback(() => {
    const params = { limit: 60 };
    if (entityType) params.entityType = entityType;
    if (search.trim()) params.search = search.trim();
    return params;
  }, [entityType, search]);

  useEffect(() => {
    let active = true;
    itService
      .getAuditLogs(buildParams())
      .then((res) => {
        if (active && res?.success) setLogs(res.data || []);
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
          <ShieldAlert className="w-5 h-5 text-[#00ced1]" />
          <span>IT Activity &amp; Security Audit Logs</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Immutable accountability log across IT service requests, assets, and security actions
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          aria-label="Filter audit logs by entity"
          className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
        >
          {ENTITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, action, or summary..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-[#00ced1]"
          />
        </div>
      </div>

      {/* Audit Table */}
      {loading ? (
        <div className="text-xs text-slate-500 py-10 text-center">Loading audit logs...</div>
      ) : logs.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No audit log entries match the current filter.
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#121c2e] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-black">Timestamp</th>
                  <th className="px-4 py-3 font-black">Record</th>
                  <th className="px-4 py-3 font-black">Action</th>
                  <th className="px-4 py-3 font-black">Actor</th>
                  <th className="px-4 py-3 font-black">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/40">
                    <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-black text-[#008182] dark:text-[#00ced1] block">
                        {log.entityCode || log.entityId}
                      </span>
                      <span className="text-[10px] text-slate-400">{log.entityType}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
                          {formatITLabel(log.action)}
                        </span>
                        {log.isSecuritySensitive && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500">
                            Security
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold">{log.actorId?.email || 'System'}</div>
                      {log.ipAddress && (
                        <div className="text-[10px] text-slate-400">{log.ipAddress}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {log.summary || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
