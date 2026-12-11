'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Shield } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import {
  RequirePermission,
  RoleRestrictedNotice,
} from '@/components/auth/RoleGuard';
import { getUserPermissions } from '@/lib/rbac';
import type { User, UserRole } from '@/types';
import { cn } from '@/lib/utils';

export function AdminUsersPanel({
  onOpenLogin,
}: {
  onOpenLogin?: () => void;
}) {
  const { user, token } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { users: User[] };
        setUsers(data.users);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (userId: string, role: UserRole) => {
    if (!token) return;
    setStatusMsg(null);
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Requested-With': 'PropPayoutsClient',
      },
      body: JSON.stringify({ userId, role }),
    });
    const data = (await res.json()) as { user?: User; error?: string };
    if (!res.ok || !data.user) {
      setStatusMsg(data.error || 'Failed to update role.');
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: data.user!.role } : u))
    );
    setStatusMsg(`Updated ${data.user.email} role to ${data.user.role}.`);
  };

  return (
    <RequirePermission
      permission="users:manage"
      fallback={
        <RoleRestrictedNotice requiredRole="admin" onOpenAuth={onOpenLogin} />
      }
    >
      <Card
        title="RBAC User & Role Management"
        subtitle="Manage user, trader, and administrator permissions across PropPayouts Dashboard"
        action={
          <Button
            size="sm"
            variant="secondary"
            loading={loading}
            onClick={() => void loadUsers()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
        }
      >
        {statusMsg && (
          <div className="mb-3 rounded-lg border border-[#FFD700]/40 bg-[#FFD700]/10 px-3 py-1.5 text-xs text-[#B45309] dark:text-[#FFD700]">
            {statusMsg}
          </div>
        )}

        <div className="mb-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Shield className="h-4 w-4 text-[#FFD700]" aria-hidden="true" />
          <span>
            Signed in as <strong className="text-slate-900 dark:text-slate-100">{user?.email}</strong> · Active permissions:{' '}
            <span className="font-mono">
              {getUserPermissions(user).join(', ')}
            </span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2430] text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">User</th>
                <th className="py-2 pr-4 font-medium">Email</th>
                <th className="py-2 pr-4 font-medium">Plan</th>
                <th className="py-2 font-medium text-right">Assigned Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#181C24]">
              {users.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                    {entry.name}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-500 dark:text-slate-400">
                    {entry.email}
                  </td>
                  <td className="py-2.5 pr-4 capitalize text-slate-600 dark:text-slate-300">
                    {entry.subscription}
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#121212] p-0.5 border border-slate-200 dark:border-[#2a2a2a]">
                      {(['user', 'trader', 'admin'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => void handleRoleChange(entry.id, r)}
                          className={cn(
                            'px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-colors',
                            entry.role === r
                              ? 'bg-[#FFD700] text-[#090B0E] font-semibold'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          )}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </RequirePermission>
  );
}
