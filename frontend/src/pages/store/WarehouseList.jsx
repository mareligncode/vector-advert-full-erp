import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Warehouse,
  Plus,
  Search,
  RefreshCw,
  Building2,
  Layers,
  MapPin,
  CheckCircle2,
  AlertCircle,
  X,
  Edit2,
  Trash2,
  Eye,
  Paperclip
} from 'lucide-react';
import inventoryService from '../../services/inventoryService';
import { employeeService } from '../../services/hrService';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import DetailViewModal from '../../components/common/DetailViewModal';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

const formatEmployeeName = (emp) => {
  if (!emp) return '';
  if (emp.fullName) return emp.fullName;
  const full = [emp.name?.first, emp.name?.middle, emp.name?.last].filter(Boolean).join(' ');
  return full || [emp.firstName, emp.lastName].filter(Boolean).join(' ') || emp.email || emp.employeeNumber || '';
};

const getNextPrefixedCode = (prefix, records = []) => {
  const year = new Date().getFullYear();
  const yearPattern = new RegExp(`^${prefix}-${year}-(\\d+)$`, 'i');
  const genericPattern = new RegExp(`^${prefix}-(?:\\d{4}-)?(\\d+)$`, 'i');
  let maxSeq = 0;
  records.forEach((rec) => {
    const str = String(rec?.code || '').trim();
    const m = str.match(yearPattern) || str.match(genericPattern);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  });
  return `${prefix}-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
};

export default function WarehouseList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canDelete = hasAnyRole(user, MANAGEMENT_ROLES);
  const canManageWarehouses = hasAnyRole(user, MANAGEMENT_ROLES);
  const canManageLocations = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);

  const [warehouses, setWarehouses] = useState([]);
  const [locations, setLocations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [isLocationModal, setIsLocationModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [viewWarehouse, setViewWarehouse] = useState(null);
  const [viewLocation, setViewLocation] = useState(null);
  const [evidenceDrawer, setEvidenceDrawer] = useState({
    isOpen: false,
    entityType: 'Warehouse',
    entityId: '',
    entityTitle: ''
  });

  const openEvidence = (entityType, item, title) => {
    setEvidenceDrawer({
      isOpen: true,
      entityType,
      entityId: item._id,
      entityTitle: title
    });
  };

  const [warehouseForm, setWarehouseForm] = useState({
    name: '',
    code: '',
    warehouseType: 'central',
    description: '',
    address: 'Bole Subcity, Vector Advertising Workshop',
    managerId: '',
    status: 'active'
  });

  const [locationForm, setLocationForm] = useState({
    warehouseId: '',
    code: '',
    name: '',
    description: '',
    locationType: 'shelf',
    aisle: 'A1',
    rack: 'R1',
    shelf: 'S1',
    bin: 'B1',
    status: 'active'
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [whRes, locRes, empRes] = await Promise.allSettled([
        inventoryService.getWarehouses(),
        inventoryService.getLocations(),
        employeeService.getEmployees({ limit: 100 })
      ]);

      if (whRes.status === 'fulfilled') {
        const whs = whRes.value.data || [];
        setWarehouses(whs);
        if (whs.length > 0 && !locationForm.warehouseId) {
          setLocationForm((prev) => ({ ...prev, warehouseId: whs[0]._id }));
        }
      }
      if (locRes.status === 'fulfilled') setLocations(locRes.value.data || []);
      if (empRes.status === 'fulfilled') setEmployees(empRes.value.data?.employees || empRes.value.data || []);
    } catch (err) {
      console.error('Error fetching warehouses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const locationsPag = useSearchPagination(locations, {
    searchExtractor: (loc) =>
      [loc.name, loc.code, loc.locationType, loc.warehouseId?.name, loc.aisle, loc.rack, loc.shelf, loc.bin].join(' ')
  });

  const handleCreateWarehouse = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      await inventoryService.createWarehouse({
        ...warehouseForm,
        code: undefined,
        managerId: warehouseForm.managerId || undefined
      });
      setSuccessMsg('Warehouse registered successfully!');
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create warehouse');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLocation = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      await inventoryService.createLocation({
        ...locationForm,
        code: undefined
      });
      setSuccessMsg('Shelf/Bin location registered!');
      setModalOpen(false);
      setLocationForm((prev) => ({
        ...prev,
        code: '',
        name: '',
        description: ''
      }));
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create shelf/bin');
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
            <Warehouse className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'መጋዘኖችና መደርደሪያዎች (Warehouses & Locations)' : 'Warehouses & Storage Locations'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage multi-site advertising warehouses, workshops, showroom stores, and bin/shelf layouts.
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

          {canManageWarehouses && (
            <button
              type="button"
              onClick={() => {
                setWarehouseForm((prev) => ({
                  ...prev,
                  name: '',
                  code: getNextPrefixedCode('WH', warehouses),
                  description: ''
                }));
                setIsLocationModal(false);
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Add Warehouse</span>
            </button>
          )}

          {canManageLocations && (
            <button
              type="button"
              onClick={() => {
                setLocationForm((prev) => ({
                  ...prev,
                  code: getNextPrefixedCode('LOC', locations),
                  name: '',
                  description: ''
                }));
                setIsLocationModal(true);
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#00ced1]/40 text-[#00ced1] font-bold text-xs hover:bg-[#00ced1]/10 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Shelf / Bin</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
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

      {/* Warehouses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {warehouses.map((wh) => {
          const locsForWh = locations.filter((l) => String(l.warehouseId?._id || l.warehouseId) === String(wh._id));
          return (
            <div
              key={wh._id}
              className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#00ced1] uppercase">{wh.code}</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#00ced1]/10 text-[#00ced1] text-[10px] font-bold uppercase">
                    {wh.warehouseType || 'Workshop'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">{wh.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{wh.address || 'Vector Facility'}</span>
                </p>
                {wh.managerId && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Manager: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatEmployeeName(wh.managerId)}</span>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-xs">
                <span className="text-slate-500">{locsForWh.length} Storage Bins</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-emerald-400">Active</span>
                  <button
                    type="button"
                    onClick={() => openEvidence('Warehouse', wh, `${wh.name} (${wh.code})`)}
                    className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                    title={isAmharic ? 'አባሪዎችና ማስታወሻዎች' : 'Attachments & Evidence'}
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewWarehouse(wh)}
                    className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                    title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(isAmharic ? `መጋዘን "${wh.name}" መሰረዝ ይፈልጋሉ?` : `Delete warehouse "${wh.name}"?`)) return;
                        await inventoryService.deleteWarehouse(wh._id);
                        fetchData();
                      }}
                      className="p-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-colors cursor-pointer"
                      title={isAmharic ? 'ሰርዝ' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Locations Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#00ced1]" />
            <span>{isAmharic ? 'የመጋዘን መተላለፊያዎች፣ መደርደሪያዎችና ሳጥኖች' : 'Storage Aisles, Shelves & Bins'}</span>
          </h3>
          <SearchInput
            value={locationsPag.searchTerm}
            onChange={locationsPag.setSearchTerm}
            placeholder={isAmharic ? 'በቦታ ስም፣ ኮድ ወይም መጋዘን ፈልግ...' : 'Search by bin, shelf, rack, code, or warehouse...'}
            className="w-full sm:max-w-xs"
          />
        </div>
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            {isAmharic ? 'ቦታዎች በመጫን ላይ...' : 'Loading locations...'}
          </div>
        ) : locationsPag.totalItems === 0 ? (
          <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'እስካሁን የተመዘገበ የመደርደሪያ ቦታ የለም። አዲስ ለመጨመር "Add Shelf / Bin" የሚለውን ይጫኑ።'
              : 'No shelf/bin locations configured yet. Click "Add Shelf / Bin" to create one.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የቦታ ስም' : 'Bin / Location Name'}</th>
                  <th className="pb-3">{isAmharic ? 'መጋዘን' : 'Warehouse'}</th>
                  <th className="pb-3">{isAmharic ? 'መተላለፊያ (Aisle)' : 'Aisle'}</th>
                  <th className="pb-3">{isAmharic ? 'ራክ (Rack)' : 'Rack'}</th>
                  <th className="pb-3">{isAmharic ? 'መደርደሪያ (Shelf)' : 'Shelf'}</th>
                  <th className="pb-3 text-right">{isAmharic ? 'ቢን (Bin ID)' : 'Bin ID'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {locationsPag.paginatedItems.map((loc) => (
                  <tr key={loc._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 pl-1 font-semibold text-slate-800 dark:text-slate-200">
                      {loc.name || loc.code}
                      <span className="block text-[10px] font-mono font-normal text-slate-400">
                        {loc.code}
                        {loc.locationType ? ` · ${loc.locationType}` : ''}
                      </span>
                    </td>
                    <td className="py-3 text-slate-600 dark:text-slate-400 font-medium">
                      {loc.warehouseId?.name || 'Store'}
                    </td>
                    <td className="py-3 font-mono text-slate-500">{loc.aisle || '-'}</td>
                    <td className="py-3 font-mono text-slate-500">{loc.rack || '-'}</td>
                    <td className="py-3 font-mono text-slate-500">{loc.shelf || '-'}</td>
                    <td className="py-3 text-right font-mono font-bold text-[#00ced1]">{loc.bin || '-'}</td>
                    <td className="py-3 pr-1 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEvidence('WarehouseLocation', loc, `${loc.name || loc.code} (${loc.code})`)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'አባሪዎችና ማስታወሻዎች' : 'Attachments & Evidence'}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewLocation(loc)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(isAmharic ? 'ይህን የመደርደሪያ ቦታ መሰረዝ ይፈልጋሉ?' : 'Delete this shelf/bin location?')) return;
                              await inventoryService.deleteLocation(loc._id);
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
            totalItems={locationsPag.totalItems}
            page={locationsPag.page}
            rowsPerPage={locationsPag.rowsPerPage}
            onPageChange={locationsPag.setPage}
            onRowsPerPageChange={locationsPag.setRowsPerPage}
          />
        )}
      </div>

      {/* Modal: Add Warehouse or Add Location */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isLocationModal ? 'Register Storage Shelf / Bin' : 'Register New Warehouse'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isLocationModal ? (
              <form onSubmit={handleCreateWarehouse} className="space-y-4">
                <div>
                  <label className="block font-semibold mb-1">Warehouse Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Main Advertising Raw Store"
                    value={warehouseForm.name}
                    onChange={(e) => setWarehouseForm({ ...warehouseForm, name: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Code (Auto-generated)</label>
                    <input
                      type="text"
                      value={warehouseForm.code}
                      readOnly
                      className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 font-mono cursor-not-allowed focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Type</label>
                    <select
                      value={warehouseForm.warehouseType}
                      onChange={(e) => setWarehouseForm({ ...warehouseForm, warehouseType: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="central">Central Warehouse</option>
                      <option value="workshop">Workshop Store</option>
                      <option value="office">Office Store</option>
                      <option value="transit">Transit / Staging</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Assigned Manager (Employee)</label>
                  <select
                    value={warehouseForm.managerId}
                    onChange={(e) => setWarehouseForm({ ...warehouseForm, managerId: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  >
                    <option value="">No Manager Assigned</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {formatEmployeeName(emp)} ({emp.employeeNumber || 'Emp'})
                        {emp.jobTitle ? ` — ${emp.jobTitle}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Location Address</label>
                  <input
                    type="text"
                    value={warehouseForm.address}
                    onChange={(e) => setWarehouseForm({ ...warehouseForm, address: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Description</label>
                  <input
                    type="text"
                    placeholder="Warehouse details, capacity, operating hours..."
                    value={warehouseForm.description}
                    onChange={(e) => setWarehouseForm({ ...warehouseForm, description: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-3">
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
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Create Warehouse'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCreateLocation} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Warehouse *</label>
                    <select
                      required
                      value={locationForm.warehouseId}
                      onChange={(e) => setLocationForm({ ...locationForm, warehouseId: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      {warehouses.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Location Type</label>
                    <select
                      value={locationForm.locationType}
                      onChange={(e) => setLocationForm({ ...locationForm, locationType: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    >
                      <option value="shelf">Shelf</option>
                      <option value="rack">Rack</option>
                      <option value="aisle">Aisle</option>
                      <option value="bin">Bin</option>
                      <option value="floor_area">Floor Area</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Location Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Vinyl Roll Rack A-01"
                      value={locationForm.name}
                      onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Location Code (Auto-generated)</label>
                    <input
                      type="text"
                      value={locationForm.code}
                      readOnly
                      className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 font-mono cursor-not-allowed focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block font-medium mb-1">Aisle</label>
                    <input
                      type="text"
                      value={locationForm.aisle}
                      onChange={(e) => setLocationForm({ ...locationForm, aisle: e.target.value })}
                      className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Rack</label>
                    <input
                      type="text"
                      value={locationForm.rack}
                      onChange={(e) => setLocationForm({ ...locationForm, rack: e.target.value })}
                      className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Shelf</label>
                    <input
                      type="text"
                      value={locationForm.shelf}
                      onChange={(e) => setLocationForm({ ...locationForm, shelf: e.target.value })}
                      className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Bin</label>
                    <input
                      type="text"
                      value={locationForm.bin}
                      onChange={(e) => setLocationForm({ ...locationForm, bin: e.target.value })}
                      className="w-full p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Description</label>
                  <input
                    type="text"
                    placeholder="Location specifications, storage guidelines..."
                    value={locationForm.description}
                    onChange={(e) => setLocationForm({ ...locationForm, description: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-3">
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
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Create Location'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Warehouse Detail Modal */}
      <DetailViewModal
        isOpen={Boolean(viewWarehouse)}
        onClose={() => setViewWarehouse(null)}
        icon={Warehouse}
        title={viewWarehouse?.name || 'Warehouse'}
        subtitle={`${viewWarehouse?.code || 'WH'} • ${viewWarehouse?.warehouseType || 'Workshop'}`}
        badge={{ label: viewWarehouse?.status || 'Active', className: 'bg-emerald-500/15 text-emerald-400' }}
        sections={
          viewWarehouse
            ? [
                {
                  title: isAmharic ? 'የመጋዘን መረጃ' : 'Warehouse Details',
                  fields: [
                    { label: isAmharic ? 'ኮድ' : 'Code', value: viewWarehouse.code, mono: true },
                    { label: isAmharic ? 'ስም' : 'Name', value: viewWarehouse.name, bold: true },
                    { label: isAmharic ? 'አይነት' : 'Type', value: viewWarehouse.warehouseType || 'Workshop' },
                    { label: isAmharic ? 'አድራሻ' : 'Address', value: viewWarehouse.address || 'Vector Facility' },
                    { label: isAmharic ? 'ኃላፊ' : 'Manager', value: viewWarehouse.managerId ? formatEmployeeName(viewWarehouse.managerId) : '—' },
                    { label: isAmharic ? 'የቦታዎች ብዛት' : 'Configured Bins', value: locations.filter((l) => String(l.warehouseId?._id || l.warehouseId) === String(viewWarehouse._id)).length, mono: true },
                    { label: isAmharic ? 'መግለጫ' : 'Description', value: viewWarehouse.description || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />

      {/* Location Detail Modal */}
      <DetailViewModal
        isOpen={Boolean(viewLocation)}
        onClose={() => setViewLocation(null)}
        icon={Layers}
        title={viewLocation?.name || viewLocation?.code || 'Storage Location'}
        subtitle={`${viewLocation?.warehouseId?.name || 'Warehouse'} • ${viewLocation?.code || ''}`}
        badge={viewLocation?.locationType ? { label: viewLocation.locationType, className: 'bg-[#00ced1]/15 text-[#00ced1]' } : null}
        sections={
          viewLocation
            ? [
                {
                  title: isAmharic ? 'የመደርደሪያ ቦታ ዝርዝር' : 'Storage Bin Details',
                  fields: [
                    { label: isAmharic ? 'ኮድ' : 'Location Code', value: viewLocation.code, mono: true },
                    { label: isAmharic ? 'ስም' : 'Location Name', value: viewLocation.name, bold: true },
                    { label: isAmharic ? 'መጋዘን' : 'Warehouse', value: viewLocation.warehouseId?.name || 'Store' },
                    { label: isAmharic ? 'አይነት' : 'Location Type', value: viewLocation.locationType || '—' },
                    { label: isAmharic ? 'መተላለፊያ (Aisle)' : 'Aisle', value: viewLocation.aisle || '—', mono: true },
                    { label: isAmharic ? 'ራክ (Rack)' : 'Rack', value: viewLocation.rack || '—', mono: true },
                    { label: isAmharic ? 'መደርደሪያ (Shelf)' : 'Shelf', value: viewLocation.shelf || '—', mono: true },
                    { label: isAmharic ? 'ቢን (Bin ID)' : 'Bin ID', value: viewLocation.bin || '—', mono: true, bold: true, className: 'text-[#00ced1]' },
                    { label: isAmharic ? 'መግለጫ' : 'Description', value: viewLocation.description || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />

      {/* Universal Evidence & Notes Drawer */}
      <EvidenceDrawer
        isOpen={evidenceDrawer.isOpen}
        onClose={() => setEvidenceDrawer((prev) => ({ ...prev, isOpen: false }))}
        entityType={evidenceDrawer.entityType}
        entityId={evidenceDrawer.entityId}
        entityTitle={evidenceDrawer.entityTitle}
      />
    </div>
  );
}
