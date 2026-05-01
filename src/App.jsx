import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Layout from './components/Layout';
import Assistant from './pages/Assistant';
import Farms from './pages/Farms';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import ManageFarms from './pages/ManageFarms';
import Alarms from './pages/Alarms';
import Login from './pages/Login';
import Users from './pages/Users';
import Analytics from './pages/Analytics';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  // navigate is declared here and not used, avoiding potential context errors
  // const navigate = useNavigate();
  const token = localStorage.getItem('sahara_token');
  let user = {};
  try {
    const userStr = localStorage.getItem('sahara_user');
    if (userStr && userStr !== 'undefined') {
      user = JSON.parse(userStr);
    }
  } catch (e) {
    console.error("Error parsing user from localStorage", e);
  }

  // 🕒 2026 Shift Monitor: Force logout precisely at shift boundaries
  React.useEffect(() => {
    const checkShift = () => {
      const now = new Date();
      const h = now.getHours();
      const m = now.getMinutes();
      const s = now.getSeconds();

      // If we are exactly at 05:00:00, 13:00:00, or 21:00:00
      if ((h === 5 || h === 13 || h === 21) && m === 0 && s === 0) {
        console.warn("🔐 Shift ended. Automatic logout triggered.");
        localStorage.removeItem('sahara_token');
        localStorage.removeItem('sahara_user');
        window.location.href = '/login';
      }
    };

    const interval = setInterval(checkShift, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/farms" replace />;
  }

  return children;
};

function App() {
  return (
    <Router>
      <Routes>
        {/* Public Route */}
        <Route path="/login" element={<Login />} />

        {/* Protected Routes */}
        <Route path="/" element={<Navigate to="/farms" replace />} />
        <Route path="/farms" element={
          <ProtectedRoute>
            <Layout>
              <Farms />
            </Layout>
          </ProtectedRoute>
        } />
        <Route path="/manage-farms" element={
          <ProtectedRoute allowedRoles={['admin', 'operator']}>
            <Layout>
              <ManageFarms />
            </Layout>
          </ProtectedRoute>
        } />
        <Route path="/reports" element={
          <ProtectedRoute allowedRoles={['admin', 'operator']}>
            <Layout>
              <Reports />
            </Layout>
          </ProtectedRoute>
        } />
        <Route path="/analytics" element={
          <ProtectedRoute allowedRoles={['admin', 'operator']}>
            <Layout>
              <Analytics />
            </Layout>
          </ProtectedRoute>
        } />
        <Route path="/assistant" element={
          <ProtectedRoute allowedRoles={['admin', 'operator']}>
            <Layout>
              <Assistant />
            </Layout>
          </ProtectedRoute>
        } />
        <Route path="/alarms" element={
          <ProtectedRoute>
            <Layout>
              <Alarms />
            </Layout>
          </ProtectedRoute>
        } />
        <Route path="/users" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <Layout>
              <Users />
            </Layout>
          </ProtectedRoute>
        } />
        <Route path="/settings" element={
          <ProtectedRoute>
            <Layout>
              <Settings />
            </Layout>
          </ProtectedRoute>
        } />
      </Routes>
    </Router>
  );
}

export default App;
