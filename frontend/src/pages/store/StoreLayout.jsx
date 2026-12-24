import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Boxes,
  Layers,
  ClipboardCheck,
  Send,
  RotateCcw,
  PackageCheck,
  Activity,
  SlidersHorizontal,
  Warehouse,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  FileSpreadsheet,
  Settings,
  Megaphone
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, STORE_ADMIN_ROLES, STORE_MARKETING_ROLES } from '../../utils/rbac';

export const STORE_NAV_ITEMS = [
  { key: 'overview', to: '/store', end: true, label: 'Overview', amLabel: 'አጠቃላይ እይታ', icon: LayoutDashboard, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'items', to: '/store/items', label: 'Stock Catalog', amLabel: 'የዕቃዎች ዝርዝር', icon: Boxes, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'marketingStock', to: '/store/marketing-stock', label: 'Marketing Stock', amLabel: 'የማርኬቲንግ ዕቃዎች', icon: Megaphone, allowedRoles: STORE_MARKETING_ROLES },
  { key: 'balances', to: '/store/balances', label: 'Stock Balances', amLabel: 'የመጋዘን ቀሪ ሂሳብ', icon: Layers, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'requests', to: '/store/requests', label: 'Staff Requisitions', amLabel: 'የሰራተኞች መጠየቂያ', icon: ClipboardCheck },
  { key: 'purchaseRequests', to: '/store/purchase-requests', label: 'Purchase Requests (PR)', amLabel: 'የግዥ ጥያቄዎች (PR)', icon: ShoppingCart, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'siv', to: '/store/siv', label: 'Store Issue (SIV)', amLabel: 'የዕቃ ወጪ ቫውቸር', icon: Send, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'returns', to: '/store/returns', label: 'Staff Returns', amLabel: 'የሰራተኞች ተመላሽ', icon: RotateCcw, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'grvReceipts', to: '/store/grv-receipts', label: 'Inspect GRVs', amLabel: 'ገቢ እቃ ፍተሻና ማረጋገጫ', icon: PackageCheck, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'movements', to: '/store/movements', label: 'Movement Ledger', amLabel: 'የእንቅስቃሴ መዝገብ', icon: Activity, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'operations', to: '/store/operations', label: 'Stock Operations', amLabel: 'ማስተካከያና ዝውውር', icon: SlidersHorizontal, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'warehouses', to: '/store/warehouses', label: 'Warehouses', amLabel: 'መጋዘኖችና መደርደሪያ', icon: Warehouse, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'plans', to: '/store/plans', label: 'Plans', amLabel: 'እቅዶች', icon: FileSpreadsheet, allowedRoles: STORE_ADMIN_ROLES },
  { key: 'settings', to: '/store/settings', label: 'Setting', amLabel: 'ቅንብሮች (Setting)', icon: Settings, allowedRoles: STORE_ADMIN_ROLES }
];

export default function StoreLayout() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const location = useLocation();
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const visibleNavItems = STORE_NAV_ITEMS.filter(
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
      {/* Store Navigation Bar */}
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

      {/* Main Outlet for Store Sub-pages */}
      <div className="flex-1 min-h-0 w-full overflow-y-auto">
        <Outlet />
      </div>
    </div>
  );
}
