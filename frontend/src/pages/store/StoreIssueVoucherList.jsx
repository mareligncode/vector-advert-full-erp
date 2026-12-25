import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Send,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Printer,
  CheckCircle2,
  AlertCircle,
  X,
  Warehouse,
  Layers,
  FileText,
  Paperclip,
  Trash2,
  Eye
} from 'lucide-react';
import storeRequestService from '../../services/storeRequestService';
import inventoryService from '../../services/inventoryService';
import { employeeService } from '../../services/hrService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import SearchableSelect from '../../components/common/SearchableSelect';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MANAGEMENT_ROLES, FINANCIAL_VIEW_ROLES, ROLES } from '../../utils/rbac';

const formatEmployeeName = (emp) => {
  if (!emp) return '';
  if (emp.fullName) return emp.fullName;
  const full = [emp.name?.first, emp.name?.middle, emp.name?.last].filter(Boolean).join(' ');
  return full || [emp.firstName, emp.lastName].filter(Boolean).join(' ') || emp.email || emp.employeeNumber || '';
};

export default function StoreIssueVoucherList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canIssueSIV = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);
  const canDelete = hasAnyRole(user, MANAGEMENT_ROLES);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.STOREKEEPER]);

  const [vouchers, setVouchers] = useState([]);
  const [viewSiv, setViewSiv] = useState(null);
  const [stockItems, setStockItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [approvedRequests, setApprovedRequests] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [selectedVoucher, setSelectedVoucher] = useState(null);

  // Universal Evidence & Audit Notes Drawer state
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'StoreIssueVoucher',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (siv) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType: 'StoreIssueVoucher',
      entityId: siv._id,
      entityTitle: `SIV ${siv.voucherCode || siv.sivCode} (${siv.issuedToName || 'Technician'})`
    });
  };

  const [formData, setFormData] = useState({
    warehouseId: '',
    staffRequestId: '',
    issueType: 'workshop_job',
    department: 'Advertising Workshop',
    receivedByEmployeeId: '',
    issuedToName: '',
    purpose: '',
    notes: '',
    items: [{ stockItemId: '', quantity: 1, remarks: '' }]
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sivRes, itemsRes, whRes, reqsRes, empRes] = await Promise.allSettled([
        storeRequestService.getStoreIssueVouchers(),
        inventoryService.getStockItems({ limit: 1000 }),
        inventoryService.getWarehouses(),
        storeRequestService.getStaffRequests({ limit: 200 }),
        employeeService.getEmployees({ limit: 100 })
      ]);

      if (sivRes.status === 'fulfilled') setVouchers(sivRes.value.data || []);
      if (itemsRes.status === 'fulfilled') setStockItems(itemsRes.value.data || []);
      if (whRes.status === 'fulfilled') {
        const whList = whRes.value.data || [];
        setWarehouses(whList);
        if (whList.length > 0 && !formData.warehouseId) {
          setFormData((prev) => ({ ...prev, warehouseId: whList[0]._id }));
        }
      }
      if (reqsRes.status === 'fulfilled') {
        const eligible = (reqsRes.value.data || []).filter(
          (r) =>
            (r.approvalStatus === 'approved' || r.approvalStatus === 'partially_approved') &&
            r.issuedStatus !== 'fully_issued'
        );
        setApprovedRequests(eligible);
      }
      if (empRes.status === 'fulfilled') setEmployees(empRes.value.data?.employees || empRes.value.data || []);
    } catch (err) {
      console.error('Error loading SIV data:', err);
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
    paginatedItems: paginatedVouchers,
    totalItems: totalVouchers
  } = useSearchPagination(vouchers, {
    searchExtractor: (siv) =>
      [
        siv.voucherCode,
        siv.sivCode,
        siv.issuedToName,
        formatEmployeeName(siv.receivedByEmployeeId),
        siv.receivedBy?.email,
        siv.department,
        siv.purpose,
        siv.warehouseId?.name,
        ...(siv.items || []).map((it) => it.stockItemId?.name || it.itemName || '')
      ].join(' ')
  });

  const handleSelectApprovedRequest = (reqId) => {
    if (!reqId) {
      setFormData((prev) => ({ ...prev, staffRequestId: '' }));
      return;
    }

    const selected = approvedRequests.find((r) => r._id === reqId);
    if (!selected) return;

    const reqUserId = selected.requestedBy?._id || selected.requestedBy;
    const matchedEmp = reqUserId
      ? employees.find((emp) => String(emp.user?._id || emp.user || '') === String(reqUserId))
      : null;

    setFormData((prev) => ({
      ...prev,
      staffRequestId: reqId,
      warehouseId: selected.warehouseId?._id || selected.warehouseId || prev.warehouseId,
      receivedByEmployeeId: matchedEmp ? matchedEmp._id : prev.receivedByEmployeeId,
      issuedToName: matchedEmp ? formatEmployeeName(matchedEmp) : prev.issuedToName,
      department: matchedEmp?.department || prev.department,
      purpose: selected.purpose || prev.purpose,
      items: selected.items?.map((it) => {
        const targetQty = Number(it.approvedQuantity || it.requestedQuantity || 1);
        const alreadyIssued = Number(it.issuedQuantity || 0);
        const remaining = targetQty - alreadyIssued;
        return {
          staffRequestItemId: it._id,
          stockItemId: it.stockItemId?._id || it.stockItemId,
          quantity: remaining > 0 ? Number(remaining.toFixed(4)) : targetQty,
          approvedQuantity: it.approvedQuantity || it.requestedQuantity || 0,
          approvedTotalQuantity: it.approvedTotalQuantity || it.requestedTotalQuantity || 0,
          remarks: it.purpose || ''
        };
      }) || [{ stockItemId: '', quantity: 1, remarks: '' }]
    }));
  };

  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, { stockItemId: '', quantity: 1, remarks: '' }]
    }));
  };

  const handleRemoveItemRow = (idx) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }));
  };

  const handleItemRowChange = (idx, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, items: updated };
    });
  };

  const handleCreateSIV = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');

      if (!formData.warehouseId) {
        setErrorMsg('Please select an issuing warehouse');
        setSaving(false);
        return;
      }

      if (!formData.receivedByEmployeeId) {
        setErrorMsg(isAmharic ? 'እባክዎ ተቀባይ ሰራተኛ ይምረጡ' : 'Please select the recipient employee');
        setSaving(false);
        return;
      }

      const validItems = formData.items.filter((it) => it.stockItemId);
      if (!validItems.length) {
        setErrorMsg('Please select at least one item to issue');
        setSaving(false);
        return;
      }

      await storeRequestService.createStoreIssueVoucher({
        ...formData,
        staffRequestId: formData.staffRequestId || undefined,
        receivedByEmployeeId: formData.receivedByEmployeeId || undefined,
        items: validItems.map((it) => ({
          ...it,
          staffRequestItemId: it.staffRequestItemId || undefined,
          issuedQuantity: Number(it.quantity) || 0,
          quantity: Number(it.quantity) || 0,
          notes: it.remarks || it.notes || ''
        }))
      });
      setSuccessMsg('Store Issue Voucher generated and warehouse balances updated!');
      setModalOpen(false);
      setFormData((prev) => ({
        ...prev,
        staffRequestId: '',
        receivedByEmployeeId: '',
        issuedToName: '',
        purpose: '',
        notes: '',
        items: [{ stockItemId: '', quantity: 1, remarks: '' }]
      }));
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to issue SIV');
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
            <Send className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የዕቃ ወጪ ቫውቸር (Store Issue Voucher - SIV)' : 'Store Issue Vouchers (SIV)'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Official material release vouchers for workshop production, design jobs, and internal staff usage.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canIssueSIV && (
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
              <span>{isAmharic ? 'አዲስ SIV አውጣ' : 'Issue Material (New SIV)'}</span>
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
          placeholder={isAmharic ? 'በSIV ኮድ፣ ተቀባይ፣ መጋዘን ወይም እቃ ፈልግ...' : 'Search by SIV code, recipient, warehouse, or item...'}
        />
      </div>

      {/* Vouchers Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'የዕቃ ወጪ ሰነዶች በመጫን ላይ...' : 'Loading SIV vouchers...'}
          </div>
        ) : totalVouchers === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም የዕቃ ወጪ ሰነድ (SIV) አልተገኘም። አዲስ ለማውጣት "አዲስ SIV አውጣ" የሚለውን ይጫኑ።'
              : 'No Store Issue Vouchers found. Click "Issue Material (New SIV)" to create one.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የSIV ኮድ' : 'SIV Code'}</th>
                  <th className="pb-3">{isAmharic ? 'ተቀባይና ዓላማ' : 'Issued To & Purpose'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘን' : 'Warehouse'}</th>
                  <th className="pb-3">{isAmharic ? 'ወጪ የተደረጉ ዕቃዎች' : 'Items Issued'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ጠቅላላ ዋጋ' : 'Total Valuation'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedVouchers.map((siv) => (
                  <tr key={siv._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                      {siv.voucherCode || siv.sivCode}
                      <span className="block text-[10px] text-slate-400 font-normal">
                        {new Date(siv.issueDate || siv.createdAt).toLocaleDateString()}
                      </span>
                    </td>

                    <td className="py-3.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {siv.issuedToName || formatEmployeeName(siv.receivedByEmployeeId) || siv.receivedBy?.email || siv.department || 'Workshop'}
                      </div>
                      <div className="text-[11px] text-slate-500">{siv.purpose || siv.staffRequestId?.purpose || 'Material consumption'}</div>
                    </td>

                    <td className="py-3.5 text-slate-600 dark:text-slate-300 font-medium">
                      {siv.warehouseId?.name || 'Main Warehouse'}
                    </td>

                    <td className="py-3.5 text-slate-600 dark:text-slate-300">
                      {siv.items?.map((it, idx) => (
                        <div key={idx} className="text-[11px] flex items-center gap-1">
                          <span className="font-semibold">{it.stockItemId?.name || it.itemName || 'Item'}:</span>
                          <span className="font-mono text-[#00ced1] font-bold">
                            {it.issuedQuantity ?? it.quantity} {it.unit || it.stockItemId?.unit || 'unit'}
                          </span>
                        </div>
                      ))}
                    </td>

                    <td className="py-3.5 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      ETB {Math.round(siv.totalCost || siv.items?.reduce((sum, it) => sum + (Number(it.totalCost) || 0), 0) || 0).toLocaleString()}
                    </td>

                    <td className="py-3.5 pr-1 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewSiv(siv)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEvidence(siv)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title="Evidence & Notes"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedVoucher(siv)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title="View & Print Voucher"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(isAmharic ? `SIV "${siv.sivCode}" መሰረዝ ይፈልጋሉ?` : `Delete SIV "${siv.sivCode}"?`)) return;
                              await storeRequestService.deleteStoreIssueVoucher(siv._id);
                              fetchData();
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
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && (
          <TablePagination
            totalItems={totalVouchers}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Modal: Create SIV */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="w-5 h-5 text-[#00ced1]" />
                <span>{isAmharic ? 'አዲስ የዕቃ ወጪ ሰነድ (SIV) ፍጠር' : 'Create Store Issue Voucher (SIV)'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSIV} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Optional pull from approved staff requisition */}
              {approvedRequests.length > 0 && (
                <div className="p-3 rounded-xl bg-[#00ced1]/5 border border-[#00ced1]/20">
                  <label className="block font-bold text-[#00ced1] mb-1">
                    {isAmharic ? 'ከፀደቀ የሰራተኛ መጠየቂያ ሙላ (አማራጭ)' : 'Prefill From Approved Staff Requisition (Optional)'}
                  </label>
                  <SearchableSelect
                    value={formData.staffRequestId}
                    onChange={(val) => handleSelectApprovedRequest(val)}
                    placeholder={isAmharic ? 'ቀጥታ ወጪ (ያለ መጠየቂያ)' : 'Direct Issue (No linked requisition)'}
                    searchPlaceholder={isAmharic ? 'መጠየቂያ ፈልግ...' : 'Search approved requisition...'}
                    options={[
                      { value: '', label: isAmharic ? 'ቀጥታ ወጪ (ያለ መጠየቂያ)' : 'Direct Issue (No linked requisition)' },
                      ...approvedRequests.map((r) => ({
                        value: r._id,
                        label: `${r.requestCode} - ${r.purpose}`,
                        sublabel: `${r.items?.length || 0} ${isAmharic ? 'ዕቃዎች' : 'items'}`,
                        searchText: `${r.requestCode} ${r.purpose || ''}`
                      }))
                    ]}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'ወጪ የሚያደርግ መጋዘን *' : 'Issuing Warehouse *'}
                  </label>
                  <SearchableSelect
                    required
                    value={formData.warehouseId}
                    onChange={(val) => setFormData({ ...formData, warehouseId: val })}
                    placeholder={isAmharic ? 'መጋዘን ይምረጡ...' : 'Select Warehouse...'}
                    searchPlaceholder={isAmharic ? 'መጋዘን ፈልግ...' : 'Search warehouse...'}
                    options={warehouses.map((w) => ({
                      value: w._id,
                      label: `${w.name} (${w.code})`,
                      searchText: `${w.name} ${w.code}`
                    }))}
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isAmharic ? 'የተቀባይ ሰራተኛ *' : 'Issued To / Recipient (Employee) *'}
                  </label>
                  <SearchableSelect
                    required
                    value={formData.receivedByEmployeeId}
                    onChange={(val) => {
                      const emp = employees.find((item) => item._id === val);
                      setFormData({
                        ...formData,
                        receivedByEmployeeId: val,
                        issuedToName: formatEmployeeName(emp),
                        department: emp?.department || formData.department
                      });
                    }}
                    placeholder={isAmharic ? 'ሰራተኛ ይምረጡ...' : 'Select Employee...'}
                    searchPlaceholder={isAmharic ? 'በስም፣ ቁጥር ወይም ስራ መደብ ፈልግ...' : 'Search employee by name, ID, or title...'}
                    options={employees.map((emp) => ({
                      value: emp._id,
                      label: `${formatEmployeeName(emp)}${emp.employeeNumber ? ` (${emp.employeeNumber})` : ''}`,
                      sublabel: emp.jobTitle || emp.department || '',
                      searchText: `${formatEmployeeName(emp)} ${emp.employeeNumber || ''} ${emp.jobTitle || ''} ${emp.department || ''}`
                    }))}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAmharic ? 'ዓላማ / የፕሮጀክት ማብራሪያ' : 'Purpose / Project Remarks'}
                </label>
                <input
                  type="text"
                  placeholder={isAmharic ? 'ምሳሌ፡ ለቴሌኮም ምልክት መገጣጠሚያ...' : 'e.g. Cutting and assembling for Telecommunications pylon letters'}
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Items Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {isAmharic ? 'ወጪ የሚደረጉ ዕቃዎች' : 'Items to Issue'}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-xs text-[#00ced1] hover:underline font-bold"
                  >
                    {isAmharic ? '+ ሌላ ዕቃ ጨምር' : '+ Add Another Item'}
                  </button>
                </div>

                {formData.items.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <SearchableSelect
                          value={row.stockItemId}
                          onChange={(val) => handleItemRowChange(idx, 'stockItemId', val)}
                          placeholder={isAmharic ? 'ወጪ የሚሆን ዕቃ ይምረጡ...' : 'Select Stock Item to Issue...'}
                          searchPlaceholder={isAmharic ? 'ዕቃ በስም ወይም ኮድ ፈልግ...' : 'Search item by name or code...'}
                          options={stockItems.map((it) => ({
                            value: it._id,
                            label: `${it.name} (${it.code})`,
                            sublabel: `${it.unit} • ${Number(it.totalQuantityOnHand ?? it.initialQuantity ?? 0).toLocaleString()} in stock`,
                            searchText: `${it.name} ${it.code} ${it.category || ''}`
                          }))}
                        />
                      </div>

                      <div className="w-28">
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          placeholder={isAmharic ? 'ብዛት' : 'Pack Qty'}
                          value={row.quantity}
                          onChange={(e) => handleItemRowChange(idx, 'quantity', e.target.value)}
                          className="w-full p-2 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-right"
                        />
                      </div>

                      {formData.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="p-1.5 text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {row.stockItemId && (
                      <div className="flex items-center justify-between text-[11px] px-2 py-1 bg-slate-100 dark:bg-[#0e1626] rounded-lg text-slate-500 font-mono">
                        <span>{isAmharic ? 'ድርብ ልወጣ:' : 'Dual Conversion:'}</span>
                        <span className="text-[#00ced1] font-bold">
                          {row.quantity || 1} {stockItems.find((s) => s._id === row.stockItemId)?.unit || 'unit'} ={' '}
                          {(
                            Number(row.quantity || 1) *
                            Number(stockItems.find((s) => s._id === row.stockItemId)?.multiplier || 1)
                          ).toFixed(2)}{' '}
                          {stockItems.find((s) => s._id === row.stockItemId)?.baseUnit || 'base'}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? isAmharic
                      ? 'በማውጣት ላይ...'
                      : 'Issuing SIV...'
                    : isAmharic
                    ? 'አረጋግጥና ዕቃውን ወጪ አድርግ'
                    : 'Confirm & Issue Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Voucher Viewer Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm print:bg-white print:p-0">
          <div className="w-full max-w-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-3xl p-6 shadow-2xl space-y-4 text-xs font-sans print:bg-white print:text-slate-900 print:border-slate-300 print:shadow-none">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 print:border-slate-300">
              <div>
                <h3 className="text-base font-black text-[#009b9e] dark:text-[#00ced1] print:text-[#009b9e]">
                  VECTOR ADVERT PLC
                </h3>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase print:text-slate-600">
                  STORE ISSUE VOUCHER (የዕቃ ወጪ ሰነድ)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVoucher(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 print:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-[11px]">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">
                  {isAmharic ? 'የሰነድ ኮድ:' : 'Voucher Code:'}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white print:text-slate-900">
                  {selectedVoucher.voucherCode || selectedVoucher.sivCode}
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">
                  {isAmharic ? 'ወጪ የተደረገበት ቀን:' : 'Issue Date:'}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white print:text-slate-900">
                  {new Date(selectedVoucher.issueDate || selectedVoucher.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">
                  {isAmharic ? 'ተቀባይ:' : 'Issued To:'}
                </span>
                <span className="font-bold text-slate-900 dark:text-white print:text-slate-900">
                  {selectedVoucher.issuedToName || formatEmployeeName(selectedVoucher.receivedByEmployeeId) || selectedVoucher.receivedBy?.email || selectedVoucher.department}
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 dark:text-slate-400 block print:text-slate-500">
                  {isAmharic ? 'መጋዘን:' : 'Warehouse:'}
                </span>
                <span className="font-bold text-slate-900 dark:text-white print:text-slate-900">
                  {selectedVoucher.warehouseId?.name}
                </span>
              </div>
            </div>

            {/* Items */}
            <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden mt-2 print:border-slate-300">
              <thead className="bg-slate-100 dark:bg-[#121c2e] text-slate-700 dark:text-slate-300 print:bg-slate-100 print:text-slate-700">
                <tr>
                  <th className="p-2.5 border-b border-slate-200 dark:border-slate-800 print:border-slate-300">
                    {isAmharic ? 'ዕቃ' : 'Item'}
                  </th>
                  <th className="p-2.5 border-b border-slate-200 dark:border-slate-800 text-right print:border-slate-300">
                    {isAmharic ? 'ብዛት' : 'Quantity'}
                  </th>
                  <th className="p-2.5 border-b border-slate-200 dark:border-slate-800 text-right print:border-slate-300">
                    {isAmharic ? 'የአንዱ ዋጋ' : 'Unit Cost'}
                  </th>
                  <th className="p-2.5 border-b border-slate-200 dark:border-slate-800 text-right print:border-slate-300">
                    {isAmharic ? 'ጠቅላላ' : 'Total'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-slate-800 dark:text-slate-200 print:divide-slate-200 print:text-slate-900">
                {selectedVoucher.items?.map((it, idx) => {
                  const qty = it.issuedQuantity ?? it.quantity ?? 0;
                  return (
                    <tr key={idx}>
                      <td className="p-2.5 font-medium">{it.stockItemId?.name || it.itemName || 'Item'}</td>
                      <td className="p-2.5 text-right font-mono font-bold text-[#009b9e] dark:text-[#00ced1] print:text-slate-900">
                        {qty} {it.unit || it.stockItemId?.unit}
                      </td>
                      <td className="p-2.5 text-right font-mono">ETB {Number(it.unitCost || 0).toFixed(2)}</td>
                      <td className="p-2.5 text-right font-mono font-bold">
                        ETB {Number(it.totalCost || qty * (it.unitCost || 0)).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between print:border-slate-300">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-500">
                Authorized Signature: _______________________
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer print:hidden"
              >
                {isAmharic ? 'ሰነዱን አትም' : 'Print Voucher'}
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
        isOpen={Boolean(viewSiv)}
        onClose={() => setViewSiv(null)}
        icon={Send}
        title={viewSiv?.sivCode || viewSiv?.voucherCode || 'Store Issue Voucher'}
        subtitle={
          viewSiv
            ? `${viewSiv.warehouseId?.name || 'Main Warehouse'} • ${new Date(viewSiv.issueDate || viewSiv.createdAt).toLocaleString()}`
            : ''
        }
        badge={
          viewSiv
            ? {
                label: viewSiv.status || 'issued',
                className: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              }
            : null
        }
        footerActions={
          viewSiv && (
            <button
              type="button"
              onClick={() => {
                const target = viewSiv;
                setViewSiv(null);
                setSelectedVoucher(target);
              }}
              className="px-4 py-2 rounded-xl bg-[#00ced1]/15 text-[#00ced1] hover:bg-[#00ced1]/25 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isAmharic ? 'ሰነዱን አትም' : 'Print Voucher'}</span>
            </button>
          )
        }
        sections={
          viewSiv
            ? [
                {
                  title: isAmharic ? 'የወጪ ሰነድ መረጃ' : 'Voucher Information',
                  fields: [
                    { label: isAmharic ? 'የSIV ኮድ' : 'SIV Code', value: viewSiv.sivCode || viewSiv.voucherCode, mono: true },
                    { label: isAmharic ? 'ወጪ የተደረገበት ቀን' : 'Issue Date', value: new Date(viewSiv.issueDate || viewSiv.createdAt).toLocaleString(), mono: true },
                    {
                      label: isAmharic ? 'ተቀባይ' : 'Issued To',
                      value: viewSiv.issuedToName || formatEmployeeName(viewSiv.receivedByEmployeeId) || viewSiv.receivedBy?.email || viewSiv.department || 'Staff',
                      bold: true
                    },
                    { label: isAmharic ? 'ክፍል' : 'Department', value: viewSiv.department || '—' },
                    { label: isAmharic ? 'መጋዘን' : 'Warehouse', value: viewSiv.warehouseId?.name || 'Main Warehouse' },
                    { label: isAmharic ? 'የጥያቄ ኮድ' : 'Staff Request Ref', value: viewSiv.staffRequestId?.requestCode || viewSiv.requestCode || 'Direct Issue', mono: true },
                    { label: isAmharic ? 'ወጪ ያደረገው' : 'Issued By', value: viewSiv.issuedBy?.email || 'Storekeeper' },
                    {
                      label: isAmharic ? 'ጠቅላላ ዋጋ' : 'Total Cost',
                      value: `ETB ${Math.round(viewSiv.totalCost || viewSiv.items?.reduce((sum, it) => sum + (Number(it.totalCost) || 0), 0) || 0).toLocaleString()}`,
                      mono: true,
                      bold: true,
                      className: 'text-[#00ced1]',
                      hidden: !canViewFinancials
                    },
                    { label: isAmharic ? 'ማስታወሻ' : 'Notes / Remarks', value: viewSiv.notes || viewSiv.remarks || '—', span: 2 }
                  ]
                },
                {
                  title: isAmharic ? 'ወጪ የተደረጉ ዕቃዎች' : 'Issued Line Items',
                  type: 'table',
                  columns: [
                    { key: 'name', label: isAmharic ? 'ዕቃ' : 'Item' },
                    { key: 'qty', label: isAmharic ? 'ብዛት' : 'Issued Qty', align: 'right', mono: true, bold: true },
                    ...(canViewFinancials
                      ? [
                          { key: 'unitCost', label: isAmharic ? 'የአንዱ ዋጋ' : 'Unit Cost', align: 'right', mono: true },
                          { key: 'totalCost', label: isAmharic ? 'ጠቅላላ' : 'Total Cost', align: 'right', mono: true, bold: true }
                        ]
                      : [])
                  ],
                  rows: (viewSiv.items || []).map((it) => {
                    const qty = it.issuedQuantity ?? it.quantity ?? 0;
                    return {
                      name: it.stockItemId?.name || it.itemName || 'Item',
                      qty: `${qty} ${it.unit || it.stockItemId?.unit || ''}`,
                      unitCost: `ETB ${Number(it.unitCost || 0).toFixed(2)}`,
                      totalCost: `ETB ${Number(it.totalCost || qty * (it.unitCost || 0)).toFixed(2)}`
                    };
                  })
                }
              ]
            : []
        }
      />
    </div>
  );
}
