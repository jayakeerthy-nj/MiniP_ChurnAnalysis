import React, { useState, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ModelProvider } from "./context/ModelContext";
import { Sidebar } from "./components/layout/Sidebar";
import { Header } from "./components/layout/Header";
import { Loading } from "./components/ui/Loading";
import { ErrorBoundary } from "./components/common/ErrorBoundary";

// Lazy-loaded route pages for code splitting
const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Customers = lazy(() => import("./pages/Customers"));
const CustomerDetail = lazy(() => import("./pages/CustomerDetail"));
const Segments = lazy(() => import("./pages/Segments"));
const Risk = lazy(() => import("./pages/Risk"));
const Recommendations = lazy(() => import("./pages/Recommendations"));
const Simulator = lazy(() => import("./pages/Simulator"));
const Reports = lazy(() => import("./pages/Reports"));
const Admin = lazy(() => import("./pages/Admin"));
const StatesDirectory = lazy(() => import("./pages/StatesDirectory"));
const StateDashboard = lazy(() => import("./pages/StateDashboard"));
const BranchesDirectory = lazy(() => import("./pages/BranchesDirectory"));
const BranchDashboard = lazy(() => import("./pages/BranchDashboard"));

// Layout Wrapper with sliding taskbar state
const DashboardLayout = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return typeof window !== "undefined" ? window.innerWidth < 768 : false;
  });

  return (
    <div className="flex h-screen w-screen bg-background overflow-hidden text-neutral-100 font-sans">
      <Sidebar collapsed={sidebarCollapsed} setCollapsed={setSidebarCollapsed} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Header
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          sidebarCollapsed={sidebarCollapsed}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-5 md:p-6">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

// Protected Route Guard with strict Role-Based Access Control
export const ProtectedRoute = ({ allowedRoles }) => {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return <Loading message="Verifying institutional session..." fullPage />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // If role is restricted from this specific route, navigate to default dashboard
  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <DashboardLayout />;
};

export const App = () => {
  return (
    <AuthProvider>
      <ModelProvider>
        <BrowserRouter>
          <Suspense fallback={<Loading message="Loading workspace..." fullPage />}>
            <Routes>
            {/* Public Landing & Login Pages */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />

            {/* General Operational Features: Accessible by ALL roles (ADMIN, ANALYST, MANAGER) */}
            <Route element={<ProtectedRoute allowedRoles={["ADMIN", "ANALYST", "MANAGER"]} />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/states" element={<StatesDirectory />} />
              <Route path="/states/:stateId" element={<StateDashboard />} />
              <Route path="/branches" element={<BranchesDirectory />} />
              <Route path="/branches/:branchId" element={<BranchDashboard />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/customers/:id" element={<CustomerDetail />} />
              <Route path="/risk" element={<Risk />} />
              <Route path="/recommendations" element={<Recommendations />} />
              <Route path="/reports" element={<Reports />} />
            </Route>

            {/* Deep Analytics & ML Modeling: Accessible by ADMIN and ANALYST only */}
            <Route element={<ProtectedRoute allowedRoles={["ADMIN", "ANALYST"]} />}>
              <Route path="/segments" element={<Segments />} />
              <Route path="/simulator" element={<Simulator />} />
            </Route>

            {/* Administrative Governance & Model Telemetry: Accessible by ADMIN only */}
            <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
              <Route path="/admin" element={<Admin />} />
            </Route>

            {/* Catch-all redirect to Landing Page */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ModelProvider>
    </AuthProvider>
  );
};

export default App;
