import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X, Check, Ban, Car, Paperclip, Banknote, UploadCloud } from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import { evidenceService } from '../../services/hrService';
import { useAuth } from '../../context/AuthContext';
import { canManageFleet, getEmployeeFullName } from '../../utils/rbac';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const STATUS_BADGE = {
  pending: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  assigned: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
  ride_approved: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  receipt_submitted: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  in_progress: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  completed: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  cancelled: 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
};

const EMPTY_FORM = {
  requesttype: 'official_trip',
  purpose: '',
  description: '',
  startLocationName: '',
  destinationName: '',
  traveldate: new Date().toISOString().slice(0, 10),
  departuretime: '',
  expectedreturntime: '',
  passengercount: 1,
  priority: 'normal',
  specialinstructions: ''
};

export default function VehicleRequestsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isAdmin = canManageFleet(user);

  const [requests, setRequests] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [decisionTarget, setDecisionTarget] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [receiptTarget, setReceiptTarget] = useState(null);
  const [receiptForm, setReceiptForm] = useState({
    actualfare: '',
    rideprovider: '',
    ridedrivername: '',
    ridepaymentmethod: 'Telebirr',
    rideotherpaymentmethod: '',
    ridepaymentaccount: '',
    notes: ''
  });
  const [receiptFiles, setReceiptFiles] = useState([]);
  const [ridePayTarget, setRidePayTarget] = useState(null);
  const [ridePayForm, setRidePayForm] = useState({ actualfare: '', paymentstatus: 'paid', paidamount: '', paymentdate: '', notes: '' });
  const [ridePayFiles, setRidePayFiles] = useState([]);
  const [decisionForm, setDecisionForm] = useState({
    action: 'assign',
    assignedvehicle: '',
    assigneddriver: '',
    rideprovider: 'Ride',
    estimatedfare: '',
    rejectionreason: '',
    notes: ''
  });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const reqRes = await fleetService.requests.list();
      setRequests(reqRes.data || []);
      if (isAdmin) {
        const [vRes, dRes] = await Promise.all([fleetService.vehicles.list(), fleetService.drivers.list()]);
        setVehicles(vRes.data || []);
        setDrivers(dRes.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load vehicle requests');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const toDateTime = (dateStr, timeStr) => {
        if (!dateStr || !timeStr) return undefined;
        const dt = new Date(`${dateStr}T${timeStr}`);
        return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString();
      };
      await fleetService.requests.create({
        requesttype: form.requesttype,
        purpose: form.purpose,
        description: form.description,
        startlocation: { name: form.startLocationName },
        destination: { name: form.destinationName },
        traveldate: form.traveldate,
        departuretime: toDateTime(form.traveldate, form.departuretime),
        expectedreturntime: toDateTime(form.traveldate, form.expectedreturntime),
        passengercount: Number(form.passengercount) || 1,
        priority: form.priority,
        specialinstructions: form.specialinstructions
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit request');
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (e) => {
    e.preventDefault();
    if (!decisionTarget) return;
    try {
      setSaving(true);
      await fleetService.requests.decide(decisionTarget._id, {
        ...decisionForm,
        createTrip: decisionForm.action === 'assign'
      });
      setDecisionTarget(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to process decision');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id) => {
    try {
      await fleetService.requests.cancel(id, { cancellationreason: 'Cancelled by requester' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel request');
    }
  };

  const handleSubmitReceipt = async (e) => {
    e.preventDefault();
    if (!receiptTarget) return;
    try {
      setSaving(true);
      if (receiptFiles.length > 0) {
        await evidenceService.addAttachment('VehicleRequest', receiptTarget._id, receiptFiles, {
          title: `Ride Receipt — ${receiptTarget.code}`
        });
      }
      const method =
        receiptForm.ridepaymentmethod === 'Other'
          ? (receiptForm.rideotherpaymentmethod || 'Other').trim()
          : receiptForm.ridepaymentmethod;
      await fleetService.requests.submitRideReceipt(receiptTarget._id, {
        actualfare: Number(receiptForm.actualfare),
        rideprovider: receiptForm.rideprovider,
        ridedrivername: receiptForm.ridedrivername,
        ridepaymentmethod: method,
        ridepaymentaccount: receiptForm.ridepaymentaccount,
        notes: receiptForm.notes
      });
      setReceiptTarget(null);
      setReceiptFiles([]);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit ride receipt');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRidePayment = async (e) => {
    e.preventDefault();
    if (!ridePayTarget) return;
    try {
      setSaving(true);
      const total = Number(ridePayForm.actualfare) || 0;
      const paid = ridePayForm.paymentstatus === 'paid' ? total : ridePayForm.paymentstatus === 'unpaid' ? 0 : Number(ridePayForm.paidamount) || 0;
      if (ridePayFiles.length > 0) {
        await evidenceService.addAttachment('VehicleRequest', ridePayTarget._id, ridePayFiles, {
          title: `Payment Confirmation — ${ridePayTarget.code}`
        });
      }
      await fleetService.requests.manageRidePayment(ridePayTarget._id, {
        actualfare: total,
        paidamount: paid,
        paymentstatus: ridePayForm.paymentstatus,
        paymentdate: ridePayForm.paymentdate || undefined,
        notes: ridePayForm.notes
      });
      setRidePayTarget(null);
      setRidePayFiles([]);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save ride payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black text-slate-900 dark:text-white">{t('fleet.requests.title')}</h1>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? t('fleet.requests.adminSub')
              : t('fleet.requests.employeeSub')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] text-xs font-black cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t('fleet.requests.newBtn')}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238]/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr className="text-left">
                <th className="py-3 px-4">{t('fleet.common.code')}</th>
                {isAdmin && <th className="py-3 px-3">{t('fleet.requests.requester')}</th>}
                <th className="py-3 px-3">{t('fleet.requests.typePriority')}</th>
                <th className="py-3 px-3">{t('fleet.common.purpose')}</th>
                <th className="py-3 px-3">{t('fleet.common.route')}</th>
                <th className="py-3 px-3">{t('fleet.requests.travelDate')}</th>
                <th className="py-3 px-3">{t('fleet.requests.assigned')}</th>
                <th className="py-3 px-3">{t('fleet.common.evidence')}</th>
                <th className="py-3 px-3">{t('fleet.common.status')}</th>
                <th className="py-3 px-4 text-right">{t('fleet.common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} className="py-10 text-center text-slate-500">{t('fleet.common.loading')}</td></tr>
              ) : requests.length === 0 ? (
                <tr><td colSpan={10} className="py-10 text-center text-slate-500">{t('fleet.requests.empty')}</td></tr>
              ) : (
                requests.map((req) => (
                  <tr key={req._id} className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/60 dark:hover:bg-[#152238]/40">
                    <td className="py-3 px-4 font-bold text-[#008182] dark:text-[#00ced1]">{req.code}</td>
                    {isAdmin && (
                      <td className="py-3 px-3">
                        <div className="font-semibold">{req.employee ? getEmployeeFullName(req.employee) : req.requestedByUser?.email}</div>
                        <div className="text-[10px] text-slate-500">{req.department || req.position || ''}</div>
                      </td>
                    )}
                    <td className="py-3 px-3">
                      <div className="capitalize">{req.requesttype?.replace('_', ' ')}</div>
                      <div className="text-[10px] uppercase font-bold text-slate-500">{req.priority}</div>
                    </td>
                    <td className="py-3 px-3 max-w-[200px] truncate" title={req.purpose}>{req.purpose}</td>
                    <td className="py-3 px-3 text-slate-500">
                      {req.startlocation?.name || '-'} → {req.destination?.name || '-'}
                    </td>
                    <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                      <div>{req.traveldate ? new Date(req.traveldate).toLocaleDateString() : '-'}</div>
                      {(req.departuretime || req.expectedreturntime) && (
                        <div className="text-[10px] font-semibold text-[#008182] dark:text-[#00ced1]">
                          {req.departuretime ? new Date(req.departuretime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '?'}
                          {req.expectedreturntime ? ` → ${new Date(req.expectedreturntime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {req.fulfillmenttype === 'external_ride' ? (
                        <div>
                          <div className="font-bold text-violet-600 dark:text-violet-400">{req.rideprovider || 'External Ride'}</div>
                          {req.ridedrivername && <div className="text-[10px]">Driver: {req.ridedrivername}</div>}
                          {(req.ridepaymentmethod || req.ridepaymentaccount) && (
                            <div className="text-[10px]">{req.ridepaymentmethod || ''}{req.ridepaymentaccount ? ` • ${req.ridepaymentaccount}` : ''}</div>
                          )}
                          <div className="text-[10px]">
                            Fare: {req.actualfare || req.estimatedfare || 0} ETB •{' '}
                            <span className="uppercase font-bold">{req.paymentstatus || 'unpaid'}</span>
                          </div>
                        </div>
                      ) : (
                        <>
                          {req.assignedvehicle ? `${req.assignedvehicle.name} (${req.assignedvehicle.platnumber})` : '-'}
                          {req.assigneddriver?.employee && (
                            <div className="text-[10px]">{getEmployeeFullName(req.assigneddriver.employee)}</div>
                          )}
                        </>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => setEvidenceTarget(req)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#152238] hover:bg-[#00ced1]/15 text-slate-600 dark:text-slate-300 hover:text-[#008182] dark:hover:text-[#00ced1] text-[11px] font-bold transition-colors cursor-pointer"
                        title={t('fleet.common.manageAttachments')}
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{req.evidenceCount ?? 0}</span>
                        {req.evidencePendingCount > 0 && (
                          <span className="px-1 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 text-[9px]">
                            {req.evidencePendingCount}
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${STATUS_BADGE[req.requeststatus] || ''}`}>
                        {t(`fleet.status.${req.requeststatus}`, req.requeststatus?.replace('_', ' '))}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {isAdmin && req.requeststatus === 'pending' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDecisionTarget(req);
                            setDecisionForm({ action: 'assign', assignedvehicle: '', assigneddriver: '', rideprovider: 'Ride', estimatedfare: '', rejectionreason: '', notes: '' });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] font-bold hover:bg-[#00ced1]/25 cursor-pointer"
                        >
                          <Car className="w-3.5 h-3.5 inline mr-1" />{t('fleet.common.review')}
                        </button>
                      )}
                      {req.fulfillmenttype === 'external_ride' && ['ride_approved', 'receipt_submitted'].includes(req.requeststatus) && (
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptTarget(req);
                            setReceiptFiles([]);
                            setReceiptForm({
                              actualfare: req.actualfare || req.estimatedfare || '',
                              rideprovider: req.rideprovider || 'Ride',
                              ridedrivername: req.ridedrivername || '',
                              ridepaymentmethod: ['Telebirr', 'CBE', 'CBE Birr', 'Awash Bank', 'Abyssinia Bank', 'Cash', 'Other'].includes(req.ridepaymentmethod)
                                ? req.ridepaymentmethod
                                : req.ridepaymentmethod
                                ? 'Other'
                                : 'Telebirr',
                              rideotherpaymentmethod: req.ridepaymentmethod && !['Telebirr', 'CBE', 'CBE Birr', 'Awash Bank', 'Abyssinia Bank', 'Cash', 'Other'].includes(req.ridepaymentmethod)
                                ? req.ridepaymentmethod
                                : '',
                              ridepaymentaccount: req.ridepaymentaccount || '',
                              notes: ''
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400 font-bold hover:bg-violet-500/25 cursor-pointer"
                        >
                          <UploadCloud className="w-3.5 h-3.5 inline mr-1" />{t('fleet.requests.receiptBtn')}
                        </button>
                      )}
                      {isAdmin && req.fulfillmenttype === 'external_ride' && req.paymentstatus !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRidePayTarget(req);
                            setRidePayFiles([]);
                            setRidePayForm({
                              actualfare: req.actualfare || req.estimatedfare || 0,
                              paymentstatus: req.paymentstatus || 'paid',
                              paidamount: req.paidamount || req.actualfare || req.estimatedfare || 0,
                              paymentdate: new Date().toISOString().slice(0, 10),
                              notes: req.notes || ''
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-500/25 cursor-pointer"
                        >
                          <Banknote className="w-3.5 h-3.5 inline mr-1" />{t('fleet.requests.payRideBtn')}
                        </button>
                      )}
                      {['pending', 'approved'].includes(req.requeststatus) && (
                        <button
                          type="button"
                          onClick={() => handleCancel(req._id)}
                          className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-500 font-bold hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Request Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-black">{t('fleet.requests.modalTitle')}</h2>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.requestType')}</span>
                  <select value={form.requesttype} onChange={(e) => setForm({ ...form, requesttype: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                    <option value="official_trip">Official Trip</option>
                    <option value="field_visit">Field Visit</option>
                    <option value="delivery">Delivery</option>
                    <option value="client_pickup">Client Pickup</option>
                    <option value="airport">Airport</option>
                    <option value="errand">Errand</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.priority')}</span>
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="emergency">Emergency</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">{t('fleet.common.purpose')} *</span>
                <input required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" placeholder="Client meeting at Bole" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.startLocation')}</span>
                  <input value={form.startLocationName} onChange={(e) => setForm({ ...form, startLocationName: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" placeholder="HQ Office" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.common.destination')} *</span>
                  <input required value={form.destinationName} onChange={(e) => setForm({ ...form, destinationName: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" placeholder="Bole Medhanialem" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.travelDate')} *</span>
                  <input type="date" required value={form.traveldate} onChange={(e) => setForm({ ...form, traveldate: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.passengers')}</span>
                  <input type="number" min={1} value={form.passengercount} onChange={(e) => setForm({ ...form, passengercount: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.departureTime')} *</span>
                  <input type="time" required value={form.departuretime} onChange={(e) => setForm({ ...form, departuretime: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.expectedReturnTime')}</span>
                  <input type="time" value={form.expectedreturntime} onChange={(e) => setForm({ ...form, expectedreturntime: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">{t('fleet.requests.specialInstructions')}</span>
                <textarea rows={2} value={form.specialinstructions} onChange={(e) => setForm({ ...form, specialinstructions: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">{t('fleet.common.cancel')}</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] font-black cursor-pointer">
                  {saving ? t('fleet.requests.submitting') : t('fleet.requests.submitBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CAO Review Modal */}
      {decisionTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-black">{t('fleet.requests.reviewTitle')} {decisionTarget.code}</h2>
              <button type="button" onClick={() => setDecisionTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleDecision} className="space-y-3 text-xs">
              <label className="block">
                <span className="font-bold text-slate-500">{t('fleet.requests.decision')}</span>
                <select value={decisionForm.action} onChange={(e) => setDecisionForm({ ...decisionForm, action: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                  <option value="assign">{t('fleet.requests.decisionAssign')}</option>
                  <option value="external_ride">{t('fleet.requests.decisionExternalRide')}</option>
                  <option value="approve">{t('fleet.requests.decisionApprove')}</option>
                  <option value="reject">{t('fleet.requests.decisionReject')}</option>
                </select>
              </label>
              {decisionForm.action === 'external_ride' && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-bold text-slate-500">Ride Provider</span>
                    <input value={decisionForm.rideprovider} onChange={(e) => setDecisionForm({ ...decisionForm, rideprovider: e.target.value })} placeholder="Ride / Feres / Taxi" className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-500">Est. Fare (ETB)</span>
                    <input type="number" min={0} step="any" value={decisionForm.estimatedfare} onChange={(e) => setDecisionForm({ ...decisionForm, estimatedfare: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                  </label>
                </div>
              )}
              {decisionForm.action === 'assign' && (
                <>
                  <label className="block">
                    <span className="font-bold text-slate-500">Vehicle *</span>
                    <select required value={decisionForm.assignedvehicle} onChange={(e) => setDecisionForm({ ...decisionForm, assignedvehicle: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                      <option value="">Select available vehicle...</option>
                      {vehicles.map((v) => {
                        const busy = ['assigned', 'in_trip', 'maintenance', 'inactive', 'retired'].includes(v.status);
                        return (
                          <option key={v._id} value={v._id} disabled={busy}>
                            {v.code} - {v.name} ({v.platnumber}) [{busy ? `BUSY: ${v.status}` : 'available'}]
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-500">Driver *</span>
                    <select required value={decisionForm.assigneddriver} onChange={(e) => setDecisionForm({ ...decisionForm, assigneddriver: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                      <option value="">Select available driver...</option>
                      {drivers.map((d) => {
                        const busy = d.driverstatus !== 'active' || d.availabilitystatus !== 'available';
                        return (
                          <option key={d._id} value={d._id} disabled={busy}>
                            {d.code} - {getEmployeeFullName(d.employee)} [{busy ? `UNAVAILABLE: ${d.availabilitystatus}` : 'available'}]
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </>
              )}
              {decisionForm.action === 'reject' && (
                <label className="block">
                  <span className="font-bold text-slate-500">Rejection Reason *</span>
                  <textarea required rows={2} value={decisionForm.rejectionreason} onChange={(e) => setDecisionForm({ ...decisionForm, rejectionreason: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              )}
              <label className="block">
                <span className="font-bold text-slate-500">Notes</span>
                <textarea rows={2} value={decisionForm.notes} onChange={(e) => setDecisionForm({ ...decisionForm, notes: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setDecisionTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] font-black cursor-pointer">
                  <Check className="w-3.5 h-3.5" />{saving ? 'Saving...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {receiptTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-black">{t('fleet.requests.receiptTitle')} — {receiptTarget.code}</h2>
              <button type="button" onClick={() => setReceiptTarget(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmitReceipt} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">Ride Provider</span>
                  <input value={receiptForm.rideprovider} onChange={(e) => setReceiptForm({ ...receiptForm, rideprovider: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">Actual Fare (ETB) *</span>
                  <input type="number" min={0} step="any" required value={receiptForm.actualfare} onChange={(e) => setReceiptForm({ ...receiptForm, actualfare: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">{t('fleet.requests.rideDriverName')} *</span>
                <input required placeholder="e.g. Abebe Kebede" value={receiptForm.ridedrivername} onChange={(e) => setReceiptForm({ ...receiptForm, ridedrivername: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.paymentMethod')} *</span>
                  <select required value={receiptForm.ridepaymentmethod} onChange={(e) => setReceiptForm({ ...receiptForm, ridepaymentmethod: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                    <option value="Telebirr">Telebirr</option>
                    <option value="CBE">CBE</option>
                    <option value="CBE Birr">CBE Birr</option>
                    <option value="Awash Bank">Awash Bank</option>
                    <option value="Abyssinia Bank">Abyssinia Bank</option>
                    <option value="Cash">Cash</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.requests.accountPhone')} *</span>
                  <input required placeholder="09... or account #" value={receiptForm.ridepaymentaccount} onChange={(e) => setReceiptForm({ ...receiptForm, ridepaymentaccount: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              </div>
              {receiptForm.ridepaymentmethod === 'Other' && (
                <label className="block">
                  <span className="font-bold text-slate-500">Specify Payment Method *</span>
                  <input required placeholder="Bank or wallet name" value={receiptForm.rideotherpaymentmethod} onChange={(e) => setReceiptForm({ ...receiptForm, rideotherpaymentmethod: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-[#00ced1]/60" />
                </label>
              )}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]/70 border border-dashed border-[#00ced1]/50 space-y-2">
                <div className="font-bold text-[#008182] dark:text-[#00ced1] flex items-center gap-1.5">
                  <UploadCloud className="w-4 h-4" />{t('fleet.requests.uploadReceipt')}
                </div>
                <input
                  type="file"
                  multiple
                  onChange={(e) => {
                    const inc = Array.from(e.target.files || []);
                    if (inc.length) setReceiptFiles((prev) => [...prev, ...inc]);
                    e.target.value = '';
                  }}
                  className="w-full text-[11px]"
                />
                {receiptFiles.length > 0 && (
                  <div className="text-[10px] text-slate-500">{receiptFiles.length} file(s) ready: {receiptFiles.map((f) => f.name).join(', ')}</div>
                )}
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">Notes</span>
                <textarea rows={2} value={receiptForm.notes} onChange={(e) => setReceiptForm({ ...receiptForm, notes: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReceiptTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer">
                  {saving ? 'Submitting...' : 'Submit for Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {ridePayTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-black flex items-center gap-2"><Banknote className="w-5 h-5 text-emerald-500" />{t('fleet.requests.payRideTitle')} — {ridePayTarget.code}</h2>
              <button type="button" onClick={() => setRidePayTarget(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveRidePayment} className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 space-y-1">
                <div><span className="font-bold text-slate-500">{t('fleet.requests.rideDriverLabel')}:</span> <span className="font-bold">{ridePayTarget.ridedrivername || '-'}</span></div>
                <div><span className="font-bold text-slate-500">{t('fleet.requests.paymentMethod')}:</span> {ridePayTarget.ridepaymentmethod || '-'}</div>
                <div><span className="font-bold text-slate-500">{t('fleet.requests.accountPhone')}:</span> <span className="font-mono font-bold">{ridePayTarget.ridepaymentaccount || '-'}</span></div>
                <button
                  type="button"
                  onClick={() => setEvidenceTarget(ridePayTarget)}
                  className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] font-bold hover:bg-[#00ced1]/25 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />{t('fleet.requests.viewReceipt')} ({ridePayTarget.evidenceCount ?? 0})
                </button>
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">Confirmed Actual Fare (ETB)</span>
                <input type="number" min={0} step="any" required value={ridePayForm.actualfare} onChange={(e) => setRidePayForm({ ...ridePayForm, actualfare: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <label className="block">
                <span className="font-bold text-slate-500">Payment Status</span>
                <select
                  value={ridePayForm.paymentstatus}
                  onChange={(e) => {
                    const next = e.target.value;
                    setRidePayForm((prev) => ({ ...prev, paymentstatus: next, paidamount: next === 'paid' ? prev.actualfare : next === 'unpaid' ? 0 : prev.paidamount }));
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid (Completes Request)</option>
                </select>
              </label>
              {ridePayForm.paymentstatus === 'partial' && (
                <label className="block">
                  <span className="font-bold text-slate-500">Paid Amount (ETB)</span>
                  <input type="number" min={0} step="any" required value={ridePayForm.paidamount} onChange={(e) => setRidePayForm({ ...ridePayForm, paidamount: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              )}
              <label className="block">
                <span className="font-bold text-slate-500">Payment Date</span>
                <input type="date" value={ridePayForm.paymentdate} onChange={(e) => setRidePayForm({ ...ridePayForm, paymentdate: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]/70 border border-dashed border-emerald-500/50 space-y-2">
                <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <UploadCloud className="w-4 h-4" />{t('fleet.requests.uploadPaymentConfirm')}
                </div>
                <input
                  type="file"
                  multiple
                  onChange={(e) => {
                    const inc = Array.from(e.target.files || []);
                    if (inc.length) setRidePayFiles((prev) => [...prev, ...inc]);
                    e.target.value = '';
                  }}
                  className="w-full text-[11px]"
                />
                {ridePayFiles.length > 0 && (
                  <div className="text-[10px] text-slate-500">{ridePayFiles.length} file(s) ready: {ridePayFiles.map((f) => f.name).join(', ')}</div>
                )}
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">Notes</span>
                <textarea rows={2} value={ridePayForm.notes} onChange={(e) => setRidePayForm({ ...ridePayForm, notes: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRidePayTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black cursor-pointer">
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {evidenceTarget && (
        <EvidenceDrawer
          isOpen={Boolean(evidenceTarget)}
          onClose={() => {
            setEvidenceTarget(null);
            load();
          }}
          entityType="VehicleRequest"
          entityId={evidenceTarget._id}
          entityTitle={`Vehicle Request — ${evidenceTarget.code}`}
        />
      )}
    </div>
  );
}
