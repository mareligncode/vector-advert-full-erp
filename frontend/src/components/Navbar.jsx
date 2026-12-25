import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LogOut,
  Shield,
  Menu,
  X,
  LayoutDashboard,
  PanelLeft,
  Layers,
  Bell,
  CheckCheck,
  AlarmClock,
  Send
} from 'lucide-react';
import VectorLogo from './VectorLogo';
import NotificationTestModal from './NotificationTestModal';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { useCommunication } from '../hooks/useCommunication';

export default function Navbar() {
  const { t } = useTranslation();
  const { user, isAuthenticated, logout } = useAuth();
  const { isCollapsed, toggleCollapse, toggleMobile, openMobile } = useSidebar();
  const { counts, recentNotifications, markNotificationRead, markAllNotificationsRead } =
    useCommunication();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [bellPopoverOpen, setBellPopoverOpen] = useState(false);
  const bellRef = useRef(null);

  const totalAlerts = (counts.unreadNotifications || 0) + (counts.dueReminders || 0);

  // Close mobile drawer on route navigation
  useEffect(() => {
    setMobileMenuOpen(false);
    setBellPopoverOpen(false);
  }, [location.pathname]);

  // Close on ESC key or outside click
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setBellPopoverOpen(false);
      }
    };
    const handlePointerDown = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="shrink-0 w-full z-40 backdrop-blur-md bg-white/90 dark:bg-[#070b12]/90 border-b border-slate-200/80 dark:border-slate-800 transition-colors relative">
      <div className="w-full px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand / Logo + Sidebar Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  toggleMobile();
                } else {
                  toggleCollapse();
                }
              }}
              className="p-1.5 sm:p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={isCollapsed ? t('sidebar.expandModules') : t('sidebar.collapseModules')}
              aria-label={t('sidebar.toggleModules')}
            >
              <PanelLeft className="w-5 h-5 text-[#00ced1]" />
            </button>
          )}

          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            className="flex items-center gap-2 shrink-0"
          >
            <VectorLogo size="sm" />
          </Link>
        </div>

        {/* Desktop Controls (md and up) */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              {/* Notification Bell & Communication Quick Popover */}
              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellPopoverOpen((v) => !v)}
                  className="relative p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer"
                  title="Notifications & Reminders"
                  aria-label="Notifications & Reminders"
                  aria-expanded={bellPopoverOpen}
                >
                  <Bell className="w-4 h-4 text-[#00ced1]" />
                  {totalAlerts > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                      {totalAlerts > 99 ? '99+' : totalAlerts}
                    </span>
                  )}
                </button>

                {bellPopoverOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl z-50 overflow-hidden text-xs">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="font-black text-slate-900 dark:text-white">
                        Alerts ({counts.unreadNotifications || 0} unread)
                      </span>
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead()}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00ced1] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all read</span>
                      </button>
                    </div>

                    {counts.dueReminders > 0 && (
                      <Link
                        to="/communication/reminders"
                        onClick={() => setBellPopoverOpen(false)}
                        className="px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-between font-bold hover:bg-amber-500/15"
                      >
                        <span className="flex items-center gap-1.5">
                          <AlarmClock className="w-3.5 h-3.5" />
                          {counts.dueReminders} due/overdue reminder(s)
                        </span>
                        <span className="underline">View</span>
                      </Link>
                    )}

                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                      {recentNotifications.length === 0 ? (
                        <div className="p-4 text-center text-slate-500">No recent notifications.</div>
                      ) : (
                        recentNotifications.slice(0, 5).map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={async () => {
                              if (!n.isRead) await markNotificationRead(n._id);
                              setBellPopoverOpen(false);
                              navigate(n.targetPath || '/communication/notifications');
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer ${
                              !n.isRead ? 'bg-[#00ced1]/5' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 dark:text-white truncate">
                                {n.title}
                              </span>
                              {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#00ced1] shrink-0" />}
                            </div>
                            <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>

                    <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121c2e] flex items-center justify-between gap-2">
                      <Link
                        to="/communication"
                        onClick={() => setBellPopoverOpen(false)}
                        className="font-black text-[#00ced1] hover:underline"
                      >
                        Open Communication Hub
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setBellPopoverOpen(false);
                          setNotifModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Telegram Tester</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col text-right">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-[150px]">
                  {user?.email}
                </span>
                <span className="text-[10px] text-[#00ced1] font-semibold flex items-center gap-1 justify-end">
                  <Shield className="w-2.5 h-2.5" />
                  {t(`roles.${user?.roles?.[0]}`, user?.roles?.[0] || 'Employee')}
                </span>
              </div>

              <button
                onClick={handleLogout}
                type="button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200/60 dark:border-rose-900/40 transition-all duration-200 cursor-pointer"
                title={t('nav.logout')}
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{t('nav.logout')}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <Link
                to="/login"
                className="text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-sm shadow-[#00ced1]/30 hover:brightness-95 transition-all whitespace-nowrap cursor-pointer"
                style={{ backgroundColor: '#00ced1', color: '#020617' }}
              >
                <span style={{ color: '#020617' }}>{t('nav.login')}</span>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Action Controls & Hamburger (below md) */}
        <div className="flex md:hidden items-center gap-1.5">
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => navigate('/communication/notifications')}
              className="relative p-2 rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-[#00ced1]" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                  {totalAlerts > 99 ? '99+' : totalAlerts}
                </span>
              )}
            </button>
          )}

          {/* Hamburger Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40 transition-all cursor-pointer"
            aria-label={t('nav.toggleMenu')}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5 text-[#00ced1]" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden absolute top-full left-0 w-full border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0e1626] shadow-xl animate-in fade-in slide-in-from-top-2 duration-200 z-50">
          <div className="px-4 py-4 space-y-4 max-w-lg mx-auto max-h-[calc(100vh-4rem)] overflow-y-auto">
            {isAuthenticated ? (
              <>
                {/* User Info Card in Drawer */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] flex items-center justify-center shrink-0 font-black text-sm">
                      {user?.email?.charAt(0).toUpperCase() || 'U'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user?.email}
                      </p>
                      <span className="text-[10px] text-[#00ced1] font-semibold flex items-center gap-1">
                        <Shield className="w-2.5 h-2.5" />
                        {t(`roles.${user?.roles?.[0]}`, user?.roles?.[0] || 'Employee')}
                      </span>
                    </div>
                  </div>

                  <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800">
                    {t('nav.activeStatus')}
                  </span>
                </div>

                {/* ERP Modules Quick Opener */}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openMobile();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 bg-[#00ced1]/10 hover:bg-[#00ced1]/20 border border-[#00ced1]/30 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Layers className="w-4 h-4 text-[#00ced1]" />
                    <span>{t('nav.viewModules')}</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00ced1] text-[#020617]">
                    {t('nav.modulesCountBadge')}
                  </span>
                </button>

                {/* Navigation Links */}
                <div className="space-y-1.5">
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-[#00ced1] transition-colors"
                  >
                    <LayoutDashboard className="w-4 h-4 text-[#00ced1]" />
                    <span>{t('nav.dashboard')}</span>
                  </Link>
                </div>

                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-end">
                  <button
                    onClick={handleLogout}
                    type="button"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>{t('nav.logout')}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full py-2.5 text-center text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                  style={{ backgroundColor: '#00ced1', color: '#020617' }}
                >
                  <span style={{ color: '#020617' }}>{t('nav.login')}</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
      </header>
      <NotificationTestModal
        isOpen={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
      />
    </>
  );
}
