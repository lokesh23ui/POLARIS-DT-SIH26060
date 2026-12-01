import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, Users } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';

interface RoleRecord {
  id: string;
  name: string;
  description: string;
  permissions: string;
}

interface UserRecord {
  id: string;
  email: string;
  name: string;
  stationScope: string;
  isActive: boolean;
  role: { name: string };
}

interface AuditRecord {
  id: string;
  userEmail: string;
  role: string;
  action: string;
  resource: string;
  details: string;
  createdAt: string;
}

export const AdminPage: React.FC = () => {
  const { user } = useApp();
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [logs, setLogs] = useState<AuditRecord[]>([]);
  const isPrivileged = user?.role === 'Administrator' || user?.role === 'Operations Manager';

  useEffect(() => {
    const load = async () => {
      try {
        const rolesRes = await apiFetch<RoleRecord[]>('/api/auth/roles');
        setRoles(rolesRes);
        if (isPrivileged) {
          const [usersRes, logsRes] = await Promise.all([
            apiFetch<UserRecord[]>('/api/auth/users'),
            apiFetch<AuditRecord[]>('/api/analytics/audit-logs')
          ]);
          setUsers(usersRes);
          setLogs(logsRes);
        }
      } catch {
        // handled
      }
    };
    void load();
  }, [isPrivileged]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-polar-ice">Security, RBAC &amp; Audit Trails</h2>
        <p className="text-xs text-polar-frost">
          Role-Based Access Control Matrix, Session Protection &amp; Operational Audit Logs
        </p>
      </div>

      {/* Role Matrix */}
      <div className="polar-panel p-4 space-y-3">
        <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-polar-cyan" />
          <span>Role-Based Access Control Matrix</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {roles.map((r) => {
            const perms = JSON.parse(r.permissions) as string[];
            return (
              <div key={r.id} className="polar-card p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-polar-ice">{r.name}</span>
                  {user?.role === r.name && <StatusBadge status="ACTIVE" />}
                </div>
                <p className="text-polar-frost">{r.description}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {perms.map((p) => (
                    <span
                      key={p}
                      className="px-1.5 py-0.5 rounded bg-polar-bg border border-polar-border font-mono text-[10px] text-polar-cyan"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!isPrivileged ? (
        <div className="polar-panel p-6 flex items-center gap-3 text-xs text-amber-200">
          <Lock className="w-5 h-5 text-amber-400 shrink-0" />
          <span>
            User directory and detailed security audit logs are restricted to <strong>Administrator</strong> and <strong>Operations Manager</strong> roles. Your current role is <strong>{user?.role}</strong>.
          </span>
        </div>
      ) : (
        <>
          <div className="polar-panel p-4 space-y-3">
            <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
              <Users className="w-4 h-4 text-polar-cyan" />
              <span>Authorized Accounts ({users.length})</span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-polar-frost border-b border-polar-border">
                  <tr>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Scope</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-polar-border/50">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 pr-3 font-medium text-polar-ice">{u.name}</td>
                      <td className="py-2 pr-3 font-mono text-polar-cyan">{u.email}</td>
                      <td className="py-2 pr-3">{u.role.name}</td>
                      <td className="py-2 pr-3">{u.stationScope}</td>
                      <td className="py-2">
                        <StatusBadge status={u.isActive ? 'OPERATIONAL' : 'OFFLINE'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="polar-panel p-4 space-y-3">
            <h3 className="text-sm font-semibold text-polar-ice">Recent Security &amp; Operations Audit Log</h3>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-polar-frost border-b border-polar-border">
                  <tr>
                    <th className="py-2 pr-3">Timestamp</th>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Resource</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-polar-border/50">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 pr-3 mono-num">{new Date(l.createdAt).toLocaleString()}</td>
                      <td className="py-2 pr-3 font-mono text-polar-cyan">{l.userEmail}</td>
                      <td className="py-2 pr-3">{l.role}</td>
                      <td className="py-2 pr-3 font-semibold">{l.action}</td>
                      <td className="py-2 pr-3 font-mono">{l.resource}</td>
                      <td className="py-2 text-polar-frost">{l.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
