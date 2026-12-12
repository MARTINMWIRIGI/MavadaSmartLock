/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'motion/react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SplashScreen } from './components/common/SplashScreen';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { PortalGuard } from './components/routing/PortalGuard';
import { SeoHead } from './components/seo/SeoHead';
import { ToastContainer } from './components/ui/ToastContainer';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { PortalGatewayPage } from './pages/PortalGatewayPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { ManagementDashboardPage } from './pages/management/ManagementDashboardPage';
import { ManagementLoginPage } from './pages/management/ManagementLoginPage';
import { TenantDashboardPage } from './pages/tenant/TenantDashboardPage';
import { TenantLoginPage } from './pages/tenant/TenantLoginPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SplashScreen />
      <NotificationProvider>
        <AuthProvider>
          <BrowserRouter>
          <SeoHead />
          <Routes>
            <Route path="/" element={<PortalGatewayPage />} />

            {/* Portal 1: Mavada Super Admin */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <PortalGuard requiredPortal="admin">
                  <AdminDashboardPage />
                </PortalGuard>
              }
            />

            {/* Portal 2: Landlord & Estate Management */}
            <Route path="/management/login" element={<ManagementLoginPage />} />
            <Route
              path="/management"
              element={
                <PortalGuard requiredPortal="management">
                  <ManagementDashboardPage />
                </PortalGuard>
              }
            />

            {/* Portal 3: Tenant Mobile-First PWA */}
            <Route path="/tenant/login" element={<TenantLoginPage />} />
            <Route
              path="/tenant"
              element={
                <PortalGuard requiredPortal="tenant">
                  <TenantDashboardPage />
                </PortalGuard>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <OfflineIndicator />
          <ToastContainer />
          </BrowserRouter>
        </AuthProvider>
      </NotificationProvider>
    </MotionConfig>
  );
}
