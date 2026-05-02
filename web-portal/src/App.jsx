import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import OwnerDashboard from './pages/owner/OwnerDashboard';
import FacilitiesPage from './pages/owner/FacilitiesPage';
import ReservationsPage from './pages/owner/ReservationsPage';
import AnalyticsPage from './pages/owner/AnalyticsPage';
import OwnerReceiptsPage from './pages/owner/OwnerReceiptsPage';
// import AdminOverview from './pages/admin/AdminOverview'; // Deleted
import AdminFacilitiesPage from './pages/admin/AdminFacilitiesPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminShopsPage from './pages/admin/AdminShopsPage';
import AdminReceiptsPage from './pages/admin/AdminReceiptsPage';
import AdminAdsPage from './pages/admin/AdminAdsPage';
function ProtectedLayout({ allowedRoles, children }) {
    const { user, loading } = useAuth();
    if (loading) return <div className="loading"><span className="spinner"></span></div>;
    if (!user) return <Navigate to="/login" replace />;
    if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/login" replace />;
    return (
        <div className="layout">
            <Sidebar />
            <main className="main-content">
                {user.isApproved === false ? (
                    <div className="pending-approval-card">
                        <div style={{ textAlign: 'center', padding: '40px' }}>
                            <h2 style={{ color: '#f59e0b', marginBottom: '16px' }}>Account Pending Approval</h2>
                            <p style={{ color: '#94a3b8', maxWidth: '400px', margin: '0 auto' }}>
                                Your account has been created successfully. However, a system administrator must approve your account before you can access all features.
                            </p>
                            <div style={{ marginTop: '24px', padding: '12px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '8px', color: '#f59e0b' }}>
                                Status: <b>Pending</b>
                            </div>
                        </div>
                    </div>
                ) : children}
            </main>
        </div>
    );
}
function AppRoutes() {
    const { user, loading } = useAuth();
    if (loading) return <div className="loading"><span className="spinner"></span></div>;
    return (
        <Routes>
            <Route path="/login" element={user ? <Navigate to={user.role === 'admin' ? '/admin' : '/owner'} replace /> : <LoginPage />} />
            <Route path="/register" element={user ? <Navigate to={user.role === 'admin' ? '/admin' : '/owner'} replace /> : <RegisterPage />} />
            {/* Owner Routes */}
            <Route path="/owner" element={<ProtectedLayout allowedRoles={['owner']}><OwnerDashboard /></ProtectedLayout>} />
            <Route path="/owner/facilities" element={<ProtectedLayout allowedRoles={['owner']}><FacilitiesPage /></ProtectedLayout>} />
            <Route path="/owner/reservations" element={<ProtectedLayout allowedRoles={['owner']}><ReservationsPage /></ProtectedLayout>} />
            <Route path="/owner/analytics" element={<ProtectedLayout allowedRoles={['owner']}><AnalyticsPage /></ProtectedLayout>} />
            <Route path="/owner/receipts" element={<ProtectedLayout allowedRoles={['owner']}><OwnerReceiptsPage /></ProtectedLayout>} />
            {/* Admin Routes */}
            <Route path="/admin" element={<Navigate to="/admin/facilities" replace />} />
            <Route path="/admin/owners" element={<Navigate to="/admin/facilities" replace />} />
            <Route path="/admin/facilities" element={<ProtectedLayout allowedRoles={['admin']}><AdminFacilitiesPage /></ProtectedLayout>} />
            <Route path="/admin/users" element={<ProtectedLayout allowedRoles={['admin']}><AdminUsersPage /></ProtectedLayout>} />
            <Route path="/admin/shops" element={<ProtectedLayout allowedRoles={['admin']}><AdminShopsPage /></ProtectedLayout>} />
            <Route path="/admin/receipts" element={<ProtectedLayout allowedRoles={['admin']}><AdminReceiptsPage /></ProtectedLayout>} />
            <Route path="/admin/ads" element={<ProtectedLayout allowedRoles={['admin']}><AdminAdsPage /></ProtectedLayout>} />
            <Route path="/admin/settings" element={<ProtectedLayout allowedRoles={['admin']}><AdminSettingsPage /></ProtectedLayout>} />
            {/* Default redirect */}
            <Route path="/" element={<Navigate to={user ? (user.role === 'admin' ? '/admin' : '/owner') : '/login'} replace />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
    );
}
export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <AppRoutes />
            </BrowserRouter>
        </AuthProvider>
    );
}