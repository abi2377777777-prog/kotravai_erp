
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/ProtectedRoute';
import { SkeletonGrid } from './components/FeedbackStates';

const LandingPage = lazy(() => import('./pages/Landing/LandingPage'));

const CompanyAuthPage = lazy(() => import('./pages/Auth/CompanyAuthPage'));
const UserLoginPage = lazy(() => import('./pages/Auth/UserLoginPage'));
const CustomerAuthPage = lazy(() => import('./pages/Auth/CustomerAuthPage'));
const AdminAuthPage = lazy(() => import('./pages/Auth/AdminAuthPage'));

const AdminDashboard = lazy(() => import('./pages/Admin/AdminDashboard'));

const CompanyLayout = lazy(() => import('./pages/company/CompanyLayout'));
const CompanyDashboard = lazy(() => import('./pages/company/CompanyDashboard'));
const CompanyRequests = lazy(() => import('./pages/company/CompanyRequests'));
const CompanyAnalytics = lazy(() => import('./pages/company/CompanyAnalytics'));

const ErpLayout = lazy(() => import('./pages/Artisan/ErpLayout'));
const ErpHome = lazy(() => import('./pages/Artisan/ErpHome'));
const ErpStock = lazy(() => import('./pages/Artisan/ErpStock'));
const ErpAttendance = lazy(() => import('./pages/Artisan/ErpAttendance'));
const ErpPayment = lazy(() => import('./pages/Artisan/ErpPayment'));
const ErpReport = lazy(() => import('./pages/Artisan/ErpReport'));
const ErpWorkflowOrders = lazy(() => import('./pages/Artisan/ErpWorkflowOrders'));
const ErpQuality = lazy(() => import('./pages/Artisan/ErpQuality'));

const CustomerPortal = lazy(() => import('./pages/Customer/CustomerPortal'));

function PageLoader() {
  return (
    <div className="max-w-7xl mx-auto p-6">
      <SkeletonGrid count={4} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <Toaster
              position="top-right"
              toastOptions={{ duration: 3500 }}
            />

            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />

                <Route path="/login/company" element={<CompanyAuthPage mode="login" />} />
                <Route path="/register/company" element={<CompanyAuthPage mode="register" />} />
                <Route path="/login/user" element={<UserLoginPage />} />
                <Route path="/login/customer" element={<CustomerAuthPage mode="login" />} />
                <Route path="/register/customer" element={<CustomerAuthPage mode="register" />} />
                <Route path="/login/admin" element={<AdminAuthPage />} />

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={['company', 'super_admin']}
                      redirectTo="/login/company"
                    />
                  }
                >
                  <Route path="/company" element={<CompanyLayout />}>
                    <Route index element={<CompanyDashboard />} />
                    <Route path="requests" element={<CompanyRequests />} />
                    <Route path="analytics" element={<CompanyAnalytics />} />
                  </Route>
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={['cluster_user', 'super_admin']}
                      redirectTo="/login/user"
                    />
                  }
                >
                  <Route path="/erp" element={<ErpLayout />}>
                    <Route index element={<ErpHome />} />
                    <Route path="stock" element={<ErpStock />} />
                    <Route path="attendance" element={<ErpAttendance />} />
                    <Route path="payment" element={<ErpPayment />} />
                    <Route path="report" element={<ErpReport />} />
                    <Route path="orders" element={<ErpWorkflowOrders />} />
                    <Route path="quality" element={<ErpQuality />} />
                  </Route>
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={['customer', 'super_admin']}
                      redirectTo="/login/customer"
                    />
                  }
                >
                  <Route path="/customer" element={<CustomerPortal />} />
                </Route>

                <Route
                  element={
                    <ProtectedRoute
                      allowedRoles={['super_admin']}
                      redirectTo="/login/admin"
                    />
                  }
                >
                  <Route path="/admin" element={<AdminDashboard />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
