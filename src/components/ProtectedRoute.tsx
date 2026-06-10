import { Navigate } from 'react-router-dom';
import useAuthStore, { UserRole } from '@/store';

const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: ['/dashboard', '/register', '/storage', '/transport', '/disposal', '/trace', '/reports', '/users'],
  manager: ['/dashboard', '/register', '/storage', '/transport', '/disposal', '/trace', '/reports', '/users'],
  department: ['/dashboard', '/register', '/storage', '/trace', '/reports'],
  collector: ['/dashboard', '/transport', '/trace', '/reports'],
  disposal: ['/dashboard', '/disposal', '/trace', '/reports'],
};

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPath?: string;
}

export default function ProtectedRoute({ children, requiredPath }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredPath && user?.role) {
    const allowed = ROLE_PERMISSIONS[user.role] || [];
    if (!allowed.includes(requiredPath)) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <>{children}</>;
}
