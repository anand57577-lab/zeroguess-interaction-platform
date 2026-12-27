import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Role } from '../types';
import { AiOrb } from './ui/AiOrb';

export function ProtectedRoute({
  children,
  allowedRole,
}: {
  children: ReactNode;
  allowedRole?: Role;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080B16] flex flex-col items-center justify-center gap-4 text-[#F8FAFC]">
        <AiOrb size="lg" />
        <p className="text-xs font-medium tracking-wide text-[#94A3B8]">
          Loading workspace...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isEmployee = user.role === 'EMPLOYEE' || user.role === 'DEMO_EMPLOYEE';
  const isAllowedRole =
    !allowedRole ||
    user.role === allowedRole ||
    (allowedRole === 'CLIENT' && user.role === 'DEMO_CLIENT') ||
    (allowedRole === 'EMPLOYEE' && user.role === 'DEMO_EMPLOYEE');

  if (!isAllowedRole) {
    return <Navigate to={isEmployee ? '/employee' : '/client'} replace />;
  }

  return <>{children}</>;
}
