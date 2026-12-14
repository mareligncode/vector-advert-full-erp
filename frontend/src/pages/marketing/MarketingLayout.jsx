import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Activity,
  CheckSquare,
  ClipboardCheck,
  Search,
  Lightbulb,
  Target,
  Wallet,
  Package,
  Gavel,
  Landmark,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export const MARKETING_NAV_ITEMS = [
  { key: 'overview', to: '/marketing', end: true, label: 'Overview', icon: LayoutDashboard },
  { key: 'plans', to: '/marketing/plans', label: 'Marketing Plans', icon: FileSpreadsheet },
  { key: 'activities', to: '/marketing/activities', label: 'Activities', icon: Activity },
  { key: 'approvals', to: '/marketing/approvals', label: 'Approval Requests', icon: CheckSquare },
  { key: 'reports', to: '/marketing/reports', label: 'Activity Reports', icon: ClipboardCheck },
  { key: 'research', to: '/marketing/research', label: 'Market Research', icon: Search },
  { key: 'proposals', to: '/marketing/proposals', label: 'Proposals', icon: Lightbulb },
  { key: 'kpi', to: '/marketing/kpi', label: 'KPI Tracker', icon: Target },
  { key: 'budgets', to: '/marketing/budgets', label: 'Budget Requests', icon: Wallet },
  { key: 'products', to: '/marketing/products', label: 'Product Snapshots', icon: Package },
  { key: 'tenders', to: '/marketing/tenders', label: 'Tenders', icon: Gavel },
  { key: 'cpo', to: '/marketing/cpo', label: 'CPO Records', icon: Landmark }
];

export default function MarketingLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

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
  }, [checkScroll]);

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
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 shadow-xs relative">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label="Scroll navigation left"
            className="hidden sm:flex items-center justify-center absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-lg bg-white/95 dark:bg-[#0e1626]/95 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-md hover:text-[#00ced1] hover:border-[#00ced1] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <div
          ref={scrollContainerRef}
          className="flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth"
        >
          {MARKETING_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.key}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                    isActive
                      ? 'bg-[#00ced1] text-[#020617] shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t(`marketing.nav.${item.key}`, item.label)}</span>
              </NavLink>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label="Scroll navigation right"
            className="hidden sm:flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-lg bg-white/95 dark:bg-[#0e1626]/95 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-md hover:text-[#00ced1] hover:border-[#00ced1] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="min-h-[60vh]">
        <Outlet />
      </div>
    </div>
  );
}
