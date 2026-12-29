import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Car,
  Users,
  ClipboardList,
  Route,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Bell,
  Plus,
  Truck,
  Fuel,
  Receipt
} from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import { getEmployeeFullName } from '../../utils/rbac';

const STATUS_COLORS = {
  pending: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  assigned: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
  in_progress: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  scheduled: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
  completed: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  cancelled: 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
};

function StatCard({ label, value, icon: Icon, accent = 'text-[#00ced1]', to }) {
  const content = (
    <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 hover:border-[#00ced1]/60 transition-all flex items-center justify-between gap-3 shadow-xs">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{value ?? 0}</p>
      </div>
      <div className={`w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#152238] flex items-center justify-center ${accent}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
  return to ? <Link to={to}>{content}</Link> : content;
}

export default function FleetDashboard() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [scope, setScope] = useState('employee');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fleetService
      .dashboard()
      .then((res) => {
        setScope(res.roleScope || 'employee');
        setData(res.data);
      })
      .catch((err) => setError(err.response?.data?.message || t('fleet.dashboard.loadError')))
      .finally(() => setLoading(false));
  }, [t]);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">{t('fleet.dashboard.loading')}</div>;
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-sm">
        {error}
      </div>
    );
  }

  const stats = data?.stats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="w-6 h-6 text-[#00ced1]" />
            {scope === 'admin'
              ? t('fleet.dashboard.adminTitle')
              : scope === 'driver'
              ? t('fleet.dashboard.driverTitle')
              : t('fleet.dashboard.employeeTitle')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {scope === 'admin'
              ? t('fleet.dashboard.adminSub')
              : scope === 'driver'
              ? t('fleet.dashboard.driverSub')
              : t('fleet.dashboard.employeeSub')}
          </p>
        </div>
        <Link
          to="/logistics/requests"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] text-xs font-black transition-all"
        >
          <Plus className="w-4 h-4" />
          {t('fleet.dashboard.requestVehicle')}
        </Link>
      </div>

      {scope === 'admin' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label={t('fleet.dashboard.totalVehicles')} value={stats.totalVehicles} icon={Car} to="/logistics/vehicles" />
          <StatCard label={t('fleet.dashboard.availableVehicles')} value={stats.availableVehicles} icon={Car} accent="text-emerald-500" to="/logistics/vehicles" />
          <StatCard label={t('fleet.dashboard.activeDrivers')} value={stats.totalDrivers} icon={Users} to="/logistics/drivers" />
          <StatCard label={t('fleet.dashboard.pendingRequests')} value={stats.pendingRequests} icon={ClipboardList} accent="text-amber-500" to="/logistics/requests" />
          <StatCard label={t('fleet.dashboard.activeTrips')} value={stats.activeTrips} icon={Route} accent="text-blue-500" to="/logistics/trips" />
          <StatCard label={t('fleet.dashboard.pendingApprovals')} value={stats.pendingApprovals} icon={CheckCircle2} accent="text-amber-500" to="/logistics/approvals" />
          <StatCard label={t('fleet.dashboard.openIncidents')} value={stats.openIncidents} icon={AlertTriangle} accent="text-rose-500" to="/logistics/incidents" />
          <StatCard label={t('fleet.dashboard.expiringInsurance')} value={stats.expiringInsurances} icon={ShieldCheck} accent="text-orange-500" to="/logistics/insurance" />
        </div>
      )}

      {scope === 'driver' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label={t('fleet.dashboard.activeTrips')} value={stats.activeTrips} icon={Route} to="/logistics/trips" />
            <StatCard label={t('fleet.dashboard.completedTrips')} value={stats.completedTrips} icon={CheckCircle2} accent="text-emerald-500" to="/logistics/trips" />
            <StatCard label={t('fleet.dashboard.pendingExpenses')} value={stats.myExpensesPending} icon={Receipt} accent="text-amber-500" to="/logistics/expenses" />
            <StatCard label={t('fleet.dashboard.fuelLogs')} value={stats.myFuelLogs} icon={Fuel} to="/logistics/fuel" />
          </div>
          {data?.assignedVehicles?.length > 0 && (
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800">
              <h2 className="text-sm font-black mb-3">{t('fleet.dashboard.assignedVehicles')}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {data.assignedVehicles.map((v) => (
                  <div key={v._id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/60 dark:border-slate-700/60">
                    <div className="font-bold text-sm">{v.name} ({v.platnumber})</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {v.code} • {v.type} • {v.currentmileage ?? 0} km • {t('fleet.dashboard.fuel')}: {v.currentfuellevel ?? 0}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {scope === 'employee' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label={t('fleet.dashboard.totalRequests')} value={stats.totalRequests} icon={ClipboardList} to="/logistics/requests" />
          <StatCard label={t('fleet.dashboard.pending')} value={stats.pendingRequests} icon={Bell} accent="text-amber-500" to="/logistics/requests" />
          <StatCard label={t('fleet.dashboard.approvedActive')} value={stats.approvedRequests} icon={CheckCircle2} accent="text-emerald-500" to="/logistics/requests" />
          <StatCard label={t('fleet.dashboard.myTrips')} value={stats.myTrips} icon={Route} accent="text-blue-500" to="/logistics/trips" />
        </div>
      )}

      {(data?.recentRequests?.length > 0 || data?.upcomingTrips?.length > 0) && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800">
          <h2 className="text-sm font-black mb-3">
            {scope === 'driver' ? t('fleet.dashboard.upcomingTrips') : t('fleet.dashboard.recentRequests')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-3">{t('fleet.common.code')}</th>
                  <th className="py-2 pr-3">{t('fleet.common.dateTime')}</th>
                  <th className="py-2 pr-3">{t('fleet.common.peopleGoing')}</th>
                  <th className="py-2 pr-3">{t('fleet.common.purpose')}</th>
                  <th className="py-2 pr-3">{t('fleet.common.destination')}</th>
                  <th className="py-2 pr-3">{t('fleet.common.vehicleDriver')}</th>
                  <th className="py-2">{t('fleet.common.status')}</th>
                </tr>
              </thead>
              <tbody>
                {(scope === 'driver' ? data.upcomingTrips : data.recentRequests).map((item) => {
                  const st = item.tripstatus || item.requeststatus;
                  const veh = item.vehicle || item.assignedvehicle;
                  const drv = item.driver || item.assigneddriver;
                  const depTime = item.planneddeparturetime || item.departuretime || item.request?.departuretime || item.traveldate || item.request?.traveldate;
                  const arrTime = item.plannedarrivaltime || item.expectedreturntime || item.request?.expectedreturntime;
                  const people = item.employees?.length
                    ? item.employees.map((e) => getEmployeeFullName(e)).join(', ')
                    : item.employee
                    ? getEmployeeFullName(item.employee)
                    : item.requestedByUser?.email || '-';
                  return (
                    <tr key={item._id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-2.5 pr-3 font-bold text-[#008182] dark:text-[#00ced1]">{item.code}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div>{depTime ? new Date(depTime).toLocaleDateString() : '-'}</div>
                        {(depTime || arrTime) && (
                          <div className="text-[10px] font-bold text-[#008182] dark:text-[#00ced1]">
                            {depTime ? new Date(depTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '?'}
                            {arrTime ? ` → ${new Date(arrTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-medium">{people}</td>
                      <td className="py-2.5 pr-3 font-medium">{item.purpose}</td>
                      <td className="py-2.5 pr-3 text-slate-500">{item.destination?.name || item.destination?.address || '-'}</td>
                      <td className="py-2.5 pr-3 text-slate-500">
                        {veh ? `${veh.name} (${veh.platnumber})` : t('fleet.dashboard.unassigned')}
                        {drv?.employee ? ` • ${getEmployeeFullName(drv.employee)}` : ''}
                      </td>
                      <td className="py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${STATUS_COLORS[st] || 'bg-slate-500/15 text-slate-500'}`}>
                          {t(`fleet.status.${st}`, st?.replace('_', ' '))}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
