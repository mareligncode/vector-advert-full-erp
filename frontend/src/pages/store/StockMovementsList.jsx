import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Search,
  Filter,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  Warehouse,
  Boxes,
  Trash2,
  Eye
} from 'lucide-react';
import inventoryService from '../../services/inventoryService';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MANAGEMENT_ROLES, FINANCIAL_VIEW_ROLES, ROLES } from '../../utils/rbac';
import DetailViewModal from '../../components/common/DetailViewModal';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';

const MOVEMENT_TYPE_LABELS = {
  GRV_RECEIPT: { en: 'GRV Receipt', am: 'ገቢ እቃ (GRV)' },
  SIV_ISSUE: { en: 'SIV Issue', am: 'ወጪ እቃ (SIV)' },
  STAFF_RETURN: { en: 'Staff Return', am: 'የሰራተኛ ተመላሽ' },
  ADJUSTMENT_PLUS: { en: 'Adjustment (+)', am: 'የክምችት ጭማሪ (+)' },
  ADJUSTMENT_MINUS: { en: 'Adjustment (-)', am: 'የክምችት ቅናሽ (-)' },
  TRANSFER_IN: { en: 'Transfer In', am: 'ገቢ ዝውውር' },
  TRANSFER_OUT: { en: 'Transfer Out', am: 'ወጪ ዝውውር' },
  STOCK_COUNT: { en: 'Stock Count', am: 'የእቃ ቆጠራ' },
  WASTE_DISPOSAL: { en: 'Waste / Disposal', am: 'ብክነት / መወገድ' },
  OPENING_BALANCE: { en: 'Opening Balance', am: 'መነሻ ቀሪ ሂሳብ' }
};

export default function StockMovementsList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canDelete = hasAnyRole(user, MANAGEMENT_ROLES);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.STOREKEEPER]);

  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [movementTypeFilter, setMovementTypeFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMovement, setViewMovement] = useState(null);

  const fetchMovements = async () => {
    try {
      setLoading(true);
      const params = {};
      if (movementTypeFilter) params.movementType = movementTypeFilter;
      const res = await inventoryService.getStockMovements(params);
      setMovements(res.data || []);
    } catch (err) {
      console.error('Error fetching movements:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMovements();
  }, [movementTypeFilter]);

  const filteredMovements = movements.filter((m) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const itemName = m.stockItemId?.name?.toLowerCase() || '';
    const itemCode = m.stockItemId?.code?.toLowerCase() || '';
    const refCode = m.referenceCode?.toLowerCase() || '';
    return itemName.includes(term) || itemCode.includes(term) || refCode.includes(term);
  });

  const {
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems: paginatedMovements,
    totalItems: totalMovements
  } = useSearchPagination(filteredMovements);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የእቃዎች እንቅስቃሴ መዝገብ (Movement Ledger)' : 'Stock Movement Ledger & Audit Trail'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'ሁሉንም የገቢ (GRV)፣ ወጪ (SIV)፣ ማስተካከያ፣ ዝውውር እና ብክነት እንቅስቃሴዎች የያዘ ቋሚ መዝገብ።'
              : 'Complete immutable ledger of all inbound GRVs, outbound SIVs, adjustments, transfers, and write-offs.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchMovements}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col sm:flex-row items-center gap-3">
        <div className="flex-1 w-full relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={isAmharic ? 'በማጣቀሻ ኮድ ወይም በእቃ ስም ፈልግ...' : 'Search by reference code or item name...'}
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#00ced1]"
          />
        </div>

        <div className="w-full sm:w-64">
          <select
            value={movementTypeFilter}
            onChange={(e) => setMovementTypeFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
          >
            <option value="">{isAmharic ? 'ሁሉም የእንቅስቃሴ አይነቶች' : 'All Movement Types'}</option>
            <option value="grv">{isAmharic ? 'GRV (ገቢ ዕቃ)' : 'GRV (Goods Received Receipt)'}</option>
            <option value="siv">{isAmharic ? 'SIV (ወጪ ዕቃ)' : 'SIV (Store Issue Voucher)'}</option>
            <option value="transfer_in">{isAmharic ? 'ወደ ውስጥ ዝውውር' : 'Transfer In'}</option>
            <option value="transfer_out">{isAmharic ? 'ወደ ውጭ ዝውውር' : 'Transfer Out'}</option>
            <option value="adjustment">{isAmharic ? 'የክምችት ማስተካከያ' : 'Stock Adjustment'}</option>
            <option value="return">{isAmharic ? 'የሰራተኛ / አቅራቢ ተመላሽ' : 'Staff / Supplier Return'}</option>
            <option value="waste">{isAmharic ? 'ብክነትና ውድቅ' : 'Scrap & Waste Write-off'}</option>
            <option value="count">{isAmharic ? 'የቆጠራ ማስታረቂያ' : 'Count Reconciliation'}</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የእንቅስቃሴ መዝገብ በመጫን ላይ...' : 'Loading ledger audit records...'}
          </div>
        ) : filteredMovements.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic ? 'ከማጣሪያው ጋር የሚዛመድ የእቃ እንቅስቃሴ አልተገኘም።' : 'No stock movements found matching filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'ቀንና ሰዓት' : 'Timestamp'}</th>
                  <th className="pb-3">{isAmharic ? 'አይነት' : 'Type'}</th>
                  <th className="pb-3">{isAmharic ? 'የማጣቀሻ ኮድ' : 'Reference Code & Doc'}</th>
                  <th className="pb-3">{isAmharic ? 'ዕቃ' : 'Stock Item'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘንና ቦታ' : 'Warehouse & Location'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'የጥቅል እንቅስቃሴ' : 'Pack Movement'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ጠቅላላ መሠረታዊ ብዛት' : 'Base Total Qty'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'አማካይ ዋጋ (MAC)' : 'MAC Snapshot'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedMovements.map((m) => {
                  const item = m.stockItemId || {};
                  const isPositive =
                    Number(m.quantityIn || 0) > 0 || Number(m.quantityDelta || 0) > 0;
                  const deltaPack =
                    m.quantityIn > 0 ? `+${m.quantityIn}` : m.quantityOut > 0 ? `-${m.quantityOut}` : m.quantityDelta;
                  const deltaBase =
                    m.totalQuantityIn > 0
                      ? `+${m.totalQuantityIn}`
                      : m.totalQuantityOut > 0
                      ? `-${m.totalQuantityOut}`
                      : (Number(deltaPack || 0) * (item.multiplier || 1)).toFixed(2);

                  return (
                    <tr key={m._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 pl-1 font-mono text-slate-500 text-[11px]">
                        {new Date(m.createdAt || m.movementDate).toLocaleString()}
                      </td>

                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md font-bold text-[10px] uppercase font-mono ${
                            isPositive
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          }`}
                        >
                          {(() => {
                            const key = String(m.movementType || '').toUpperCase();
                            const info = MOVEMENT_TYPE_LABELS[key];
                            return info ? (isAmharic ? info.am : info.en) : m.movementType;
                          })()}
                        </span>
                      </td>

                      <td className="py-3.5 font-mono">
                        <span className="font-bold text-[#00ced1] block">{m.movementCode || m.referenceCode || 'N/A'}</span>
                        <span className="text-[10px] text-slate-400 font-sans">{m.referenceType || 'Ledger Entry'}</span>
                      </td>

                      <td className="py-3.5 font-medium text-slate-800 dark:text-slate-200">
                        {item.name || 'Stock Item'}
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono mt-0.5">
                          <span className="text-[#00ced1] font-bold">{item.code || ''}</span>
                          <span>(1 {m.unit || item.unit} = {m.multiplier || item.multiplier || 1} {m.baseUnit || item.baseUnit})</span>
                        </div>
                      </td>

                      <td className="py-3.5 text-slate-600 dark:text-slate-400">
                        <span className="font-semibold block">{m.warehouseId?.name || 'Store'}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{m.locationId?.name || 'General Zone'}</span>
                      </td>

                      <td className="py-3.5 text-right font-mono font-bold">
                        <span className={isPositive ? 'text-emerald-400' : 'text-rose-400'}>
                          {deltaPack} {m.unit || item.unit}
                        </span>
                      </td>

                      <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300 font-semibold">
                        {deltaBase} {m.baseUnit || item.baseUnit || item.unit}
                      </td>

                      <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                        ETB {Number(m.movingAverageCostPerBaseUnit || m.unitCost || item.averageUnitCost || 0).toFixed(2)}
                      </td>

                      <td className="py-3.5 pr-1 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewMovement(m)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                            title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(isAmharic ? 'ይህን የእንቅስቃሴ መዝገብ መሰረዝ ይፈልጋሉ?' : 'Delete this stock movement record?')) return;
                                await inventoryService.deleteStockMovement(m._id);
                                fetchMovements();
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-colors cursor-pointer"
                              title={isAmharic ? 'ሰርዝ' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && (
          <TablePagination
            totalItems={totalMovements}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Detail View Modal */}
      <DetailViewModal
        isOpen={Boolean(viewMovement)}
        onClose={() => setViewMovement(null)}
        icon={Activity}
        title={viewMovement?.movementCode || viewMovement?.referenceCode || 'Stock Movement'}
        subtitle={
          viewMovement
            ? `${viewMovement.stockItemId?.name || 'Stock Item'} • ${new Date(viewMovement.createdAt || viewMovement.movementDate).toLocaleString()}`
            : ''
        }
        badge={
          viewMovement
            ? {
                label: viewMovement.movementType,
                className:
                  Number(viewMovement.quantityIn || 0) > 0 || Number(viewMovement.quantityDelta || 0) > 0
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
              }
            : null
        }
        sections={
          viewMovement
            ? (() => {
                const item = viewMovement.stockItemId || {};
                const mult = viewMovement.multiplier || item.multiplier || 1;
                const unit = viewMovement.unit || item.unit || 'unit';
                const baseUnit = viewMovement.baseUnit || item.baseUnit || unit;
                return [
                  {
                    title: isAmharic ? 'የእንቅስቃሴ ማጣቀሻ' : 'Movement Reference',
                    fields: [
                      { label: isAmharic ? 'የእንቅስቃሴ ኮድ' : 'Movement Code', value: viewMovement.movementCode || '—', mono: true },
                      { label: isAmharic ? 'የማጣቀሻ ኮድ' : 'Reference Code', value: viewMovement.referenceCode || '—', mono: true },
                      { label: isAmharic ? 'የማጣቀሻ አይነት' : 'Reference Type', value: viewMovement.referenceType || 'Ledger Entry' },
                      { label: isAmharic ? 'ቀንና ሰዓት' : 'Timestamp', value: new Date(viewMovement.createdAt || viewMovement.movementDate).toLocaleString(), mono: true },
                      { label: isAmharic ? 'መጋዘን' : 'Warehouse', value: viewMovement.warehouseId?.name || 'Store' },
                      { label: isAmharic ? 'ቦታ / መደርደሪያ' : 'Location / Bin', value: viewMovement.locationId?.name || 'General Zone' }
                    ]
                  },
                  {
                    title: isAmharic ? 'የዕቃና መጠን ዝርዝር' : 'Item & Quantity Details',
                    fields: [
                      { label: isAmharic ? 'የዕቃ ኮድ' : 'Item Code', value: item.code || '—', mono: true },
                      { label: isAmharic ? 'የዕቃ ስም' : 'Item Name', value: item.name || 'Stock Item', bold: true },
                      { label: isAmharic ? 'ገቢ (Pack)' : 'Quantity In', value: `${viewMovement.quantityIn ?? 0} ${unit}`, mono: true },
                      { label: isAmharic ? 'ወጪ (Pack)' : 'Quantity Out', value: `${viewMovement.quantityOut ?? 0} ${unit}`, mono: true },
                      { label: isAmharic ? 'ጠቅላላ መሠረታዊ ገቢ' : 'Base Total In', value: `${viewMovement.totalQuantityIn ?? 0} ${baseUnit}`, mono: true },
                      { label: isAmharic ? 'ጠቅላላ መሠረታዊ ወጪ' : 'Base Total Out', value: `${viewMovement.totalQuantityOut ?? 0} ${baseUnit}`, mono: true },
                      { label: isAmharic ? 'የመለኪያ ብዜት' : 'Unit Multiplier', value: `1 ${unit} = ${mult} ${baseUnit}`, mono: true, span: 2 }
                    ]
                  },
                  {
                    title: isAmharic ? 'ዋጋና ማስታወሻ' : 'Costing & Notes',
                    fields: [
                      {
                        label: isAmharic ? 'አማካይ ዋጋ (MAC)' : 'MAC Snapshot',
                        value: `ETB ${Number(viewMovement.movingAverageCostPerBaseUnit || viewMovement.unitCost || item.averageUnitCost || 0).toFixed(2)}`,
                        mono: true,
                        hidden: !canViewFinancials
                      },
                      {
                        label: isAmharic ? 'የአንዱ ዋጋ' : 'Unit Cost',
                        value: `ETB ${Number(viewMovement.unitCost || 0).toFixed(2)}`,
                        mono: true,
                        hidden: !canViewFinancials
                      },
                      { label: isAmharic ? 'የፈጸመው አካል' : 'Performed By', value: viewMovement.performedBy?.email || viewMovement.createdBy?.email || 'System' },
                      { label: isAmharic ? 'ማስታወሻ' : 'Notes / Remarks', value: viewMovement.notes || viewMovement.remarks || '—', span: 2 }
                    ]
                  }
                ];
              })()
            : []
        }
      />
    </div>
  );
}
