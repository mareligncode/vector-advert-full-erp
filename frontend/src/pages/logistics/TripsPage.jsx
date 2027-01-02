import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Play, CheckCircle2, X, Plus, Paperclip } from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import { useAuth } from '../../context/AuthContext';
import { canManageFleet, canAccessDriverOps, getEmployeeFullName } from '../../utils/rbac';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const STATUS_BADGE = {
  scheduled: 'bg-indigo-500/15 text-indigo-500',
  in_progress: 'bg-blue-500/15 text-blue-500',
  delayed: 'bg-amber-500/15 text-amber-500',
  completed: 'bg-emerald-500/15 text-emerald-500',
  cancelled: 'bg-slate-500/15 text-slate-500'
};

export default function TripsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isAdmin = canManageFleet(user);
  const canDrive = canAccessDriverOps(user);

  const [trips, setTrips] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTrip, setActiveTrip] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [statusForm, setStatusForm] = useState({ tripstatus: 'in_progress', startmileage: '', endmileage: '', endfuellevel: '', completionnotes: '' });
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ vehicle: '', driver: '', triptype: 'employee_request', purpose: '', startName: '', destName: '', planneddeparturetime: '' });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fleetService.trips.list();
      setTrips(res.data || []);
      if (isAdmin) {
        const [vRes, dRes] = await Promise.all([fleetService.vehicles.list(), fleetService.drivers.list()]);
        setVehicles(vRes.data || []);
        setDrivers(dRes.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load trips');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    try {
      await fleetService.trips.updateStatus(activeTrip._id, {
        tripstatus: statusForm.tripstatus,
        startmileage: statusForm.startmileage !== '' ? Number(statusForm.startmileage) : undefined,
        endmileage: statusForm.endmileage !== '' ? Number(statusForm.endmileage) : undefined,
        endfuellevel: statusForm.endfuellevel !== '' ? Number(statusForm.endfuellevel) : undefined,
        completionnotes: statusForm.completionnotes
      });
      setActiveTrip(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update trip');
    }
  };

  const handleCreateTrip = async (e) => {
    e.preventDefault();
    try {
      await fleetService.trips.create({
        vehicle: createForm.vehicle,
        driver: createForm.driver,
        triptype: createForm.triptype,
        purpose: createForm.purpose,
        startlocation: { name: createForm.startName },
        destination: { name: createForm.destName },
        planneddeparturetime: createForm.planneddeparturetime || undefined
      });
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create trip');
    }
  };

  const handleConfirm = async (id) => {
    try {
      await fleetService.trips.confirm(id);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to confirm trip');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black text-slate-900 dark:text-white">{t('fleet.trips.title')}</h1>
          <p className="text-xs text-slate-500">
            {isAdmin ? t('fleet.trips.adminSub') : canDrive ? t('fleet.trips.driverSub') : t('fleet.trips.employeeSub')}
          </p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] text-xs font-black cursor-pointer">
            <Plus className="w-4 h-4" />{t('fleet.trips.newBtn')}
          </button>
        )}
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
                <th className="py-3 px-3">{t('fleet.common.dateTime')}</th>
                <th className="py-3 px-3">{t('fleet.common.peopleGoing')}</th>
                <th className="py-3 px-3">{t('fleet.common.purpose')}</th>
                <th className="py-3 px-3">{t('fleet.common.route')}</th>
                <th className="py-3 px-3">{t('fleet.common.vehicle')}</th>
                <th className="py-3 px-3">{t('fleet.common.driver')}</th>
                <th className="py-3 px-3">{t('fleet.common.distance')}</th>
                <th className="py-3 px-3">{t('fleet.common.evidence')}</th>
                <th className="py-3 px-3">{t('fleet.common.status')}</th>
                <th className="py-3 px-4 text-right">{t('fleet.common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={11} className="py-10 text-center text-slate-500">{t('fleet.common.loading')}</td></tr>
              ) : trips.length === 0 ? (
                <tr><td colSpan={11} className="py-10 text-center text-slate-500">{t('fleet.trips.empty')}</td></tr>
              ) : (
                trips.map((trip) => {
                  const depTime = trip.planneddeparturetime || trip.request?.departuretime || trip.request?.traveldate;
                  const arrTime = trip.plannedarrivaltime || trip.request?.expectedreturntime;
                  const peopleNames = (trip.employees || []).map((emp) => ({
                    name: getEmployeeFullName(emp),
                    phone: emp.primaryPhone
                  }));
                  return (
                  <tr key={trip._id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-3 px-4 font-bold text-[#008182] dark:text-[#00ced1]">{trip.code}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold">
                        {depTime ? new Date(depTime).toLocaleDateString() : '-'}
                      </div>
                      {(depTime || arrTime) && (
                        <div className="text-[10px] font-bold text-[#008182] dark:text-[#00ced1]">
                          {depTime ? new Date(depTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '?'}
                          {arrTime ? ` → ${new Date(arrTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {peopleNames.length > 0 ? (
                        <div className="space-y-0.5">
                          {peopleNames.map((p, idx) => (
                            <div key={idx}>
                              <span className="font-semibold">{p.name}</span>
                              {p.phone && <span className="text-[10px] text-slate-500 ml-1">({p.phone})</span>}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-500">{trip.requestedByUser?.email || '-'}</span>
                      )}
                    </td>
                    <td className="py-3 px-3">{trip.purpose}</td>
                    <td className="py-3 px-3 text-slate-500">{trip.startlocation?.name || '-'} → {trip.destination?.name || '-'}</td>
                    <td className="py-3 px-3">{trip.vehicle ? `${trip.vehicle.name} (${trip.vehicle.platnumber})` : '-'}</td>
                    <td className="py-3 px-3">{trip.driver?.employee ? getEmployeeFullName(trip.driver.employee) : '-'}</td>
                    <td className="py-3 px-3 text-slate-500">{trip.actualdistance != null ? `${trip.actualdistance} km` : '-'}</td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => setEvidenceTarget(trip)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#152238] hover:bg-[#00ced1]/15 text-slate-600 dark:text-slate-300 hover:text-[#008182] dark:hover:text-[#00ced1] text-[11px] font-bold transition-colors cursor-pointer"
                        title="Manage attachments (Evidence)"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>{trip.evidenceCount ?? 0}</span>
                        {trip.evidencePendingCount > 0 && (
                          <span className="px-1 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 text-[9px]">
                            {trip.evidencePendingCount}
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${STATUS_BADGE[trip.tripstatus] || ''}`}>
                        {t(`fleet.status.${trip.tripstatus}`, trip.tripstatus?.replace('_', ' '))}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {canDrive && ['scheduled', 'in_progress', 'delayed'].includes(trip.tripstatus) && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTrip(trip);
                            setStatusForm({
                              tripstatus: trip.tripstatus === 'scheduled' ? 'in_progress' : 'completed',
                              startmileage: trip.startmileage ?? trip.vehicle?.currentmileage ?? '',
                              endmileage: trip.endmileage ?? '',
                              endfuellevel: trip.endfuellevel ?? '',
                              completionnotes: ''
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] font-bold cursor-pointer"
                        >
                          <Play className="w-3 h-3 inline mr-1" />{t('fleet.common.update')}
                        </button>
                      )}
                      {trip.tripstatus === 'completed' && !canDrive && (
                        <button type="button" onClick={() => handleConfirm(trip._id)} className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-bold cursor-pointer">
                          <CheckCircle2 className="w-3 h-3 inline mr-1" />{t('fleet.common.confirm')}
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

      {activeTrip && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-black">{t('fleet.trips.updateTitle')} {activeTrip.code}</h2>
              <button type="button" onClick={() => setActiveTrip(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleUpdateStatus} className="space-y-3 text-xs">
              <label className="block">
                <span className="font-bold text-slate-500">{t('fleet.common.status')}</span>
                <select value={statusForm.tripstatus} onChange={(e) => setStatusForm({ ...statusForm, tripstatus: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                  <option value="in_progress">{t('fleet.trips.startInProgress')}</option>
                  <option value="delayed">{t('fleet.trips.delayed')}</option>
                  <option value="completed">{t('fleet.trips.completeTrip')}</option>
                  {isAdmin && <option value="cancelled">{t('fleet.trips.cancelTrip')}</option>}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.trips.startMileage')}</span>
                  <input type="number" value={statusForm.startmileage} onChange={(e) => setStatusForm({ ...statusForm, startmileage: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-500">{t('fleet.trips.endMileage')}</span>
                  <input type="number" value={statusForm.endmileage} onChange={(e) => setStatusForm({ ...statusForm, endmileage: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                </label>
              </div>
              {statusForm.startmileage !== '' && statusForm.endmileage !== '' && Number(statusForm.endmileage) >= Number(statusForm.startmileage) && (
                <div className="px-3 py-2 rounded-xl bg-[#00ced1]/10 border border-[#00ced1]/30 text-[#008182] dark:text-[#00ced1] font-bold">
                  {t('fleet.common.autoDistance')}: {(Number(statusForm.endmileage) - Number(statusForm.startmileage)).toFixed(2)} km
                </div>
              )}
              <label className="block">
                <span className="font-bold text-slate-500">{t('fleet.trips.endFuelLevel')}</span>
                <input type="number" min={0} max={100} value={statusForm.endfuellevel} onChange={(e) => setStatusForm({ ...statusForm, endfuellevel: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <label className="block">
                <span className="font-bold text-slate-500">{t('fleet.common.notes')}</span>
                <textarea rows={2} value={statusForm.completionnotes} onChange={(e) => setStatusForm({ ...statusForm, completionnotes: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveTrip(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-black">{t('fleet.trips.dispatchTitle')}</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateTrip} className="space-y-3 text-xs">
              <label className="block">
                <span className="font-bold text-slate-500">Vehicle *</span>
                <select required value={createForm.vehicle} onChange={(e) => setCreateForm({ ...createForm, vehicle: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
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
                <select required value={createForm.driver} onChange={(e) => setCreateForm({ ...createForm, driver: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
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
              <label className="block">
                <span className="font-bold text-slate-500">Purpose *</span>
                <input required value={createForm.purpose} onChange={(e) => setCreateForm({ ...createForm, purpose: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Start location" value={createForm.startName} onChange={(e) => setCreateForm({ ...createForm, startName: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                <input placeholder="Destination" value={createForm.destName} onChange={(e) => setCreateForm({ ...createForm, destName: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">{t('fleet.common.cancel')}</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer">{t('fleet.trips.createBtn')}</button>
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
          entityType="Trip"
          entityId={evidenceTarget._id}
          entityTitle={`Trip — ${evidenceTarget.code}`}
        />
      )}
    </div>
  );
}
