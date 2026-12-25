import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShoppingBag,
  Plus,
  RefreshCw,
  Printer,
  CheckCircle2,
  AlertCircle,
  X,
  Warehouse,
  Building2,
  FileText,
  Truck,
  Paperclip,
  Eye
} from 'lucide-react';
import procurementService from '../../services/procurementService';
import supplierCreditService from '../../services/supplierCreditService';
import inventoryService from '../../services/inventoryService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

export default function PurchaseOrderList() {
  const { user } = useAuth();
  const canApprove = hasAnyRole(user, MANAGEMENT_ROLES);
  const canIssuePO = hasAnyRole(user, [ROLES.PURCHASING, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [orders, setOrders] = useState([]);
  const [viewPO, setViewPO] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [approvedComparisons, setApprovedComparisons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPO, setSelectedPO] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'PurchaseOrder',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (po) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'PurchaseOrder',
      entityId: po._id,
      entityTitle: `PO ${po.purchaseOrderCode} (${po.supplierId?.name || 'Vendor'})`
    });
  };

  const [formData, setFormData] = useState({
    purchaseRequestId: '',
    supplierId: '',
    warehouseId: '',
    comparisonId: '',
    expectedDeliveryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    paymentTerms: 'Credit - 30 days after GRV',
    notes: '',
    items: [
      {
        stockItemId: '',
        itemName: '',
        quantity: 1,
        multiplier: 1,
        unitPrice: 100,
        taxRate: 15
      }
    ]
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [poRes, supRes, whRes, itemsRes, vpcRes] = await Promise.allSettled([
        procurementService.getPurchaseOrders(),
        supplierCreditService.getSuppliers(),
        inventoryService.getWarehouses(),
        inventoryService.getStockItems({ limit: 1000 }),
        procurementService.getVendorPriceComparisons()
      ]);

      if (poRes.status === 'fulfilled') setOrders(poRes.value.data || []);
      if (supRes.status === 'fulfilled') setSuppliers(supRes.value.data || []);
      if (whRes.status === 'fulfilled') {
        const whList = whRes.value.data || [];
        setWarehouses(whList);
        if (whList.length > 0 && !formData.warehouseId) {
          setFormData((prev) => ({ ...prev, warehouseId: whList[0]._id }));
        }
      }
      if (itemsRes.status === 'fulfilled') setStockItems(itemsRes.value.data || []);
      if (vpcRes.status === 'fulfilled') {
        const approved = (vpcRes.value.data || []).filter((v) => v.approvalStatus === 'approved');
        setApprovedComparisons(approved);
      }
    } catch (err) {
      console.error('Error fetching POs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems: paginatedOrders,
    totalItems: totalOrders
  } = useSearchPagination(orders, {
    searchExtractor: (po) =>
      [
        po.purchaseOrderCode,
        po.supplierId?.name,
        po.warehouseId?.name,
        po.status,
        po.paymentTerms,
        ...(po.items || []).map((it) => it.itemName || it.stockItemId?.name || '')
      ].join(' ')
  });

  const handleSelectApprovedComparison = (compId) => {
    if (!compId) {
      setFormData((prev) => ({
        ...prev,
        comparisonId: '',
        purchaseRequestId: ''
      }));
      return;
    }

    const comp = approvedComparisons.find((c) => c._id === compId);
    if (!comp) return;

    const winningSupplierId = comp.selectedSupplierId?._id || comp.selectedSupplierId || '';
    const winningQuote = (comp.quotes || []).find(
      (q) => String(q.supplierId?._id || q.supplierId) === String(winningSupplierId)
    );
    const pr = comp.purchaseRequestId || {};
    const prItems = Array.isArray(pr.items) ? pr.items : [];

    setFormData((prev) => ({
      ...prev,
      comparisonId: comp._id,
      purchaseRequestId: pr._id || '',
      supplierId: winningSupplierId || prev.supplierId,
      paymentTerms: winningQuote?.paymentTerms || prev.paymentTerms,
      items:
        prItems.length > 0
          ? prItems.map((it) => {
              const stockId = it.stockItemId?._id || it.stockItemId || '';
              const stockObj = stockItems.find((s) => String(s._id) === String(stockId));
              return {
                purchaseRequestItemId: it._id,
                stockItemId: stockId,
                isNewItem: Boolean(it.isNewItem || !stockId),
                itemName: it.itemName || stockObj?.name || 'Item',
                unit: it.unit || stockObj?.unit || 'pcs',
                baseUnit: it.baseUnit || stockObj?.baseUnit || it.unit || 'pcs',
                quantity: Number(it.quantity) || 1,
                multiplier: Number(it.multiplier || stockObj?.multiplier || 1) || 1,
                unitPrice: Number(it.estimatedUnitCost || stockObj?.unitCost || 0),
                taxRate: 15
              };
            })
          : prev.items
    }));
  };

  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { stockItemId: '', itemName: '', quantity: 1, multiplier: 1, unitPrice: 100, taxRate: 15 }
      ]
    }));
  };

  const handleRemoveItemRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }));
  };

  const handleItemChange = (idx, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[idx] = { ...updated[idx], [field]: value };
      if (field === 'stockItemId') {
        const found = stockItems.find((s) => s._id === value);
        if (found) {
          updated[idx].itemName = found.name;
          updated[idx].unit = found.unit || 'pcs';
          updated[idx].baseUnit = found.baseUnit || found.unit || 'pcs';
          updated[idx].multiplier = found.multiplier || 1;
          updated[idx].unitPrice = found.unitCost || 0;
        }
      }
      return { ...prev, items: updated };
    });
  };

  // Calculations
  const calculatedSubtotal = formData.items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
    0
  );
  const calculatedTax = formData.items.reduce((sum, it) => {
    const itemSub = (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
    return sum + itemSub * ((Number(it.taxRate) || 0) / 100);
  }, 0);
  const calculatedTotal = calculatedSubtotal + calculatedTax;

  const handleApprovePO = async (id) => {
    try {
      setSaving(true);
      await procurementService.approvePurchaseOrder(id);
      setSuccessMsg('Purchase Order approved!');
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to approve PO');
    } finally {
      setSaving(false);
    }
  };

  const handleRejectPO = async (id) => {
    try {
      setSaving(true);
      await procurementService.rejectPurchaseOrder(id, { rejectionReason: 'Rejected by management' });
      setSuccessMsg('Purchase Order rejected.');
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to reject PO');
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (!formData.supplierId) {
        setErrorMsg('Please select a supplier');
        setSaving(false);
        return;
      }

      await procurementService.createPurchaseOrder({
        ...formData,
        subtotal: calculatedSubtotal,
        taxAmount: calculatedTax,
        totalAmount: calculatedTotal
      });

      setSuccessMsg('Purchase Order generated successfully!');
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create PO');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የግዥ ትዕዛዞች (Purchase Orders - PO)' : 'Purchase Orders (PO)'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Binding legal commercial orders sent to vendors with line items, tax breakdowns, and payment terms.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canIssuePO && (
            <button
              type="button"
              onClick={() => {
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Issue Purchase Order</span>
            </button>
          )}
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

      {/* Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በPO ኮድ፣ አቅራቢ ወይም መጋዘን ፈልግ...' : 'Search by PO code, supplier, warehouse, or status...'}
        />
      </div>

      {/* PO Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የግዥ ትዕዛዞች በመጫን ላይ...' : 'Loading purchase orders...'}
          </div>
        ) : totalOrders === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም የግዥ ትዕዛዝ አልተገኘም። አዲስ ለመፍጠር "አዲስ የግዥ ትዕዛዝ" የሚለውን ይጫኑ።'
              : 'No purchase orders found. Click "Issue Purchase Order" to generate one.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የPO ኮድ' : 'PO Code'}</th>
                  <th className="pb-3">{isAmharic ? 'አቅራቢ' : 'Supplier'}</th>
                  <th className="pb-3">{isAmharic ? 'መድረሻ መጋዘን' : 'Destination Warehouse'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ንዑስ ድምር' : 'Subtotal'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ታክስ (VAT/TOT)' : 'Tax (VAT/TOT)'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ጠቅላላ ዋጋ (ብር)' : 'Total Order (ETB)'}</th>
                  <th className="pb-3">{isAmharic ? 'የአቅርቦት ሁኔታ' : 'Fulfillment Status'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ሰነድ' : 'Voucher'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedOrders.map((po) => (
                  <tr key={po._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                      {po.purchaseOrderCode}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        {new Date(po.createdAt).toLocaleDateString()}
                      </span>
                    </td>

                    <td className="py-3.5 font-medium text-slate-900 dark:text-slate-100">
                      {po.supplierId?.name || 'Vendor'}
                    </td>

                    <td className="py-3.5 text-slate-600 dark:text-slate-400">{po.warehouseId?.name || 'Store'}</td>

                    <td className="py-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      ETB {Number(po.subtotal || 0).toLocaleString()}
                    </td>

                    <td className="py-3.5 text-right font-mono text-slate-500">
                      ETB {Number(po.taxAmount || 0).toLocaleString()}
                    </td>

                    <td className="py-3.5 text-right font-mono font-bold text-[#00ced1]">
                      ETB {Number(po.totalAmount || 0).toLocaleString()}
                    </td>

                    <td className="py-3.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                          ['completed', 'fully_received', 'approved'].includes(po.status)
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : ['pending_approval', 'partially_received'].includes(po.status)
                            ? 'bg-amber-500/15 text-amber-500'
                            : ['cancelled', 'rejected'].includes(po.status)
                            ? 'bg-rose-500/15 text-rose-400'
                            : po.status === 'draft'
                            ? 'bg-slate-500/15 text-slate-400'
                            : 'bg-sky-500/15 text-sky-400'
                        }`}
                      >
                        {po.status?.replace(/_/g, ' ') || 'sent'}
                      </span>
                    </td>

                    <td className="py-3.5 pr-1 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {po.approvalStatus === 'pending' && canApprove && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprovePO(po._id)}
                              disabled={saving}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] cursor-pointer"
                            >
                              {isAmharic ? 'አጽድቅ' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectPO(po._id)}
                              disabled={saving}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 font-bold text-[11px] cursor-pointer"
                            >
                              {isAmharic ? 'ውድቅ አድርግ' : 'Reject'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewPO(po)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 transition-colors cursor-pointer"
                          title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEvidence(po)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 transition-colors cursor-pointer"
                          title="Evidence & Notes"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPO(po)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 transition-colors cursor-pointer"
                          title="Print Purchase Order"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && (
          <TablePagination
            totalItems={totalOrders}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Modal: Create PO */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#00ced1]" />
                <span>Issue Purchase Order (PO)</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePO} className="p-6 overflow-y-auto space-y-4 text-xs">
              {approvedComparisons.length > 0 && (
                <div className="p-3 rounded-xl bg-[#00ced1]/5 border border-[#00ced1]/20">
                  <label className="block font-bold text-[#00ced1] mb-1">
                    {isAmharic
                      ? 'ከፀደቀ የዋጋ ማወዳደሪያ / PR ሙላ (አማራጭ)'
                      : 'Prefill From Approved Vendor Comparison / PR (Optional)'}
                  </label>
                  <SearchableSelect
                    value={formData.comparisonId}
                    onChange={(val) => handleSelectApprovedComparison(val)}
                    placeholder={isAmharic ? 'በእጅ PO ፍጠር (ያለ ማወዳደሪያ)' : 'Select Approved Comparison / PR...'}
                    searchPlaceholder={isAmharic ? 'በኮድ፣ PR ወይም አቅራቢ ፈልግ...' : 'Search by VPC code, PR code, or supplier...'}
                    options={[
                      { value: '', label: isAmharic ? 'በእጅ PO ፍጠር (ያለ ማወዳደሪያ)' : 'Manual PO (No linked comparison)' },
                      ...approvedComparisons.map((c) => {
                        const pr = c.purchaseRequestId || {};
                        const supName = c.selectedSupplierId?.name || 'Winner TBD';
                        return {
                          value: c._id,
                          label: `${c.comparisonCode} — ${pr.requestCode || 'PR'} (${supName})`,
                          sublabel: `${pr.purpose || ''} • ${(pr.items || []).length} item(s)`,
                          searchText: `${c.comparisonCode} ${pr.requestCode || ''} ${pr.purpose || ''} ${supName}`
                        };
                      })
                    ]}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Supplier *</label>
                  <SearchableSelect
                    required
                    value={formData.supplierId}
                    onChange={(val) => setFormData({ ...formData, supplierId: val })}
                    placeholder="Select Supplier..."
                    searchPlaceholder="Search supplier by name or code..."
                    options={suppliers.map((s) => ({
                      value: s._id,
                      label: `${s.name} (${s.code})`,
                      sublabel: s.businessType || s.location || '',
                      searchText: `${s.name} ${s.code} ${s.businessType || ''} ${s.location || ''}`
                    }))}
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Destination Warehouse *</label>
                  <SearchableSelect
                    required
                    value={formData.warehouseId}
                    onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                    placeholder="Select Warehouse..."
                    searchPlaceholder="Search warehouse..."
                    options={warehouses.map((w) => ({
                      value: w._id,
                      label: `${w.name} (${w.code})`,
                      searchText: `${w.name} ${w.code}`
                    }))}
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Expected Delivery Date</label>
                  <input
                    type="date"
                    value={formData.expectedDeliveryDate}
                    onChange={(e) => setFormData({ ...formData, expectedDeliveryDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={formData.paymentTerms}
                    onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              {/* Items Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Purchase Order Line Items</span>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-xs text-[#00ced1] hover:underline font-bold"
                  >
                    + Add Item
                  </button>
                </div>

                {formData.items.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {row.isNewItem && !row.stockItemId ? (
                        <input
                          type="text"
                          required
                          value={row.itemName}
                          onChange={(e) => handleItemChange(idx, 'itemName', e.target.value)}
                          placeholder="New Item Name (from PR)"
                          className="flex-1 p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                        />
                      ) : (
                        <div className="flex-1">
                          <SearchableSelect
                            required
                            value={row.stockItemId}
                            onChange={(val) => handleItemChange(idx, 'stockItemId', val)}
                            placeholder="Select Catalog Item..."
                            searchPlaceholder="Search item by name or code..."
                            options={stockItems.map((it) => ({
                              value: it._id,
                              label: `${it.name} (${it.code})`,
                              sublabel: it.unit,
                              searchText: `${it.name} ${it.code} ${it.category || ''}`
                            }))}
                          />
                        </div>
                      )}

                      {formData.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="ml-3 text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Order Qty (Pack)</label>
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          required
                          value={row.quantity}
                          onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Base Multiplier</label>
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={row.multiplier ?? 1}
                          onChange={(e) => handleItemChange(idx, 'multiplier', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                          title="Ratio of Base Units per Package"
                        />
                        <span className="text-[10px] text-slate-400 block mt-0.5 font-mono">
                          Total: {(Number(row.quantity || 0) * Number(row.multiplier || 1)).toFixed(2)} base
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Unit Price (ETB)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={row.unitPrice}
                          onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 font-mono text-right"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Tax Rate (%)</label>
                        <select
                          value={row.taxRate}
                          onChange={(e) => handleItemChange(idx, 'taxRate', Number(e.target.value))}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                        >
                          <option value={15}>15% (VAT)</option>
                          <option value={2}>2% (TOT Services)</option>
                          <option value={10}>10% (TOT Goods)</option>
                          <option value={0}>0% (Tax Exempt)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Totals Summary */}
              <div className="p-4 rounded-2xl bg-[#00ced1]/5 border border-[#00ced1]/20 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal:</span>
                  <span className="font-mono">ETB {calculatedSubtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Tax Amount:</span>
                  <span className="font-mono">ETB {calculatedTax.toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-slate-900 dark:text-white pt-2 border-t border-[#00ced1]/20">
                  <span>Total Order Amount:</span>
                  <span className="font-mono text-[#00ced1]">ETB {calculatedTotal.toLocaleString()}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Issuing PO...' : 'Issue Purchase Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PO Printable Voucher */}
      {selectedPO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-white text-slate-900 rounded-3xl p-6 shadow-2xl space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-black text-[#009b9e]">VECTOR ADVERT PLC</h3>
                <span className="text-[11px] font-bold text-slate-500 uppercase">OFFICIAL PURCHASE ORDER (PO)</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPO(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-[11px]">
              <div>
                <span className="text-slate-400 block">PO Number:</span>
                <span className="font-mono font-bold text-slate-900">{selectedPO.purchaseOrderCode}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 block">Date Issued:</span>
                <span className="font-mono font-bold text-slate-900">
                  {new Date(selectedPO.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Vendor:</span>
                <span className="font-bold text-slate-900">{selectedPO.supplierId?.name}</span>
                <span className="text-[10px] text-slate-500 block">{selectedPO.supplierId?.phone}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 block">Payment Terms:</span>
                <span className="font-bold text-slate-900">{selectedPO.paymentTerms}</span>
              </div>
            </div>

            <table className="w-full text-left text-xs border border-slate-200 mt-2">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-2 border-b">Item</th>
                  <th className="p-2 border-b text-right">Qty</th>
                  <th className="p-2 border-b text-right">Unit Price</th>
                  <th className="p-2 border-b text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedPO.items?.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2 font-medium">{it.stockItemId?.name || it.itemName || 'Item'}</td>
                    <td className="p-2 text-right font-mono font-bold">{it.quantity}</td>
                    <td className="p-2 text-right font-mono">ETB {Number(it.unitPrice || 0).toFixed(2)}</td>
                    <td className="p-2 text-right font-mono font-bold">
                      ETB {Number(it.totalPrice || it.quantity * it.unitPrice).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end pt-2 text-xs font-mono font-bold">
              Total Order Amount: ETB {Number(selectedPO.totalAmount || 0).toLocaleString()}
            </div>

            <div className="pt-4 border-t flex items-center justify-between">
              <div className="text-[10px] text-slate-400">Authorized Procurement Signature: _________________</div>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 transition-colors"
              >
                Print PO
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Universal Evidence & Notes Drawer */}
      <EvidenceDrawer
        isOpen={evidenceDrawer.isOpen}
        onClose={() => setEvidenceDrawer((prev) => ({ ...prev, isOpen: false }))}
        entityType={evidenceDrawer.entityType}
        entityId={evidenceDrawer.entityId}
        entityTitle={evidenceDrawer.entityTitle}
      />

      {/* Detail View Modal */}
      <DetailViewModal
        isOpen={Boolean(viewPO)}
        onClose={() => setViewPO(null)}
        icon={ShoppingBag}
        title={viewPO?.purchaseOrderCode || 'Purchase Order'}
        subtitle={
          viewPO
            ? `${viewPO.supplierId?.name || 'Supplier'} • ${new Date(viewPO.createdAt).toLocaleString()}`
            : ''
        }
        badge={
          viewPO
            ? {
                label: viewPO.status?.replace('_', ' ') || 'sent',
                className:
                  viewPO.status === 'fully_received'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : viewPO.status === 'partially_received'
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'bg-sky-500/15 text-sky-400'
              }
            : null
        }
        footerActions={
          viewPO && (
            <button
              type="button"
              onClick={() => {
                const target = viewPO;
                setViewPO(null);
                setSelectedPO(target);
              }}
              className="px-4 py-2 rounded-xl bg-[#00ced1]/15 text-[#00ced1] hover:bg-[#00ced1]/25 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAmharic ? 'አትም' : 'Print PO'}</span>
            </button>
          )
        }
        sections={
          viewPO
            ? [
                {
                  title: isAmharic ? 'የግዥ ትዕዛዝ መረጃ' : 'Order Information',
                  fields: [
                    { label: isAmharic ? 'የPO ኮድ' : 'PO Code', value: viewPO.purchaseOrderCode, mono: true },
                    { label: isAmharic ? 'አቅራቢ' : 'Supplier', value: viewPO.supplierId?.name || 'Supplier', bold: true },
                    { label: isAmharic ? 'መድረሻ መጋዘን' : 'Destination Warehouse', value: viewPO.warehouseId?.name || 'Main Warehouse' },
                    { label: isAmharic ? 'የክፍያ ሁኔታ' : 'Payment Terms', value: viewPO.paymentTerms || 'Credit - 30 days' },
                    { label: isAmharic ? 'የሚጠበቅበት ቀን' : 'Expected Delivery Date', value: viewPO.expectedDeliveryDate ? new Date(viewPO.expectedDeliveryDate).toLocaleDateString() : '—', mono: true },
                    { label: isAmharic ? 'የፈጸመው' : 'Issued By', value: viewPO.createdBy?.email || viewPO.issuedBy?.email || 'Procurement' }
                  ]
                },
                {
                  title: isAmharic ? 'የታዘዙ ዕቃዎች' : 'Order Line Items',
                  type: 'table',
                  columns: [
                    { key: 'name', label: isAmharic ? 'ዕቃ' : 'Item' },
                    { key: 'qty', label: isAmharic ? 'ብዛት' : 'Qty', align: 'right', mono: true, bold: true },
                    ...(canViewFinancials
                      ? [
                          { key: 'unitPrice', label: isAmharic ? 'የአንዱ ዋጋ' : 'Unit Price', align: 'right', mono: true },
                          { key: 'total', label: isAmharic ? 'ጠቅላላ' : 'Line Total', align: 'right', mono: true, bold: true }
                        ]
                      : [])
                  ],
                  rows: (viewPO.items || []).map((it) => ({
                    name: it.itemName || it.stockItemId?.name || 'Item',
                    qty: `${it.quantity ?? 0} ${it.unit || ''}`,
                    unitPrice: `ETB ${Number(it.unitPrice || 0).toLocaleString()}`,
                    total: `ETB ${Number(it.totalPrice || (it.quantity || 0) * (it.unitPrice || 0)).toLocaleString()}`
                  }))
                },
                {
                  title: isAmharic ? 'የፋይናንስ ማጠቃለያ' : 'Financial Summary & Notes',
                  fields: [
                    { label: isAmharic ? 'ንዑስ ድምር' : 'Subtotal', value: `ETB ${Number(viewPO.subtotal || 0).toLocaleString()}`, mono: true, hidden: !canViewFinancials },
                    { label: isAmharic ? 'ታክስ (VAT)' : 'Tax / VAT', value: `ETB ${Number(viewPO.taxAmount || 0).toLocaleString()}`, mono: true, hidden: !canViewFinancials },
                    { label: isAmharic ? 'ጠቅላላ መጠን' : 'Total Amount', value: `ETB ${Number(viewPO.totalAmount || 0).toLocaleString()}`, mono: true, bold: true, className: 'text-[#00ced1]', hidden: !canViewFinancials },
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes / Terms', value: viewPO.notes || viewPO.remarks || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />
    </div>
  );
}
