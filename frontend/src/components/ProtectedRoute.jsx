import React from 'react';
import { Navigate, Outlet, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, ArrowLeft, LayoutDashboard, Lock } from 'lucide-react';
import { hasAnyRole } from '../utils/rbac';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, isAuthenticated, loading } = useAuth();
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const isAmharic = i18n.language === 'am';

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#070b12] gap-4">
        <div className="relative w-12 h-12">
          <div className="w-12 h-12 rounded-full border-3 border-[#00ced1]/20 border-t-[#00ced1] animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center font-bold text-xs text-[#00ced1]">
            V
          </div>
        </div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {t('common.loading')}
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Enforce password change on first login when user has a temporary password
  if (user?.mustChangePassword) {
    if (location.pathname !== '/change-password') {
      return <Navigate to="/change-password" replace />;
    }
  } else if (location.pathname === '/change-password') {
    return <Navigate to="/dashboard" replace />;
  }

  // Role-Based Access Control (RBAC) Check
  if (allowedRoles && allowedRoles.length > 0 && !hasAnyRole(user, allowedRoles)) {
    const userRoleNames = (Array.isArray(user?.roles) ? user.roles : [user?.role || 'employee']).filter(Boolean);

    return (
      <div className="flex-1 w-full h-full min-h-0 overflow-y-auto flex items-center justify-center p-4 sm:p-6 bg-slate-50 dark:bg-[#070b12]">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-5 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
          <div className="relative mx-auto w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center shadow-lg shadow-rose-500/10">
            <Lock className="w-8 h-8" />
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-[10px] font-black">
              !
            </div>
          </div>

          <div className="space-y-2">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20">
              403 • {isAmharic ? 'የተከለከለ ፈቃድ' : 'Access Restricted'}
            </span>
            <h1 className="text-xl font-black text-slate-900 dark:text-white">
              {isAmharic ? 'የመዳረሻ ፈቃድ አልተሰጠዎትም' : 'Access Denied by Role Policy'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isAmharic
                ? 'የእርስዎ የተጠቃሚ ሚና (Role) ይህንን የድርጅት ክፍል ወይም ሞጁል ለማየት የሚያስፈልገውን ፈቃድ አልያዘም። እባክዎ አስተዳዳሪውን ያነጋግሩ።'
                : 'Your assigned user role does not possess the required security credentials to access this enterprise module or subsystem.'}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200/80 dark:border-slate-800 text-left space-y-1.5">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {isAmharic ? 'የእርስዎ ንቁ ሚናዎች (Active Roles):' : 'Your Active Roles:'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {userRoleNames.map((r) => (
                <span
                  key={r}
                  className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] border border-[#00ced1]/30"
                >
                  {r}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Link
              to="/dashboard"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs shadow-lg shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>{isAmharic ? 'ወደ ዳሽቦርድ' : 'Return to Dashboard'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children ? children : <Outlet />;
}
