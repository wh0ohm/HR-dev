import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuthStore, homePath } from '@/stores/authStore'
import { useNotificationStore } from '@/stores/notificationStore'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AppLayout } from '@/components/layout/AppLayout'
import { ToastContainer } from '@/components/ui/Toast'
import { LoginPage } from '@/pages/LoginPage'
import { AuthCallbackPage } from '@/pages/AuthCallbackPage'
import { UnauthorizedPage } from '@/pages/UnauthorizedPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { KpiFormPage } from '@/pages/KpiFormPage'
import { KpiHistoryPage } from '@/pages/KpiHistoryPage'
import { ManagerTeamPage } from '@/pages/ManagerTeamPage'
import { OnboardingFormPage } from '@/pages/hr/OnboardingFormPage'
import { OnboardingListPage } from '@/pages/hr/OnboardingListPage'
import { OffboardingFormPage } from '@/pages/hr/OffboardingFormPage'
import { OffboardingListPage } from '@/pages/hr/OffboardingListPage'
import { GradingPage } from '@/pages/hr/GradingPage'
import { HrDashboardPage } from '@/pages/hr/HrDashboardPage'
import { SecondaryGradingPage } from '@/pages/CoreGradingPage'
import { EmployeeListPage } from '@/pages/EmployeeListPage'
import { EmployeeDetailPage } from '@/pages/EmployeeDetailPage'
import { CyclesPage } from '@/pages/admin/CyclesPage'
import { CoreKpiPage } from '@/pages/admin/CoreKpiPage'
import { ServiceOwnersPage } from '@/pages/admin/ServiceOwnersPage'
import { AuditLogPage } from '@/pages/admin/AuditLogPage'
import { ReportsPage } from '@/pages/admin/ReportsPage'
import { AllSubmissionsPage } from '@/pages/admin/AllSubmissionsPage'
import { RolesPage } from '@/pages/admin/RolesPage'
import api from '@/lib/api'
import type { AuthUser } from '@/types/auth'

function HomeRedirect() {
  const roleName = useAuthStore(s => s.user?.roleName ?? '')
  return <Navigate to={homePath(roleName)} replace />
}

function AppRoutes() {
  const { setUser, clearUser, isLoading, isAuthenticated } = useAuthStore()
  const { connect, disconnect } = useNotificationStore()
  const location = useLocation()

  useEffect(() => {
    api.get<AuthUser>('/auth/me')
      .then(({ data }) => setUser(data))
      .catch(() => clearUser())
  }, [location.pathname, setUser, clearUser])

  useEffect(() => {
    if (isAuthenticated) {
      void connect()
    } else {
      disconnect()
    }
  }, [isAuthenticated, connect, disconnect])

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ width: 32, height: 32, border: '4px solid var(--bd-2)', borderTopColor: 'var(--ac)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          {/* All authenticated roles */}
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/kpi" element={<KpiFormPage />} />
          <Route path="/history" element={<KpiHistoryPage />} />
          <Route path="/secondary-grading" element={<SecondaryGradingPage />} />
          <Route path="/manager/team" element={<ManagerTeamPage />} />

          {/* Employee directory — HR / Admin / Manager */}
          <Route element={<ProtectedRoute allowedRoles={['hr', 'admin', 'manager']} />}>
            <Route path="/employees" element={<EmployeeListPage />} />
          </Route>

          {/* Employee detail — any authenticated user */}
          <Route path="/employees/:id" element={<EmployeeDetailPage />} />

          {/* Offboarding — HR / Admin / Manager */}
          <Route element={<ProtectedRoute allowedRoles={['hr', 'admin', 'manager']} />}>
            <Route path="/hr/offboarding" element={<OffboardingListPage />} />
          </Route>

          {/* HR / Admin only */}
          <Route element={<ProtectedRoute allowedRoles={['hr', 'admin']} />}>
            <Route path="/hr/dashboard" element={<HrDashboardPage />} />
            <Route path="/hr/onboarding" element={<OnboardingListPage />} />
            <Route path="/hr/onboarding/new" element={<OnboardingFormPage />} />
            <Route path="/hr/offboarding/new" element={<OffboardingFormPage />} />
            <Route path="/hr/grading" element={<GradingPage />} />
            <Route path="/hr/core-kpi" element={<CoreKpiPage />} />
            <Route path="/admin/submissions" element={<AllSubmissionsPage />} />
            <Route path="/admin/cycles" element={<CyclesPage />} />
            <Route path="/admin/reports" element={<ReportsPage />} />
            <Route path="/admin/services" element={<ServiceOwnersPage />} />
            <Route path="/admin/roles" element={<RolesPage />} />
          </Route>

          {/* Admin only */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin/audit" element={<AuditLogPage />} />
          </Route>

          <Route path="/" element={<HomeRedirect />} />
        </Route>
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
      <ToastContainer />
    </BrowserRouter>
  )
}
