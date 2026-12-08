import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  FileCheck2,
  UserCheck,
  Scale,
  ShoppingBag,
  Truck,
  Gavel,
  Users2,
  CreditCard,
  Navigation,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole } from '../../utils/rbac';

export const PURCHASER_NAV_ITEMS = [
  { key: 'overview', to: '/purchaser', end: true, label: 'Overview', amLabel: 'አጠቃላይ እይታ', icon: LayoutDashboard },
  { key: 'requests', to: '/purchaser/requests', label: 'Purchase Requests (PR)', amLabel: 'የግዥ ጥያቄዎች (PR)', icon: FileCheck2 },
  { key: 'comparisons', to: '/purchaser/comparisons', label: 'Quotation Comparisons', amLabel: 'የዋጋ ማወዳደሪያ (Proforma)', icon: Scale },
  { key: 'orders', to: '/purchaser/orders', label: 'Purchase Orders (PO)', amLabel: 'የግዥ ትዕዛዞች (PO)', icon: ShoppingBag },
  { key: 'grv', to: '/purchaser/grv', label: 'Receive Delivery (GRV)', amLabel: 'ገቢ እቃ ቫውቸር (GRV)', icon: Truck },
  { key: 'auctions', to: '/purchaser/auctions', label: 'Auctions & Tenders', amLabel: 'ጨረታዎችና ጨረታ ግዥ', icon: Gavel },
  { key: 'suppliers', to: '/purchaser/suppliers', label: 'Suppliers & Credits', amLabel: 'አቅራቢዎችና የብድር ሂሳብ', icon: Users2 },
  { key: 'creditManagement', to: '/purchaser/credit-management', label: 'Credit Management', amLabel: 'የብድር አስተዳደር', icon: CreditCard },
  { key: 'transportCosts', to: '/purchaser/transport-costs', label: 'Transport Costs', amLabel: 'የትራንስፖርት ወጪ', icon: Navigation },
  { key: 'plans', to: '/purchaser/plans', label: 'Plans', amLabel: 'እቅዶች', icon: FileSpreadsheet }
];

export default function PurchaserLayout() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const location = useLocation();
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const visibleNavItems = PURCHASER_NAV_ITEMS.filter(
    (item) => !item.allowedRoles || hasAnyRole(user, item.allowedRoles)
  );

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
    scrollContainerRef.current?.scrollBy({ left: dir === 'left' ? -240 : 240, behavior: 'smooth' });
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#070b12] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* Purchaser Navigation Bar */}
      <div className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800/90 bg-white/95 dark:bg-[#0e1626]/95 backdrop-blur-md z-20 relative">
        <div className="w-full relative flex items-center justify-between">
          {canScrollLeft && (
            <div className="absolute left-0 inset-y-0 z-10 flex items-center pl-2 pr-6 bg-gradient-to-r from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount('left')}
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md cursor-pointer hover:bg-slate-50 dark:hover:bg-[#1c2e4a] transition-colors"
                aria-label="Scroll left"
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
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all duration-150 select-none ${
                        isActive
                          ? 'bg-gradient-to-r from-[#00ced1]/15 to-[#00ced1]/5 text-[#00ced1] border border-[#00ced1]/30 shadow-sm shadow-[#00ced1]/10 dark:shadow-none'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{isAmharic && item.amLabel ? item.amLabel : item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {canScrollRight && (
            <div className="absolute right-0 inset-y-0 z-10 flex items-center pr-2 pl-6 bg-gradient-to-l from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount('right')}
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md cursor-pointer hover:bg-slate-50 dark:hover:bg-[#1c2e4a] transition-colors"
                aria-label="Scroll right"
              >
                <ChevronRight className="w-4 h-4 text-[#00ced1]" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Outlet for Purchaser Sub-pages */}
      <div className="flex-1 min-h-0 w-full overflow-y-auto">
        <Outlet />
      </div>
    </div>
  );
}
