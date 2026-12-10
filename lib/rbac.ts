import type { User, UserRole } from '@/types';

export type Permission =
  | 'dashboard:view'
  | 'copy_trade:execute'
  | 'trade:place'
  | 'signals:view'
  | 'users:manage'
  | 'analytics:view';

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  user: 1,
  trader: 2,
  admin: 3,
};

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  user: ['dashboard:view', 'copy_trade:execute'],
  trader: [
    'dashboard:view',
    'copy_trade:execute',
    'trade:place',
    'signals:view',
  ],
  admin: [
    'dashboard:view',
    'copy_trade:execute',
    'trade:place',
    'signals:view',
    'users:manage',
    'analytics:view',
  ],
};

export function resolveRole(
  subject: Pick<User, 'role'> | UserRole | null | undefined
): UserRole | null {
  if (!subject) return null;
  if (typeof subject === 'string') return subject;
  return subject.role;
}

export function getUserPermissions(
  subject: Pick<User, 'role'> | UserRole | null | undefined
): readonly Permission[] {
  const role = resolveRole(subject);
  if (!role) return [];
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermission(
  subject: Pick<User, 'role'> | UserRole | null | undefined,
  permission: Permission
): boolean {
  const permissions = getUserPermissions(subject);
  return permissions.includes(permission);
}

export function hasRole(
  subject: Pick<User, 'role'> | UserRole | null | undefined,
  requiredRole: UserRole
): boolean {
  const role = resolveRole(subject);
  if (!role) return false;
  return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[requiredRole];
}

export function checkPermissions(
  subject: Pick<User, 'role'> | UserRole | null | undefined,
  required: Permission[]
): { allowed: boolean; missing: Permission[] } {
  const current = new Set(getUserPermissions(subject));
  const missing = required.filter((p) => !current.has(p));
  return {
    allowed: missing.length === 0,
    missing,
  };
}
