import { useEffect, useState, useCallback } from 'react';
import { Plus, X, Check, Ban, Car, Paperclip } from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import { useAuth } from '../../context/AuthContext';
import { canManageFleet, getEmployeeFullName } from '../../utils/rbac';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const STATUS_BADGE = {
  pending: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  assigned: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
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
  const [decisionForm, setDecisionForm] = useState({
    action: 'assign',
    assignedvehicle: '',
    assigneddriver: '',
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
      await fleetService.requests.create({
        requesttype: form.requesttype,
        purpose: form.purpose,
        description: form.description,
        startlocation: { name: form.startLocationName },
        destination: { name: form.destinationName },
        traveldate: form.traveldate,
        departuretime: form.departuretime || undefined,
        expectedreturntime: form.expectedreturntime || undefined,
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black text-slate-900 dark:text-white">Employee Vehicle Requests</h1>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? 'Review all employee requests, approve/reject, and assign a vehicle & driver (auto-creates a trip).'
              : 'Submit a vehicle request and track approval & driver assignment status.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] text-xs font-black cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Vehicle Request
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
                <th className="py-3 px-4">Code</th>
                {isAdmin && <th className="py-3 px-3">Requester</th>}
                <th className="py-3 px-3">Type / Priority</th>
                <th className="py-3 px-3">Purpose</th>
                <th className="py-3 px-3">Route</th>
                <th className="py-3 px-3">Travel Date</th>
                <th className="py-3 px-3">Assigned</th>
                <th className="py-3 px-3">Evidence</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="py-10 text-center text-slate-500">Loading...</td></tr>
              ) : requests.length === 0 ? (
                <tr><td colSpan={9} className="py-10 text-center text-slate-500">No vehicle requests found.</td></tr>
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
                    <td className="py-3 px-3 text-slate-500">
                      {req.traveldate ? new Date(req.traveldate).toLocaleDateString() : '-'}
                    </td>
                    <td className="py-3 px-3 text-slate-500">
                      {req.assignedvehicle ? `${req.assignedvehicle.name} (${req.assignedvehicle.platnumber})` : '-'}
                      {req.assigneddriver?.employee && (
                        <div className="text-[10px]">{getEmployeeFullName(req.assigneddriver.employee)}</div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => setEvidenceTarget(req)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#152238] hover:bg-[#00ced1]/15 text-slate-600 dark:text-slate-300 hover:text-[#008182] dark:hover:text-[#00ced1] text-[11px] font-bold transition-colors cursor-pointer"
                        title="Manage attachments (Evidence)"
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
                        {req.requeststatus?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {isAdmin && req.requeststatus === 'pending' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDecisionTarget(req);
                            setDecisionForm({ action: 'assign', assignedvehicle: '', assigneddriver: '', rejectionreason: '', notes: '' });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] font-bold hover:bg-[#00ced1]/25 cursor-pointer"
                        >
                          <Car className="w-3.5 h-3.5 inline mr-1" />Review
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
              <h2 className="text-base font-black">Request a Vehicle</h2>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">Request Type</span>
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
                  <span className="font-bold text-slate-500">Priority</span>
                  <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="emergency">Emergency</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">Purpose *</span>
                <input required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" placeholder="Client meeting at Bole" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">Start Location</span>
                  <input value={form.startLocationName} onChange={(e) => setForm({ ...form, startLocationName: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" placeholder="HQ Office" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">Destination *</span>
                  <input required value={form.destinationName} onChange={(e) => setForm({ ...form, destinationName: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" placeholder="Bole Medhanialem" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">Travel Date *</span>
                  <input type="date" required value={form.traveldate} onChange={(e) => setForm({ ...form, traveldate: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">Passengers</span>
                  <input type="number" min={1} value={form.passengercount} onChange={(e) => setForm({ ...form, passengercount: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              </div>
              <label className="block">
                <span className="font-bold text-slate-500">Special Instructions</span>
                <textarea rows={2} value={form.specialinstructions} onChange={(e) => setForm({ ...form, specialinstructions: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] font-black cursor-pointer">
                  {saving ? 'Submitting...' : 'Submit Request'}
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
              <h2 className="text-base font-black">Review {decisionTarget.code}</h2>
              <button type="button" onClick={() => setDecisionTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleDecision} className="space-y-3 text-xs">
              <label className="block">
                <span className="font-bold text-slate-500">Decision</span>
                <select value={decisionForm.action} onChange={(e) => setDecisionForm({ ...decisionForm, action: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                  <option value="assign">Approve & Assign Vehicle/Driver (+ Create Trip)</option>
                  <option value="approve">Approve Only</option>
                  <option value="reject">Reject Request</option>
                </select>
              </label>
              {decisionForm.action === 'assign' && (
                <>
                  <label className="block">
                    <span className="font-bold text-slate-500">Vehicle *</span>
                    <select required value={decisionForm.assignedvehicle} onChange={(e) => setDecisionForm({ ...decisionForm, assignedvehicle: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                      <option value="">Select vehicle...</option>
                      {vehicles.map((v) => (
                        <option key={v._id} value={v._id}>{v.code} - {v.name} ({v.platnumber}) [{v.status}]</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-500">Driver *</span>
                    <select required value={decisionForm.assigneddriver} onChange={(e) => setDecisionForm({ ...decisionForm, assigneddriver: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                      <option value="">Select driver...</option>
                      {drivers.map((d) => (
                        <option key={d._id} value={d._id}>{d.code} - {getEmployeeFullName(d.employee)} [{d.availabilitystatus}]</option>
                      ))}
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
