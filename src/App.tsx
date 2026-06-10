import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import ProtectedRoute from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Register from '@/pages/Register';
import Storage from '@/pages/Storage';
import Transport from '@/pages/Transport';
import Disposal from '@/pages/Disposal';
import Trace from '@/pages/Trace';
import Reports from '@/pages/Reports';
import Users from '@/pages/Users';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<ProtectedRoute requiredPath="/dashboard"><Dashboard /></ProtectedRoute>} />
          <Route path="/register" element={<ProtectedRoute requiredPath="/register"><Register /></ProtectedRoute>} />
          <Route path="/storage" element={<ProtectedRoute requiredPath="/storage"><Storage /></ProtectedRoute>} />
          <Route path="/transport" element={<ProtectedRoute requiredPath="/transport"><Transport /></ProtectedRoute>} />
          <Route path="/disposal" element={<ProtectedRoute requiredPath="/disposal"><Disposal /></ProtectedRoute>} />
          <Route path="/trace" element={<ProtectedRoute requiredPath="/trace"><Trace /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute requiredPath="/reports"><Reports /></ProtectedRoute>} />
          <Route path="/users" element={<ProtectedRoute requiredPath="/users"><Users /></ProtectedRoute>} />
        </Route>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  );
}
