import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[#F6F6FA] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-3 border-[#1E1242]/20 border-t-[#1E1242] animate-spin" />
        <p className="text-sm font-medium text-[#5D5A72]">Loading StubPass...</p>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, token, isRestoring } = useAuth();
  const location = useLocation();

  if (isRestoring) {
    return <LoadingScreen />;
  }

  if (!user || !token) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function AdminRoute({ children }: { children: ReactNode }) {
  const { user, token, isRestoring } = useAuth();
  const location = useLocation();

  if (isRestoring) {
    return <LoadingScreen />;
  }

  if (!user || !token) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user.role !== 'admin') {
    return <Navigate to="/events" replace />;
  }

  return <>{children}</>;
}
