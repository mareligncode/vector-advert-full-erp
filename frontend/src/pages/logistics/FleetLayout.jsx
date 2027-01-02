import { useRef, useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Car,
  Users,
  KeyRound,
  FileSignature,
  ClipboardList,
  Route,
  Receipt,
  Fuel,
  AlertOctagon,
  PackageCheck,
  PlaneLanding,
  ShieldCheck,
  Wrench,
  ClipboardCheck,
  AlertTriangle,
  CheckCircle2,
  Bell,
  History,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { canManageFleet, canAccessDriverOps } from '../../utils/rbac';

const ALL_TABS = [
  { to: '/logistics', end: true, key: 'overview', label: 'Overview', icon: LayoutDashboard, scope: 'all' },
  { to: '/logistics/requests', key: 'requests', label: 'Vehicle Requests', icon: ClipboardList, scope: 'all' },
  { to: '/logistics/trips', key: 'trips', label: 'Trips', icon: Route, scope: 'all' },
  { to: '/logistics/vehicles', key: 'vehicles', label: 'Vehicles', icon: Car, scope: 'driver' },
  { to: '/logistics/drivers', key: 'drivers', label: 'Drivers', icon: Users, scope: 'admin' },
  { to: '/logistics/assignments', key: 'assignments', label: 'Assignments', icon: KeyRound, scope: 'driver' },
  { to: '/logistics/rentals', key: 'rentals', label: 'Rentals', icon: FileSignature, scope: 'admin' },
  { to: '/logistics/expenses', key: 'expenses', label: 'Expenses', icon: Receipt, scope: 'driver' },
  { to: '/logistics/fuel', key: 'fuel', label: 'Fuel & Charging', icon: Fuel, scope: 'driver' },
  { to: '/logistics/deliveries', key: 'deliveries', label: 'Deliveries', icon: PackageCheck, scope: 'driver' },
  { to: '/logistics/import-pickups', key: 'importPickups', label: 'Import Pickups', icon: PlaneLanding, scope: 'driver' },
  { to: '/logistics/inspections', key: 'inspections', label: 'Inspections', icon: ClipboardCheck, scope: 'driver' },
  { to: '/logistics/maintenance', key: 'maintenance', label: 'Maintenance', icon: Wrench, scope: 'driver' },
  { to: '/logistics/incidents', key: 'incidents', label: 'Incidents', icon: AlertTriangle, scope: 'driver' },
  { to: '/logistics/penalties', key: 'penalties', label: 'Penalties', icon: AlertOctagon, scope: 'driver' },
  { to: '/logistics/insurance', key: 'insurance', label: 'Insurance', icon: ShieldCheck, scope: 'admin' },
  { to: '/logistics/approvals', key: 'approvals', label: 'Approvals', icon: CheckCircle2, scope: 'admin' },
  { to: '/logistics/reminders', key: 'reminders', label: 'Reminders', icon: Bell, scope: 'all' },
  { to: '/logistics/audit-logs', key: 'auditLogs', label: 'Audit Logs', icon: History, scope: 'admin' }
];

export default function FleetLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const isAdmin = canManageFleet(user);
  const isDriverOrAdmin = canAccessDriverOps(user);

  const navItems = ALL_TABS.filter((item) => {
    if (item.scope === 'admin') return isAdmin;
    if (item.scope === 'driver') return isDriverOrAdmin;
    return true;
  });

  const checkScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [checkScroll, navItems.length]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeEl = el.querySelector('a[aria-current="page"]');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
    checkScroll();
  }, [location.pathname, checkScroll]);

  const scrollByAmount = (dir) => {
    scrollContainerRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#070b12] text-slate-800 dark:text-slate-100">
      <div className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800/90 bg-white/95 dark:bg-[#0e1626]/95 backdrop-blur-md z-20 relative">
        <div className="w-full relative flex items-center">
          {canScrollLeft && (
            <div className="absolute left-0 inset-y-0 z-10 flex items-center pl-2 pr-6 bg-gradient-to-r from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount(-1)}
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md hover:border-[#00ced1] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 text-[#00ced1]" />
              </button>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            className="w-full overflow-x-auto no-scrollbar scroll-smooth"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            <nav className="flex items-center gap-1 sm:gap-1.5 py-2.5 px-3 sm:px-6 lg:px-8 min-w-max">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                        isActive
                          ? 'bg-[#00ced1] text-[#020617] shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#152238] hover:text-[#00ced1]'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(`fleet.nav.${item.key}`, item.label)}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {canScrollRight && (
            <div className="absolute right-0 inset-y-0 z-10 flex items-center pr-2 pl-6 bg-gradient-to-l from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount(1)}
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md hover:border-[#00ced1] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-[#00ced1]" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 lg:px-8 py-5">
        <Outlet />
      </div>
    </div>
  );
}
