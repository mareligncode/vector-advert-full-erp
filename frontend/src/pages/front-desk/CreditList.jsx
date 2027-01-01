import React, { useState, useEffect } from 'react';
import { CreditCard, RefreshCw, Eye, X, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { customerCreditService } from '../../services/billingCreditService';
import { clientService } from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function CreditList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [activeTab, setActiveTab] = useState('aging'); // 'aging' | 'balances'
  const [agingList, setAgingList] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [search, setSearch] = useState('');

  const [ledgerModal, setLedgerModal] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const [agingRes, clientsRes] = await Promise.allSettled([
        customerCreditService.getAgingReport(),
        clientService.getClients({ limit: 200 })
      ]);
      if (agingRes.status === 'fulfilled' && agingRes.value?.success) {
        setAgingList(agingRes.value.data?.clients || agingRes.value.data || []);
      }
      if (clientsRes.status === 'fulfilled' && clientsRes.value?.success) {
        setClients(clientsRes.value.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleEvaluateAging = async () => {
    try {
      setEvaluating(true);
      await customerCreditService.triggerAgingEvaluation();
      fetchReport();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to evaluate aging');
    } finally {
      setEvaluating(false);
    }
  };

  const openLedger = async (clientId, clientName) => {
    try {
      setLedgerLoading(true);
      setLedgerModal({ clientName, entries: [] });
      const res = await customerCreditService.getClientCreditLedger(clientId);
      if (res.success) {
        setLedgerModal({ clientName, entries: res.data?.transactions || res.data || [] });
      }
    } finally {
      setLedgerLoading(false);
    }
  };

  const filtered = agingList.filter((item) => {
    const q = search.toLowerCase();
    const name = (item.clientName || item.client?.displayName || '').toLowerCase();
    return !q || name.includes(q);
  });

  const agingPag = useSearchPagination(filtered);

  const filteredBalances = clients.filter((c) => {
    const q = search.toLowerCase();
    const name = (c.displayName || c.legalName || '').toLowerCase();
    const used = Number(c.financialMetrics?.currentOutstandingBalance ?? c.creditTerms?.currentBalance ?? 0);
    return (!q || name.includes(q)) && (c.creditTerms?.allowCredit || used > 0);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'ብድር (Credit)' : 'Credit'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic ? 'የደንበኛ ብድሮችን እና ቀሪ ሂሳቦችን ይከታተሉ።' : 'Track client credit aging, outstanding balances, and ledgers.'}
          </p>
        </div>

        <button
          type="button"
          disabled={evaluating}
          onClick={handleEvaluateAging}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs shadow-lg shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${evaluating ? 'animate-spin' : ''}`} />
          <span>{evaluating ? 'Evaluating...' : 'Evaluate Aging'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('aging')}
            className={`px-3.5 py-1.5 rounded-xl font-bold cursor-pointer ${
              activeTab === 'aging'
                ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isAmharic ? 'የብድር እድሜ ሪፖርት' : 'Credit Aging Report'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('balances')}
            className={`px-3.5 py-1.5 rounded-xl font-bold cursor-pointer ${
              activeTab === 'balances'
                ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isAmharic ? 'የደንበኞች የብድር ቀሪ' : 'Client Credit Balances'} ({filteredBalances.length})
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client..."
            className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs w-64"
          />
        </div>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading credit data...</div>
        ) : activeTab === 'balances' ? (
          filteredBalances.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">No clients with credit terms found.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Client</th>
                  <th className="py-3.5 px-4">Credit Limit (ETB)</th>
                  <th className="py-3.5 px-4">Current Balance (ETB)</th>
                  <th className="py-3.5 px-4">Available Credit (ETB)</th>
                  <th className="py-3.5 px-4">Period</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Ledger</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredBalances.map((c) => {
                  const limit = Number(c.creditTerms?.creditLimit || 0);
                  const used = Number(c.financialMetrics?.currentOutstandingBalance ?? c.creditTerms?.currentBalance ?? 0);
                  const available = Math.max(0, limit - used);
                  const onHold = Boolean(c.creditTerms?.isOnCreditHold);
                  return (
                    <tr key={c._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3.5 px-4 font-bold">{c.displayName || c.legalName || 'Client'}</td>
                      <td className="py-3.5 px-4 font-mono font-bold">{limit.toLocaleString()} ETB</td>
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-600 dark:text-amber-400">{used.toLocaleString()} ETB</td>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">{available.toLocaleString()} ETB</td>
                      <td className="py-3.5 px-4 font-mono">{c.creditTerms?.creditPeriodDays || 30} days</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                          onHold
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                        }`}>
                          {onHold ? 'On Hold' : 'Active'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openLedger(c._id, c.displayName || c.legalName || 'Client')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ledger</span>
                        </button>
                        <EvidenceButton entityType="Client" entityId={c._id} entityTitle={`Client Credit — ${c.displayName || c.legalName || c._id}`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No credit records found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Total Outstanding</th>
                <th className="py-3.5 px-4">Overdue</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {agingPag.paginatedItems.map((row, idx) => {
                const cId = row.clientId || row.client?._id || row._id;
                const cName = row.clientName || row.client?.displayName || 'Client';
                return (
                  <tr key={cId || idx} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3.5 px-4 font-bold">{cName}</td>
                    <td className="py-3.5 px-4 font-bold">{Number(row.totalOutstanding || row.balance || 0).toLocaleString()} ETB</td>
                    <td className="py-3.5 px-4 font-semibold text-rose-500">{Number(row.overdueAmount || 0).toLocaleString()} ETB</td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={row.overdueAmount > 0 ? 'overdue' : 'active'} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {cId && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openLedger(cId, cName)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ledger</span>
                          </button>
                          <EvidenceButton entityType="Client" entityId={cId} entityTitle={`Client Credit — ${cName}`} />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {!loading && (
          <div className="px-4 pb-4">
            <TablePagination
              totalItems={agingPag.totalItems}
              page={agingPag.page}
              rowsPerPage={agingPag.rowsPerPage}
              onPageChange={agingPag.setPage}
              onRowsPerPageChange={agingPag.setRowsPerPage}
            />
          </div>
        )}
      </div>

      {ledgerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base">{ledgerModal.clientName} — Credit Ledger</h2>
              <button type="button" onClick={() => setLedgerModal(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 max-h-96 overflow-y-auto text-xs space-y-2">
              {ledgerLoading ? (
                <div className="text-center text-slate-400 py-8">Loading ledger...</div>
              ) : ledgerModal.entries.length === 0 ? (
                <div className="text-center text-slate-400 py-8">No ledger transactions found.</div>
              ) : (
                ledgerModal.entries.map((entry, i) => (
                  <div key={entry._id || i} className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] flex items-center justify-between">
                    <div>
                      <div className="font-bold">{entry.description || entry.type || 'Transaction'}</div>
                      <div className="text-[11px] text-slate-400">
                        {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : ''}
                      </div>
                    </div>
                    <div className="font-black text-[#00ced1]">{Number(entry.amount || 0).toLocaleString()} ETB</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
