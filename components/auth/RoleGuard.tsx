'use client';

import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { hasPermission, hasRole, type Permission } from '@/lib/rbac';
import type { UserRole } from '@/types';

export interface RequireRoleProps {
  role: UserRole;
  fallback?: ReactNode;
  children: ReactNode;
}

export function RequireRole({
  role,
  fallback = null,
  children,
}: RequireRoleProps) {
  const { user } = useAuth();
  if (!hasRole(user, role)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

export interface RequirePermissionProps {
  permission: Permission;
  fallback?: ReactNode;
  children: ReactNode;
}

export function RequirePermission({
  permission,
  fallback = null,
  children,
}: RequirePermissionProps) {
  const { user } = useAuth();
  if (!hasPermission(user, permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

export function RoleRestrictedNotice({
  requiredRole,
  onOpenAuth,
}: {
  requiredRole: UserRole;
  onOpenAuth?: () => void;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 text-center space-y-3">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFD700]/10 text-[#D97706] dark:text-[#FFD700]">
        <Lock className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {requiredRole.charAt(0).toUpperCase() + requiredRole.slice(1)} Access Required
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
        Sign in with an account holding the <span className="font-mono">{requiredRole}</span> role to unlock this workspace capability.
      </p>
      {onOpenAuth && (
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center justify-center rounded-lg bg-[#FFD700] hover:bg-[#FFC400] px-4 py-2 text-xs font-semibold text-[#090B0E] transition-colors"
        >
          Sign In / Claim Access
        </button>
      )}
    </div>
  );
}
