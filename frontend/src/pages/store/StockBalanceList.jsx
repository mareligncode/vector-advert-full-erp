import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Layers,
  Search,
  Filter,
  RefreshCw,
  Warehouse,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  TrendingUp,
  Trash2
} from 'lucide-react';
import inventoryService from '../../services/inventoryService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MANAGEMENT_ROLES } from '../../utils/rbac';

export default function StockBalanceList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canDelete = hasAnyRole(user, MANAGEMENT_ROLES);

  const [balances, setBalances] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [balRes, whRes] = await Promise.allSettled([
        inventoryService.getStockBalances(selectedWarehouse ? { warehouseId: selectedWarehouse } : {}),
        inventoryService.getWarehouses()
      ]);

      if (balRes.status === 'fulfilled') {
        setBalances(balRes.value.data || []);
      }
      if (whRes.status === 'fulfilled') {
        setWarehouses(whRes.value.data || []);
      }
    } catch (err) {
      console.error('Error fetching stock balances:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedWarehouse]);

  const filteredBalances = balances.filter((b) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const itemName = b.stockItemId?.name?.toLowerCase() || '';
    const itemCode = b.stockItemId?.code?.toLowerCase() || '';
    return itemName.includes(term) || itemCode.includes(term);
  });

  const totalValuation = filteredBalances.reduce(
    (sum, b) =>
      sum + (Number(b.totalValue) || Number(b.quantityOnHand || 0) * Number(b.movingAverageCostPerBaseUnit || 0)),
    0
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የመጋዘኖች ቀሪ ክምችት ሂሳብ' : 'Warehouse Stock Balances'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'በእጅ ያለው ትክክለኛ የዕቃ መጠን፣ ለስራ የተያዘ መጠን፣ አማካይ ዋጋ (MAC) እና አጠቃላይ የክምችት ዋጋ'
              : 'Real-time quantity on-hand, allocated job order reserves, moving average costs (MAC), and valuation.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title={isAmharic ? 'አድስ' : 'Refresh'}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-semibold uppercase">
              {isAmharic ? 'ክትትል የሚደረግባቸው ዕቃዎች' : 'Total Tracked Items'}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{filteredBalances.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#00ced1]/10 text-[#00ced1]">
            <Boxes className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-[#00ced1]/30 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-[#00ced1] font-semibold uppercase">
              {isAmharic ? 'አጠቃላይ የክምችት ዋጋ' : 'Total Inventory Valuation'}
            </div>
            <div className="text-2xl font-black text-[#00ced1] font-mono mt-1">
              ETB {Math.round(totalValuation).toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#00ced1]/15 text-[#00ced1]">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-semibold uppercase">
              {isAmharic ? 'ንቁ መጋዘኖች' : 'Active Warehouses'}
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">{warehouses.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400">
            <Warehouse className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 w-full relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={isAmharic ? 'በእቃ ስም ወይም ኮድ ፈልግ...' : 'Search by item name or code...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#00ced1]"
          />
        </div>

        <div className="w-full sm:w-64 relative">
          <Warehouse className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <select
            value={selectedWarehouse}
            onChange={(e) => setSelectedWarehouse(e.target.value)}
            className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1] cursor-pointer appearance-none"
          >
            <option value="">{isAmharic ? 'ሁሉም መጋዘኖች (All Warehouses)' : 'All Warehouses'}</option>
            {warehouses.map((w) => (
              <option key={w._id} value={w._id}>
                {w.name} ({w.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Balances Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የመጋዘን ቀሪ ሂሳብ በመስላት ላይ...' : 'Calculating stock balances...'}
          </div>
        ) : filteredBalances.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic ? 'ለተመረጠው መጋዘን የተገኘ የክምችት ሂሳብ የለም።' : 'No stock balances found for the selected warehouse filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የዕቃው ስምና ብዜት' : 'Stock Item & Multiplier'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘንና ቦታ' : 'Warehouse & Location'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'በእጅ ያለ ቀሪ' : 'Physical Balance'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'የተያዘ (Reserved)' : 'Reserved (Approved)'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ዝግጁ ቀሪ' : 'Available Balance'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'አማካይ ዋጋ (MAC)' : 'Base Avg Cost (MAC)'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'አጠቃላይ ዋጋ' : 'Total Valuation'}</th>
                  {canDelete && <th className="pb-3 text-right pr-1">{isAmharic ? 'ሰርዝ' : 'Delete'}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredBalances.map((b) => {
                  const item = b.stockItemId || {};
                  const isDepleted = (b.availableQuantity || 0) <= 0;
                  const isLow = !isDepleted && (b.availableQuantity || 0) <= (item.reorderLevelQuantity || item.minReorderLevel || 5);
                  const multiplier = item.multiplier || 1;
                  const balanceQty = b.balanceQuantity ?? b.quantityOnHand ?? 0;
                  const balanceTotalQty = b.balanceTotalQuantity ?? (balanceQty * multiplier);
                  const reservedQty = b.reservedQuantity ?? b.allocatedQuantity ?? 0;
                  const reservedTotalQty = b.reservedTotalQuantity ?? (reservedQty * multiplier);
                  const availQty = b.availableQuantity ?? (balanceQty - reservedQty);
                  const availTotalQty = b.availableTotalQuantity ?? (availQty * multiplier);
                  const macCost = b.movingAverageCostPerBaseUnit ?? item.averageUnitCost ?? 0;

                  return (
                    <tr key={b._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-medium text-slate-900 dark:text-slate-100">
                        <span className="font-mono text-[11px] text-[#00ced1] block font-bold">{item.code || 'ITEM'}</span>
                        <span className="font-semibold">{item.name || 'Stock Item'}</span>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5 font-mono">
                          <span>1 {item.unit} = {multiplier} {item.baseUnit || item.unit}</span>
                          <span className="text-slate-500">({item.multiplierNumerator || 1}/{item.multiplierDenominator || 1})</span>
                        </div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-300">
                        <span className="font-semibold block">{b.warehouseId?.name || 'Main Warehouse'}</span>
                        <span className="text-[11px] text-slate-400">
                          {b.locationId?.name ? `Shelf/Bin: ${b.locationId.name}` : b.binLocation || 'General Zone'}
                        </span>
                      </td>

                      <td className="py-3.5 text-right font-mono text-slate-800 dark:text-slate-200">
                        <span className="font-bold block">{Number(balanceQty).toLocaleString()} {item.unit}</span>
                        <span className="text-[10px] text-slate-400 font-normal">
                          {Number(balanceTotalQty).toLocaleString()} {item.baseUnit || item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 text-right font-mono text-amber-500">
                        <span className="font-semibold block">{Number(reservedQty).toLocaleString()} {item.unit}</span>
                        <span className="text-[10px] text-amber-400/80 font-normal">
                          {Number(reservedTotalQty).toLocaleString()} {item.baseUnit || item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 text-right font-mono">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md font-bold text-[11px] ${
                            isDepleted
                              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                              : isLow
                              ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                              : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          }`}
                        >
                          {Number(availQty).toLocaleString()} {item.unit}
                        </span>
                        <span className="block text-[10px] text-slate-400 font-normal mt-0.5">
                          {Number(availTotalQty).toLocaleString()} {item.baseUnit || item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                        ETB {Number(macCost).toFixed(2)}
                        <span className="block text-[10px] text-slate-400 font-normal">
                          / {item.baseUnit || item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 pr-1 text-right font-mono font-bold text-[#00ced1]">
                        ETB{' '}
                        {Math.round(
                          Number(b.totalValue) || (Number(balanceTotalQty) * Number(macCost))
                        ).toLocaleString()}
                      </td>

                      {canDelete && (
                        <td className="py-3.5 pr-1 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(isAmharic ? 'ይህን የቀሪ ሂሳብ መዝገብ መሰረዝ ይፈልጋሉ?' : 'Delete this stock balance record?')) return;
                              await inventoryService.deleteStockBalance(b._id);
                              fetchData();
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-colors cursor-pointer"
                            title={isAmharic ? 'ሰርዝ' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
