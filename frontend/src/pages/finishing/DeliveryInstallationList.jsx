import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Truck,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  Send,
  FileSignature,
  X
} from 'lucide-react';
import api from '../../services/api';
import finishingService, { INSTALLATION_STATUSES } from '../../services/finishingService';
import { employeeService } from '../../services/hrService';
import EvidenceButton from '../../components/common/EvidenceButton';

const STATUS_BADGE = {
  scheduled: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  dispatched: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300',
  in_progress: 'bg-[#00ced1]/10 text-[#00ced1]',
  qc_pending: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300',
  completed: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  cancelled: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300'
};

export default function DeliveryInstallationList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [installations, setInstallations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [handoverTarget, setHandoverTarget] = useState(null);
  const [handoverForm, setHandoverForm] = useState({
    clientRepresentativeName: '',
    clientRepresentativeTitle: '',
    clientRepresentativePhone: '',
    condition: 'accepted_flawless',
    clientComments: '',
    clientDigitalSignatureUrl: ''
  });
  const [jobOrders, setJobOrders] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState({
    jobOrderId: '',
    serviceType: 'delivery_and_installation',
    scheduledDate: '',
    destinationAddress: '',
    siteContactName: '',
    siteContactPhone: '',
    vehicleType: 'pickup_truck',
    plateNumber: '',
    assignedDriver: '',
    workshopGatePassNumber: '',
    leadTechnician: '',
    electricianEmployeeId: '',
    accessEquipmentUsed: 'ground_level',
    equipmentRentalDetails: '',
    generatorDeployed: false
  });

  const fetchInstallations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await finishingService.getInstallations();
      const list = Array.isArray(res) ? res : res?.data || res?.installations || res?.items || [];
      setInstallations(list);
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'የማድረስ እና ተከላ ዝርዝር መጫን አልተቻለም' : 'Failed to load deliveries & installations'));
    } finally {
      setLoading(false);
    }
  }, [isAmharic]);

  useEffect(() => {
    fetchInstallations();
  }, [fetchInstallations]);

  useEffect(() => {
    if (!showCreate) return;
    let active = true;
    Promise.all([
      finishingService.getJobOrders({ limit: 100 }).catch(() => null),
      employeeService.getEmployees({ limit: 200 }).catch(() => null)
    ]).then(([joRes, empRes]) => {
      if (!active) return;
      const joList = Array.isArray(joRes) ? joRes : joRes?.data || joRes?.jobOrders || joRes?.items || [];
      const empList = Array.isArray(empRes) ? empRes : empRes?.data || empRes?.employees || empRes?.items || [];
      setJobOrders(joList);
      setEmployees(empList);
    });
    return () => {
      active = false;
    };
  }, [showCreate]);

  const handleDispatch = async (id) => {
    try {
      await finishingService.dispatchCrew(id, { dispatchedAt: new Date().toISOString() });
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ቡድን መላክ አልተቻለም' : 'Failed to dispatch crew'));
    }
  };

  const openHandoverModal = (inst) => {
    setHandoverTarget(inst);
    setHandoverForm({
      clientRepresentativeName: inst.destination?.siteContactPerson?.name || '',
      clientRepresentativeTitle: '',
      clientRepresentativePhone: inst.destination?.siteContactPerson?.phone || '',
      condition: 'accepted_flawless',
      clientComments: '',
      clientDigitalSignatureUrl: ''
    });
  };

  const handleHandover = async (e) => {
    e.preventDefault();
    if (!handoverTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await finishingService.signHandover(handoverTarget._id || handoverTarget.id, handoverForm);
      setHandoverTarget(null);
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ርክክብ ማረጋገጥ አልተቻለም' : 'Failed to sign handover'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await finishingService.createInstallation({
        jobOrderId: form.jobOrderId,
        serviceType: form.serviceType,
        scheduledDate: form.scheduledDate || undefined,
        destination: {
          address: form.destinationAddress,
          siteContactPerson: {
            name: form.siteContactName,
            phone: form.siteContactPhone
          }
        },
        logistics: {
          vehicleType: form.vehicleType,
          plateNumber: form.plateNumber,
          assignedDriver: form.assignedDriver,
          workshopGatePassNumber: form.workshopGatePassNumber
        },
        leadTechnician: form.leadTechnician,
        electricianEmployeeId: form.electricianEmployeeId || undefined,
        accessEquipmentUsed: form.accessEquipmentUsed,
        equipmentRentalDetails: form.equipmentRentalDetails,
        generatorDeployed: form.generatorDeployed
      });
      setShowCreate(false);
      setForm({
        jobOrderId: '',
        serviceType: 'delivery_and_installation',
        scheduledDate: '',
        destinationAddress: '',
        siteContactName: '',
        siteContactPhone: '',
        vehicleType: 'pickup_truck',
        plateNumber: '',
        assignedDriver: '',
        workshopGatePassNumber: '',
        leadTechnician: '',
        electricianEmployeeId: '',
        accessEquipmentUsed: 'ground_level',
        equipmentRentalDetails: '',
        generatorDeployed: false
      });
      fetchInstallations();
    } catch (err) {
      setError(err?.response?.data?.message || (isAmharic ? 'ተከላ መመዝገብ አልተቻለም' : 'Failed to schedule installation'));
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = installations.filter((inst) => {
    const matchesStatus = statusFilter === 'all' || inst.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (inst.siteLocation || inst.location || '').toLowerCase().includes(q) ||
      String(inst.id).includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-[#00ced1]" />
            {isAmharic ? 'ማድረስ እና የቦታ ተከላ (Delivery & Installation)' : 'Delivery & Site Installation'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የማድረስ መርሃ ግብሮችን፣ የመስክ ቡድን ስምሪትን እና የደንበኛ ርክክብ ፊርማዎችን ያስተዳድሩ።'
              : 'Schedule deliveries, dispatch installation crews, and record client handover sign-offs.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchInstallations}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {isAmharic ? 'አድስ' : 'Refresh'}
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black shadow-lg shadow-[#00ced1]/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {isAmharic ? 'ተከላ መድብ' : 'Schedule Delivery'}
          </button>
        </div>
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
            placeholder={isAmharic ? 'በቦታ ወይም በመለያ ይፈልጉ...' : 'Search by site location or ID...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          {INSTALLATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#152238] text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">{isAmharic ? 'መለያ' : 'ID'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የተከላ ቦታ' : 'Site Location'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ቀጠሮ ቀን' : 'Scheduled Date'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ድርጊት' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    {isAmharic ? 'በመጫን ላይ...' : 'Loading deliveries & installations...'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    {isAmharic ? 'ምንም የተመዘገበ ተከላ የለም።' : 'No deliveries or installations found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((inst) => {
                  const rowId = inst._id || inst.id;
                  return (
                  <tr key={rowId} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-[#00ced1] font-mono">
                      {inst.installationCode || `#${rowId}`}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200">
                      {inst.destination?.address || inst.siteLocation || inst.location || `Site #${rowId}`}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                      {inst.scheduledDate ? new Date(inst.scheduledDate).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                          STATUS_BADGE[inst.status] || STATUS_BADGE.scheduled
                        }`}
                      >
                        {(inst.status || 'scheduled').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <EvidenceButton entityType="SiteInstallation" entityId={rowId} entityTitle={`Installation — ${inst.installationNumber || inst.code || rowId}`} />
                      {inst.status === 'scheduled' && (
                        <button
                          onClick={() => handleDispatch(rowId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {isAmharic ? 'ቡድን ላክ' : 'Dispatch'}
                        </button>
                      )}
                      {inst.status !== 'completed' &&
                        inst.status !== 'cancelled' &&
                        !inst.handoverCertificate?.acceptanceDate &&
                        !inst.handoverCertificate?.clientDigitalSignatureUrl && (
                        <button
                          onClick={() => openHandoverModal(inst)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00ced1]/10 text-[#00ced1] hover:bg-[#00ced1]/20"
                        >
                          <FileSignature className="w-3.5 h-3.5" />
                          {isAmharic ? 'ርክክብ ፈርም' : 'Sign Handover'}
                        </button>
                      )}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'ማድረስ እና ተከላ መድብ' : 'Schedule Delivery & Installation'}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የስራ ትዕዛዝ (Job Order) *' : 'Job Order *'}
                  </label>
                  <select
                    required
                    value={form.jobOrderId}
                    onChange={(e) => setForm({ ...form, jobOrderId: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="">{isAmharic ? 'የስራ ትዕዛዝ ይምረጡ...' : 'Select Job Order...'}</option>
                    {jobOrders.map((jo) => (
                      <option key={jo._id} value={jo._id}>
                        {jo.jobOrderNumber || jo._id}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የአገልግሎት አይነት' : 'Service Type'}
                  </label>
                  <select
                    value={form.serviceType}
                    onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="delivery_and_installation">Delivery &amp; Installation</option>
                    <option value="delivery_only">Delivery Only</option>
                    <option value="on_site_maintenance_or_warranty">On-Site Maintenance / Warranty</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'ቀጠሮ ቀን (Scheduled Date)' : 'Scheduled Date'}
                </label>
                <input
                  type="date"
                  value={form.scheduledDate}
                  onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የመድረሻ አድራሻ (Destination Address) *' : 'Destination Address *'}
                </label>
                <input
                  required
                  value={form.destinationAddress}
                  onChange={(e) => setForm({ ...form, destinationAddress: e.target.value })}
                  placeholder={isAmharic ? 'ለምሳሌ፡ ቦሌ መድኃኔዓለም...' : 'e.g. Bole Medhanialem, Addis Ababa'}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የቦታው ተወካይ ስም' : 'Site Contact Name'}
                  </label>
                  <input
                    value={form.siteContactName}
                    onChange={(e) => setForm({ ...form, siteContactName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የቦታው ተወካይ ስልክ' : 'Site Contact Phone'}
                  </label>
                  <input
                    value={form.siteContactPhone}
                    onChange={(e) => setForm({ ...form, siteContactPhone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የተሽከርካሪ አይነት' : 'Vehicle Type'}
                  </label>
                  <select
                    value={form.vehicleType}
                    onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="pickup_truck">Pickup Truck</option>
                    <option value="flatbed_truck">Flatbed Truck</option>
                    <option value="delivery_van">Delivery Van</option>
                    <option value="closed_box_truck">Closed Box Truck</option>
                    <option value="external_freight">External Freight</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የሰሌዳ ቁጥር' : 'Plate Number'}
                  </label>
                  <input
                    value={form.plateNumber}
                    onChange={(e) => setForm({ ...form, plateNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የተመደበ ሹፌር *' : 'Assigned Driver *'}
                  </label>
                  <select
                    required
                    value={form.assignedDriver}
                    onChange={(e) => setForm({ ...form, assignedDriver: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="">{isAmharic ? 'ሹፌር ይምረጡ...' : 'Select Driver...'}</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.fullName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employeeCode || emp._id}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የዎርክሾፕ መውጫ ፈቃድ ቁጥር' : 'Workshop Gate Pass Number'}
                  </label>
                  <input
                    value={form.workshopGatePassNumber}
                    onChange={(e) => setForm({ ...form, workshopGatePassNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ዋና ቴክኒሻን (Lead Technician) *' : 'Lead Technician *'}
                  </label>
                  <select
                    required
                    value={form.leadTechnician}
                    onChange={(e) => setForm({ ...form, leadTechnician: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="">{isAmharic ? 'ዋና ቴክኒሻን ይምረጡ...' : 'Select Lead Technician...'}</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.fullName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employeeCode || emp._id}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'ኤሌክትሪሻን' : 'Electrician'}
                  </label>
                  <select
                    value={form.electricianEmployeeId}
                    onChange={(e) => setForm({ ...form, electricianEmployeeId: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="">{isAmharic ? 'አማራጭ (Optional)...' : 'Optional...'}</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.fullName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employeeCode || emp._id}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የመድረሻ መሳሪያ' : 'Access Equipment Used'}
                  </label>
                  <select
                    value={form.accessEquipmentUsed}
                    onChange={(e) => setForm({ ...form, accessEquipmentUsed: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="ground_level">Ground Level</option>
                    <option value="standard_ladder">Standard Ladder</option>
                    <option value="scaffolding_tower">Scaffolding Tower</option>
                    <option value="boom_lift_cherry_picker">Boom Lift / Cherry Picker</option>
                    <option value="mobile_crane">Mobile Crane</option>
                    <option value="rope_access_abseiling">Rope Access / Abseiling</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የኪራይ መሳሪያ ዝርዝር' : 'Equipment Rental Details'}
                  </label>
                  <input
                    value={form.equipmentRentalDetails}
                    onChange={(e) => setForm({ ...form, equipmentRentalDetails: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.generatorDeployed}
                  onChange={(e) => setForm({ ...form, generatorDeployed: e.target.checked })}
                  className="rounded border-slate-300 dark:border-slate-700 text-[#00ced1] focus:ring-[#00ced1]"
                />
                {isAmharic ? 'ጄነሬተር ተሰማርቷል (Generator Deployed)' : 'Generator Deployed'}
              </label>
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'መዝግብ' : 'Schedule')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Handover Modal */}
      {handoverTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleHandover}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAmharic ? 'የርክክብ ማረጋገጫ (Handover Certificate)' : 'Client Handover Certificate'}
              </h3>
              <button type="button" onClick={() => setHandoverTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የደንበኛ ተወካይ ስም *' : 'Client Representative Name *'}
                  </label>
                  <input
                    required
                    value={handoverForm.clientRepresentativeName}
                    onChange={(e) => setHandoverForm({ ...handoverForm, clientRepresentativeName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የደንበኛ ተወካይ ስልክ *' : 'Client Representative Phone *'}
                  </label>
                  <input
                    required
                    value={handoverForm.clientRepresentativePhone}
                    onChange={(e) => setHandoverForm({ ...handoverForm, clientRepresentativePhone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የስራ መደብ' : 'Representative Title'}
                  </label>
                  <input
                    value={handoverForm.clientRepresentativeTitle}
                    onChange={(e) => setHandoverForm({ ...handoverForm, clientRepresentativeTitle: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {isAmharic ? 'የርክክብ ሁኔታ' : 'Handover Condition'}
                  </label>
                  <select
                    value={handoverForm.condition}
                    onChange={(e) => setHandoverForm({ ...handoverForm, condition: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="accepted_flawless">Accepted Flawless</option>
                    <option value="conditional_acceptance_minor_snags">Conditional Acceptance (Minor Snags)</option>
                    <option value="rejected_defective">Rejected (Defective)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የደንበኛ ዲጂታል ፊርማ URL ወይም ፋይል *' : 'Client Digital Signature (URL or File Upload) *'}
                </label>
                <div className="space-y-2">
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingSignature}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingSignature(true);
                      setError(null);
                      try {
                        const formData = new FormData();
                        formData.append('file', file);
                        const { data } = await api.post('/upload/single?category=signatures', formData, {
                          headers: { 'Content-Type': 'multipart/form-data' }
                        });
                        const fileUrl = data?.data?.fileUrl;
                        if (fileUrl) {
                          setHandoverForm((prev) => ({ ...prev, clientDigitalSignatureUrl: fileUrl }));
                        }
                      } catch (err) {
                        setError(err?.response?.data?.message || (isAmharic ? 'ፊርማ መጫን አልተቻለም' : 'Failed to upload signature file'));
                      } finally {
                        setUploadingSignature(false);
                      }
                    }}
                    className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#00ced1]/10 file:text-[#00ced1] hover:file:bg-[#00ced1]/20 disabled:opacity-50"
                  />
                  <input
                    required
                    value={handoverForm.clientDigitalSignatureUrl}
                    onChange={(e) => setHandoverForm({ ...handoverForm, clientDigitalSignatureUrl: e.target.value })}
                    placeholder="https://... or upload an image above"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {isAmharic ? 'የደንበኛ አስተያየት' : 'Client Comments'}
                </label>
                <textarea
                  rows={2}
                  value={handoverForm.clientComments}
                  onChange={(e) => setHandoverForm({ ...handoverForm, clientComments: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 dark:bg-[#152238]/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHandoverTarget(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-sm font-black disabled:opacity-50"
              >
                {submitting ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'ርክክብ አረጋግጥ' : 'Confirm Handover')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
