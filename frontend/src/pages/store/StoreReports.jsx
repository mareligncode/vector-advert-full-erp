import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileText,
  TrendingUp,
  Warehouse
} from 'lucide-react';
import inventoryService from '../../services/inventoryService';

export default function StoreReports() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [reports, setReports] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchReports = async () => {
    try {
      setLoading(true);
      const [repRes, whRes] = await Promise.allSettled([
        inventoryService.getEndOfDayReports(),
        inventoryService.getWarehouses()
      ]);

      if (repRes.status === 'fulfilled') setReports(repRes.value.data || []);
      if (whRes.status === 'fulfilled') {
        const whs = whRes.value.data || [];
        setWarehouses(whs);
        if (whs.length > 0 && !selectedWarehouse) {
          setSelectedWarehouse(whs[0]._id);
        }
      }
    } catch (err) {
      console.error('Error fetching EOD reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleGenerateEOD = async () => {
    try {
      setGenerating(true);
      setErrorMsg('');
      await inventoryService.generateEndOfDayReport({
        warehouseId: selectedWarehouse || (warehouses[0] ? warehouses[0]._id : undefined),
        reportDate: new Date()
      });
      setSuccessMsg(
        isAmharic
          ? 'የዕለቱ የመጋዘን ማጠቃለያ ሪፖርት ተዘጋጅቷል!'
          : 'End of Day reconciliation report generated!'
      );
      fetchReports();
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          (isAmharic ? 'ሪፖርቱን ማዘጋጀት አልተቻለም' : 'Failed to generate EOD report')
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'ዕለታዊና ወቅታዊ ሪፖርቶች (EOD & Reports)' : 'Store Reports & End-of-Day'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'ዕለታዊ የመጋዘን መዝጊያ ቀሪ ሂሳቦችን፣ አጠቃላይ ዋጋዎችን እና የእንቅስቃሴ ማጠቃለያዎችን ያዘጋጁ።'
              : 'Generate and archive daily closing stock balance snapshots, valuation totals, and transaction summaries.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={selectedWarehouse}
            onChange={(e) => setSelectedWarehouse(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {warehouses.map((w) => (
              <option key={w._id} value={w._id}>
                {w.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerateEOD}
            disabled={generating}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer disabled:opacity-50"
          >
            <TrendingUp className="w-4 h-4 stroke-[3]" />
            <span>
              {generating
                ? isAmharic
                  ? 'በማዘጋጀት ላይ...'
                  : 'Generating...'
                : isAmharic
                ? 'የዛሬን ዕለታዊ ሪፖርት አውጣ'
                : 'Generate Today’s EOD Report'}
            </span>
          </button>
        </div>
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Reports Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'ያለፉ ሪፖርቶችን በመጫን ላይ...' : 'Loading historical reports...'}
          </div>
        ) : reports.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'እስካሁን የተዘጋጀ ዕለታዊ ሪፖርት የለም። ለመጀመር "የዛሬን ዕለታዊ ሪፖርት አውጣ" የሚለውን ይጫኑ።'
              : 'No End of Day reports generated yet. Click "Generate Today’s EOD Report" to create the first closing snapshot.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የሪፖርት ኮድ / ቀን' : 'Report Code / Date'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘን' : 'Warehouse'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'የዕቃዎች ብዛት' : 'Items Count'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ገቢ ብዛት' : 'Inbound Qty'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ወጪ ብዛት' : 'Outbound Qty'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'አጠቃላይ ዋጋ' : 'Total Valuation'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {reports.map((rep) => (
                  <tr key={rep._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                      {rep.reportCode || 'EOD'}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        {new Date(rep.reportDate || rep.createdAt).toLocaleDateString()}
                      </span>
                    </td>

                    <td className="py-3.5 font-medium text-slate-800 dark:text-slate-200">
                      {rep.warehouseId?.name || 'Main Warehouse'}
                    </td>

                    <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {rep.totalItemsCount || rep.items?.length || 0}
                    </td>

                    <td className="py-3.5 text-right font-mono text-emerald-400 font-semibold">
                      +{rep.totalInboundQuantity || 0}
                    </td>

                    <td className="py-3.5 text-right font-mono text-rose-400 font-semibold">
                      -{rep.totalOutboundQuantity || 0}
                    </td>

                    <td className="py-3.5 pr-1 text-right font-mono font-bold text-[#00ced1]">
                      ETB {Math.round(rep.totalValuation || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
