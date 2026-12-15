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
    <div className="flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#070b12] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <div className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800/90 bg-white/95 dark:bg-[#0e1626]/95 backdrop-blur-md z-20 relative">
        <div className="w-full relative flex items-center">
          {canScrollLeft && (
            <div className="absolute left-0 inset-y-0 z-10 flex items-center pl-2 pr-6 bg-gradient-to-r from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount(-1)}
                aria-label="Scroll navigation left"
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md hover:border-[#00ced1] transition-colors cursor-pointer"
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
              {MARKETING_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                        isActive
                          ? 'bg-[#00ced1] text-[#020617] shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(`marketing.nav.${item.key}`, item.label)}</span>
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
                aria-label="Scroll navigation right"
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md hover:border-[#00ced1] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-[#00ced1]" />
              </button>
            </div>
          )}
        </div>
      </div>

      <main className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden px-3 sm:px-6 lg:px-8 py-5 sm:py-7">
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
