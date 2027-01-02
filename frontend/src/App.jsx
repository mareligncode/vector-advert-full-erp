import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CommunicationProvider } from './context/CommunicationContext';
import { SidebarProvider } from './context/SidebarContext';
import Navbar from './components/Navbar';
import Sidebar, { ERP_MODULES } from './components/Sidebar';
import ProtectedRoute from './components/ProtectedRoute';
import {
  CAN_REGISTER_ROLES,
  MANAGEMENT_ROLES,
  HR_ADMIN_ROLES,
  STORE_ADMIN_ROLES,
  STORE_MARKETING_ROLES,
  FLEET_ADMIN_ROLES,
  FLEET_DRIVER_ROLES,
  IT_TEAM_ROLES,
  IT_APPROVER_ROLES,
  IT_SECURITY_ROLES,
  ROLES,
  MODULE_ALLOWED_ROLES,
  hasAnyRole
} from './utils/rbac';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import CeoSetup from './pages/auth/CeoSetup';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import ChangePassword from './pages/auth/ChangePassword';
import Dashboard from './pages/Dashboard';

// Enterprise Modules Placeholder
import ModulePlaceholder from './pages/modules/ModulePlaceholder';

// HR Subsystem Pages
import HRLayout from './pages/hr/HRLayout';
import HRDashboard from './pages/hr/HRDashboard';
import EmployeeList from './pages/hr/employees/EmployeeList';
import AttendancePunch from './pages/hr/attendance/AttendancePunch';
import LeaveDashboard from './pages/hr/leave/LeaveDashboard';
import OvertimeList from './pages/hr/overtime/OvertimeList';
import FieldVisitList from './pages/hr/field-visits/FieldVisitList';
import JobPostingsList from './pages/hr/recruitment/JobPostingsList';
import InternshipList from './pages/hr/internships/InternshipList';
import PayrollDashboard from './pages/hr/payroll/PayrollDashboard';
import ClearanceList from './pages/hr/clearance/ClearanceList';
import TrainingList from './pages/hr/training/TrainingList';
import ProfessionalUpgradeList from './pages/hr/professional-upgrades/ProfessionalUpgradeList';
import PlanList from './pages/hr/plans/PlanList';
import MeetingList from './pages/hr/meetings/MeetingList';

// Public Career & Talent Application Page
import PublicCareersPage from './pages/public/PublicCareersPage';
import PublicTendersPage from './pages/public/PublicTendersPage';

// Front Desk Subsystem Pages (Module 04)
import FrontDeskLayout from './pages/front-desk/FrontDeskLayout';
import FrontDeskDashboard from './pages/front-desk/FrontDeskDashboard';
import LeadList from './pages/front-desk/LeadList';
import ClientList from './pages/front-desk/ClientList';
import FollowUpList from './pages/front-desk/FollowUpList';
import SiteSurveyList from './pages/front-desk/SiteSurveyList';
import ClientOrderList from './pages/front-desk/ClientOrderList';
import ProformaList from './pages/front-desk/ProformaList';
import InvoiceList from './pages/front-desk/InvoiceList';
import CreditList from './pages/front-desk/CreditList';
import PaymentCollectionList from './pages/front-desk/PaymentCollectionList';
import CustomerCareLayout from './pages/front-desk/CustomerCareLayout';
import CustomerCareFeedback from './pages/front-desk/CustomerCareFeedback';
import CustomerCareComplaint from './pages/front-desk/CustomerCareComplaint';
import CustomerCareWarranty from './pages/front-desk/CustomerCareWarranty';

// Store Subsystem Pages (Module 02)
import StoreLayout from './pages/store/StoreLayout';
import StoreDashboard from './pages/store/StoreDashboard';
import StockItemList from './pages/store/StockItemList';
import StockBalanceList from './pages/store/StockBalanceList';
import StaffRequisitionList from './pages/store/StaffRequisitionList';
import StoreIssueVoucherList from './pages/store/StoreIssueVoucherList';
import StaffReturnList from './pages/store/StaffReturnList';
import StoreGRVAcceptanceList from './pages/store/StoreGRVAcceptanceList';
import StockMovementsList from './pages/store/StockMovementsList';
import StockOperations from './pages/store/StockOperations';
import WarehouseList from './pages/store/WarehouseList';
import StoreSettings from './pages/store/StoreSettings';

// Machine Subsystem Pages (Module 07)
import MachineLayout from './pages/machine/MachineLayout';
import MachineDashboard from './pages/machine/MachineDashboard';
import JobOrderList from './pages/machine/JobOrderList';
import ProductionWorkStatus from './pages/machine/ProductionWorkStatus';
import MachineList from './pages/machine/MachineList';
import MachineMaintenance from './pages/machine/MachineMaintenance';

// Finishing Subsystem Pages (Module 08)
import FinishingLayout from './pages/finishing/FinishingLayout';
import FinishingDashboard from './pages/finishing/FinishingDashboard';
import QualityCheckingList from './pages/finishing/QualityCheckingList';
import DeliveryInstallationList from './pages/finishing/DeliveryInstallationList';

// Purchaser Subsystem Pages (Module 03)
import PurchaserLayout from './pages/purchaser/PurchaserLayout';
import PurchaserDashboard from './pages/purchaser/PurchaserDashboard';
import PurchaseRequestList from './pages/purchaser/PurchaseRequestList';
import VendorComparisonList from './pages/purchaser/VendorComparisonList';
import PurchaseOrderList from './pages/purchaser/PurchaseOrderList';
import PurchaserGRVList from './pages/purchaser/PurchaserGRVList';
import PurchaserAuctionList from './pages/purchaser/PurchaserAuctionList';
import PublicSubmittedBidsList from './pages/purchaser/PublicSubmittedBidsList';
import SupplierCreditList from './pages/purchaser/SupplierCreditList';
import CreditManagementList from './pages/purchaser/CreditManagementList';
import TransportCostList from './pages/purchaser/TransportCostList';

import DesignLayout from './pages/design/DesignLayout';
import DesignOverview from './pages/design/DesignOverview';
import DesignListPage from './pages/design/DesignListPage';
import DesignStudioPage from './pages/design/DesignStudioPage';
import DesignLibraryPage from './pages/design/DesignLibraryPage';
import DesignProductionPage from './pages/design/DesignProductionPage';
import SettingsPage from './pages/SettingsPage';

// Marketing Subsystem Pages
import MarketingLayout from './pages/marketing/MarketingLayout';
import MarketingDashboard from './pages/marketing/MarketingDashboard';
import MarketingPlanList from './pages/marketing/MarketingPlanList';
import MarketingActivityList from './pages/marketing/MarketingActivityList';
import MarketingApprovalList from './pages/marketing/MarketingApprovalList';
import MarketingReportList from './pages/marketing/MarketingReportList';
import { MarketResearchList, MarketingProposalList } from './pages/marketing/ResearchProposalList';
import MarketingKPIList from './pages/marketing/MarketingKPIList';
import MarketingBudgetList from './pages/marketing/MarketingBudgetList';
import MarketingProductList from './pages/marketing/MarketingProductList';
import MarketingTenderList from './pages/marketing/MarketingTenderList';
import MarketingCPOList from './pages/marketing/MarketingCPOList';

// Creative Department Subsystem Pages (Module 06)
import CreativeLayout from './pages/creative/CreativeLayout';
import CreativeDashboard from './pages/creative/CreativeDashboard';
import CreativeIdeasPage from './pages/creative/CreativeIdeasPage';
import CreativeDesignsPage from './pages/creative/CreativeDesignsPage';
import CreativePrototypesPage from './pages/creative/CreativePrototypesPage';
import CreativeFabricationsPage from './pages/creative/CreativeFabricationsPage';

// Communication Subsystem Pages (Module 14)
import CommunicationLayout from './pages/communication/CommunicationLayout';
import CommunicationDashboard from './pages/communication/CommunicationDashboard';
import CommunicationNotesPage from './pages/communication/CommunicationNotesPage';
import CommunicationNotificationsPage from './pages/communication/CommunicationNotificationsPage';
import CommunicationMessagesPage from './pages/communication/CommunicationMessagesPage';
import CommunicationCalendarPage from './pages/communication/CommunicationCalendarPage';
import CommunicationRemindersPage from './pages/communication/CommunicationRemindersPage';

// Fleet & Driver Management Subsystem Pages (Module 09 - Logistics)
import FleetLayout from './pages/logistics/FleetLayout';
import FleetDashboard from './pages/logistics/FleetDashboard';
import VehicleRequestsPage from './pages/logistics/VehicleRequestsPage';
import TripsPage from './pages/logistics/TripsPage';
import FleetCrudPage from './pages/logistics/FleetCrudPage';

// IT Department Subsystem Pages (Module 11 - Lazy Loaded)
const ITLayout = lazy(() => import('./pages/it/ITLayout'));
const ITMyRequestsPage = lazy(() => import('./pages/it/ITMyRequestsPage'));
const ITServiceQueuePage = lazy(() => import('./pages/it/ITServiceQueuePage'));
const ITApprovalsPage = lazy(() => import('./pages/it/ITApprovalsPage'));
const ITAssetsPage = lazy(() => import('./pages/it/ITAssetsPage'));
const ITMaintenancePage = lazy(() => import('./pages/it/ITMaintenancePage'));
const ITDashboardPage = lazy(() => import('./pages/it/ITDashboardPage'));
const ITAuditLogPage = lazy(() => import('./pages/it/ITAuditLogPage'));

function StoreIndexRoute() {
  const { user } = useAuth();
  if (hasAnyRole(user, STORE_ADMIN_ROLES)) {
    return <StoreDashboard />;
  }
  return <Navigate to="/store/requests" replace />;
}

function ITIndexRoute() {
  const { user } = useAuth();
  if (hasAnyRole(user, [...IT_TEAM_ROLES, ...IT_APPROVER_ROLES])) {
    return <ITDashboardPage />;
  }
  return <Navigate to="/it/requests" replace />;
}

function TelegramStartAppHandler() {
  const navigate = useNavigate();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;

    const tgWebApp = window.Telegram?.WebApp;
    tgWebApp?.ready?.();
    tgWebApp?.expand?.();

    const params = new URLSearchParams(window.location.search);
    const rawStartApp =
      tgWebApp?.initDataUnsafe?.start_param ||
      params.get('tgWebAppStartParam') ||
      params.get('startapp');

    if (rawStartApp) {
      handledRef.current = true;
      const targetPath = `/${String(rawStartApp)
        .trim()
        .replace(/^\/+/, '')
        .replace(/__/g, '/')}`;
      navigate(targetPath, { replace: true });
    }
  }, [navigate]);

  return null;
}

export default function App() {
  const [pausedMessage, setPausedMessage] = useState(null);

  useEffect(() => {
    const handlePaused = (e) => {
      setPausedMessage(
        e.detail ||
          'The system encountered an unusual problem. There may be unauthorized or malicious activity detected, or the server contract has been paused.'
      );
    };
    window.addEventListener('vector:system-paused', handlePaused);
    return () => window.removeEventListener('vector:system-paused', handlePaused);
  }, []);

  if (pausedMessage) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#070b12] text-white p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#0e1626] border border-slate-800 p-8 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto text-2xl font-black">
            !
          </div>
          <h1 className="text-xl font-black text-rose-400">System Access Suspended</h1>
          <p className="text-sm text-slate-300 leading-relaxed">{pausedMessage}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs cursor-pointer transition-all"
          >
            Check Status &amp; Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <ThemeProvider>
      <AuthProvider>
        <CommunicationProvider>
          <SidebarProvider>
          <BrowserRouter>
            <TelegramStartAppHandler />
            {/* Fixed Viewport Root Shell */}
            <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-50 dark:bg-[#070b12] text-slate-800 dark:text-slate-100">
              {/* Header: Fixed permanently at top */}
              <Navbar />

              {/* Body flex container below fixed Header */}
              <div className="flex-1 flex min-h-0 w-full overflow-hidden relative">
                {/* Sidebar: Fixed on left directly under Header */}
                <Sidebar />

                {/* Main Content Area to the right of Sidebar */}
                <main className="flex-1 min-w-0 flex flex-col h-full min-h-0 overflow-hidden relative">
                  <Routes>
                    {/* Public Auth Routes */}
                    <Route
                      path="/careers"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <PublicCareersPage />
                        </div>
                      }
                    />
                    <Route
                      path="/careers/:id"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <PublicCareersPage />
                        </div>
                      }
                    />
                    <Route
                      path="/tenders"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <PublicTendersPage />
                        </div>
                      }
                    />
                    <Route
                      path="/tenders/:id"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <PublicTendersPage />
                        </div>
                      }
                    />
                    <Route
                      path="/login"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <Login />
                        </div>
                      }
                    />
                    <Route
                      path="/ceo-setup"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <CeoSetup />
                        </div>
                      }
                    />
                    <Route
                      path="/forgot-password"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <ForgotPassword />
                        </div>
                      }
                    />
                    <Route
                      path="/reset-password"
                      element={
                        <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                          <ResetPassword />
                        </div>
                      }
                    />

                    {/* Forced password change route for users with temporary password */}
                    <Route
                      path="/change-password"
                      element={
                        <ProtectedRoute>
                          <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                            <ChangePassword />
                          </div>
                        </ProtectedRoute>
                      }
                    />

                    {/* Executive / HR User Registration Portal (Only authorized roles) */}
                    <Route
                      path="/register"
                      element={
                        <ProtectedRoute allowedRoles={CAN_REGISTER_ROLES}>
                          <div className="flex-1 w-full h-full min-h-0 overflow-y-auto">
                            <Register />
                          </div>
                        </ProtectedRoute>
                      }
                    />

                    {/* Protected Dashboard Route */}
                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute>
                          <Dashboard />
                        </ProtectedRoute>
                      }
                    />

                    {/* Enterprise-Wide Plans Route (Entire ERP) */}
                    <Route
                      path="/plans"
                      element={
                        <ProtectedRoute>
                          <div className="flex-1 w-full h-full min-h-0 overflow-y-auto px-3 sm:px-6 lg:px-8 py-5">
                            <PlanList />
                          </div>
                        </ProtectedRoute>
                      }
                    />

                    {/* Protected HR Subsystem Routes (Module 01) */}
                    <Route
                      path="/hr"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.hr}>
                          <HRLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<HRDashboard />} />
                      <Route
                        path="employees"
                        element={
                          <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                            <EmployeeList />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="attendance" element={<AttendancePunch />} />
                      <Route path="leave" element={<LeaveDashboard />} />
                      <Route path="overtime" element={<OvertimeList />} />
                      <Route path="field-visits" element={<FieldVisitList />} />
                      <Route
                        path="recruitment"
                        element={
                          <ProtectedRoute allowedRoles={HR_ADMIN_ROLES}>
                            <JobPostingsList />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="internships"
                        element={
                          <ProtectedRoute allowedRoles={[...HR_ADMIN_ROLES, ROLES.DEPARTMENT_HEAD, ROLES.MANAGER]}>
                            <InternshipList />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="payroll" element={<PayrollDashboard />} />
                      <Route path="clearance" element={<ClearanceList />} />
                      <Route path="training" element={<TrainingList />} />
                      <Route path="upgrades" element={<ProfessionalUpgradeList />} />
                      <Route path="meetings" element={<MeetingList />} />
                      <Route
                        path="plans"
                        element={
                          <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
                            <PlanList />
                          </ProtectedRoute>
                        }
                      />
                    </Route>

                    {/* Protected Front Desk Subsystem Routes (Module 04) */}
                    <Route
                      path="/front-desk"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.frontdesk}>
                          <FrontDeskLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<FrontDeskDashboard />} />
                      <Route path="leads" element={<LeadList />} />
                      <Route path="clients" element={<ClientList />} />
                      <Route path="follow-ups" element={<FollowUpList />} />
                      <Route path="site-surveys" element={<SiteSurveyList />} />
                      <Route path="orders" element={<ClientOrderList />} />
                      <Route path="proforma" element={<ProformaList />} />
                      <Route path="invoice" element={<InvoiceList />} />
                      <Route path="credit" element={<CreditList />} />
                      <Route path="payment-collection" element={<PaymentCollectionList />} />
                      <Route path="customer-care" element={<CustomerCareLayout />}>
                        <Route index element={<CustomerCareFeedback />} />
                        <Route path="complaint" element={<CustomerCareComplaint />} />
                        <Route path="warranty" element={<CustomerCareWarranty />} />
                      </Route>
                      <Route
                        path="plans"
                        element={<PlanList defaultDepartment="Front Desk & Customer Support" lockDepartment />}
                      />
                    </Route>

                    {/* Protected Store Subsystem Routes (Module 02) */}
                    <Route
                      path="/store"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.store}>
                          <StoreLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<StoreIndexRoute />} />
                      <Route
                        path="items"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <StockItemList />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="marketing-stock"
                        element={
                          <ProtectedRoute allowedRoles={STORE_MARKETING_ROLES}>
                            <MarketingProductList mode="store" />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="balances"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <StockBalanceList />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="requests" element={<StaffRequisitionList />} />
                      <Route
                        path="purchase-requests"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <PurchaseRequestList />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="siv"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <StoreIssueVoucherList />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="returns" element={<StaffReturnList />} />
                      <Route
                        path="grv-receipts"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <StoreGRVAcceptanceList />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="movements"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <StockMovementsList />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="operations"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <StockOperations />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="warehouses"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <WarehouseList />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="settings"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <StoreSettings />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="plans"
                        element={
                          <ProtectedRoute allowedRoles={STORE_ADMIN_ROLES}>
                            <PlanList defaultDepartment="Purchasing & Logistics" lockDepartment />
                          </ProtectedRoute>
                        }
                      />
                    </Route>

                    {/* Protected Machine & Production Subsystem Routes (Module 07) */}
                    <Route
                      path="/machine"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.machine}>
                          <MachineLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<MachineDashboard />} />
                      <Route path="job-orders" element={<JobOrderList />} />
                      <Route path="production-status" element={<ProductionWorkStatus />} />
                      <Route path="machines" element={<MachineList />} />
                      <Route path="maintenance" element={<MachineMaintenance />} />
                    </Route>

                    {/* Protected Finishing Subsystem Routes (Module 08) */}
                    <Route
                      path="/finishing"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.finishing}>
                          <FinishingLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<FinishingDashboard />} />
                      <Route path="quality-checking" element={<QualityCheckingList />} />
                      <Route path="delivery-installation" element={<DeliveryInstallationList />} />
                    </Route>

                    {/* Protected Purchaser Subsystem Routes (Module 03) */}
                    <Route
                      path="/purchaser"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.purchaser}>
                          <PurchaserLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<PurchaserDashboard />} />
                      <Route path="requests" element={<PurchaseRequestList />} />
                      <Route path="comparisons" element={<VendorComparisonList />} />
                      <Route path="orders" element={<PurchaseOrderList />} />
                      <Route path="grv" element={<PurchaserGRVList />} />
                      <Route path="auctions" element={<PurchaserAuctionList />} />
                      <Route path="submitted-bids" element={<PublicSubmittedBidsList />} />
                      <Route path="suppliers" element={<SupplierCreditList />} />
                      <Route path="credit-management" element={<CreditManagementList />} />
                      <Route path="transport-costs" element={<TransportCostList />} />
                      <Route
                        path="plans"
                        element={<PlanList defaultDepartment="Purchasing & Logistics" lockDepartment />}
                      />
                    </Route>

                    {/* Design Route */}
                    <Route
                      path="/design"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.design}>
                          <DesignLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<DesignOverview />} />
                      <Route path="tasks" element={<DesignListPage />} />
                      <Route path="tasks/:id" element={<DesignStudioPage />} />
                      <Route path="production" element={<DesignProductionPage />} />
                      <Route path="library" element={<DesignLibraryPage />} />
                    </Route>

                    {/* Protected Marketing Subsystem Routes */}
                    <Route
                      path="/marketing"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.marketing}>
                          <MarketingLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<MarketingDashboard />} />
                      <Route path="plans" element={<MarketingPlanList />} />
                      <Route path="activities" element={<MarketingActivityList />} />
                      <Route path="approvals" element={<MarketingApprovalList />} />
                      <Route path="reports" element={<MarketingReportList />} />
                      <Route path="research" element={<MarketResearchList />} />
                      <Route path="proposals" element={<MarketingProposalList />} />
                      <Route path="kpi" element={<MarketingKPIList />} />
                      <Route path="budgets" element={<MarketingBudgetList />} />
                      <Route path="products" element={<MarketingProductList />} />
                      <Route path="tenders" element={<MarketingTenderList />} />
                      <Route path="cpo" element={<MarketingCPOList />} />
                    </Route>

                    {/* Protected Creative Department Subsystem Routes (Module 06) */}
                    <Route
                      path="/creative"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.creative}>
                          <CreativeLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<CreativeDashboard />} />
                      <Route path="ideas" element={<CreativeIdeasPage />} />
                      <Route path="designs" element={<CreativeDesignsPage />} />
                      <Route path="prototypes" element={<CreativePrototypesPage />} />
                      <Route path="fabrications" element={<CreativeFabricationsPage />} />
                    </Route>

                    {/* Protected Communication Subsystem Routes (Module 14) */}
                    <Route
                      path="/communication"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.communication}>
                          <CommunicationLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<CommunicationDashboard />} />
                      <Route path="notes" element={<CommunicationNotesPage />} />
                      <Route path="notifications" element={<CommunicationNotificationsPage />} />
                      <Route path="messages" element={<CommunicationMessagesPage />} />
                      <Route path="calendar" element={<CommunicationCalendarPage />} />
                      <Route path="reminders" element={<CommunicationRemindersPage />} />
                    </Route>

                    {/* Protected Fleet & Driver Management Subsystem Routes (Module 09) */}
                    <Route
                      path="/logistics"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.logistics}>
                          <FleetLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<FleetDashboard />} />
                      <Route path="requests" element={<VehicleRequestsPage />} />
                      <Route path="trips" element={<TripsPage />} />
                      <Route path="reminders" element={<FleetCrudPage resourceKey="reminders" />} />
                      <Route path="vehicles" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="vehicles" /></ProtectedRoute>} />
                      <Route path="assignments" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="assignments" /></ProtectedRoute>} />
                      <Route path="expenses" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="expenses" /></ProtectedRoute>} />
                      <Route path="fuel" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="fuel" /></ProtectedRoute>} />
                      <Route path="deliveries" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="deliveries" /></ProtectedRoute>} />
                      <Route path="import-pickups" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="importPickups" /></ProtectedRoute>} />
                      <Route path="inspections" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="inspections" /></ProtectedRoute>} />
                      <Route path="maintenance" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="maintenance" /></ProtectedRoute>} />
                      <Route path="incidents" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="incidents" /></ProtectedRoute>} />
                      <Route path="penalties" element={<ProtectedRoute allowedRoles={FLEET_DRIVER_ROLES}><FleetCrudPage resourceKey="penalties" /></ProtectedRoute>} />
                      <Route path="drivers" element={<ProtectedRoute allowedRoles={FLEET_ADMIN_ROLES}><FleetCrudPage resourceKey="drivers" /></ProtectedRoute>} />
                      <Route path="rentals" element={<ProtectedRoute allowedRoles={FLEET_ADMIN_ROLES}><FleetCrudPage resourceKey="rentals" /></ProtectedRoute>} />
                      <Route path="insurance" element={<ProtectedRoute allowedRoles={FLEET_ADMIN_ROLES}><FleetCrudPage resourceKey="insurance" /></ProtectedRoute>} />
                      <Route path="approvals" element={<ProtectedRoute allowedRoles={FLEET_ADMIN_ROLES}><FleetCrudPage resourceKey="approvals" /></ProtectedRoute>} />
                      <Route path="audit-logs" element={<ProtectedRoute allowedRoles={FLEET_ADMIN_ROLES}><FleetCrudPage resourceKey="auditLogs" /></ProtectedRoute>} />
                    </Route>

                    {/* Protected IT Department Subsystem Routes (Module 11) */}
                    <Route
                      path="/it"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.it}>
                          <Suspense
                            fallback={
                              <div className="p-8 text-center text-xs text-slate-500">
                                Loading IT workspace...
                              </div>
                            }
                          >
                            <ITLayout />
                          </Suspense>
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<ITIndexRoute />} />
                      <Route path="requests" element={<ITMyRequestsPage />} />
                      <Route
                        path="queue"
                        element={
                          <ProtectedRoute allowedRoles={IT_TEAM_ROLES}>
                            <ITServiceQueuePage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="approvals"
                        element={
                          <ProtectedRoute allowedRoles={IT_APPROVER_ROLES}>
                            <ITApprovalsPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="assets"
                        element={
                          <ProtectedRoute allowedRoles={IT_TEAM_ROLES}>
                            <ITAssetsPage />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="maintenance"
                        element={
                          <ProtectedRoute allowedRoles={IT_TEAM_ROLES}>
                            <ITMaintenancePage />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="dashboard" element={<Navigate to="/it" replace />} />
                      <Route
                        path="audit-logs"
                        element={
                          <ProtectedRoute allowedRoles={[...IT_APPROVER_ROLES, ...IT_SECURITY_ROLES]}>
                            <ITAuditLogPage />
                          </ProtectedRoute>
                        }
                      />
                    </Route>

                    {/* Global Settings Route (All Actors) */}
                    <Route
                      path="/settings"
                      element={
                        <ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.settings}>
                          <SettingsPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Protected ERP Modules Routes (Remaining in development) */}
                    {ERP_MODULES.filter(
                      (m) =>
                        m.path !== '/hr' &&
                        m.path !== '/front-desk' &&
                        m.path !== '/store' &&
                        m.path !== '/purchaser' &&
                        m.path !== '/design' &&
                        m.path !== '/creative' &&
                        m.path !== '/marketing' &&
                        m.path !== '/communication' &&
                        m.path !== '/logistics' &&
                        m.path !== '/it' &&
                        m.path !== '/settings'
                    ).map((mod) => (
                      <React.Fragment key={mod.id}>
                        <Route
                          path={mod.path}
                          element={
                            <ProtectedRoute allowedRoles={mod.allowedRoles}>
                              <ModulePlaceholder />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path={`${mod.path}/*`}
                          element={
                            <ProtectedRoute allowedRoles={mod.allowedRoles}>
                              <ModulePlaceholder />
                            </ProtectedRoute>
                          }
                        />
                      </React.Fragment>
                    ))}

                    {/* Fallbacks */}
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </main>
              </div>
            </div>
          </BrowserRouter>
          </SidebarProvider>
        </CommunicationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
