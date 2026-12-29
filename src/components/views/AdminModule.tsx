import {useMemo, useState} from 'react';
import {
  Copy,
  Edit3,
  Eye,
  KeyRound,
  Plus,
  Power,
  RotateCcw,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import {PERMISSION_ACTIONS, PERMISSION_MODULES} from '../../data/rbacSeed';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, ThemeMode} from '../../types';
import type {
  AuditLogEntry,
  ManagedUser,
  PermissionAction,
  PermissionModuleKey,
  RoleDefinition,
  SystemSettingsState,
} from '../../types/rbac';
import {createAuditEntry} from '../../utils/rbacLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField, TextInput} from '../ui/FormControls';
import {Avatar, Button, Dialog, Drawer, PageHeader, StatusText} from '../ui/Primitives';
import {AdminSettingsView} from './AdminSettingsView';

export interface AdminModuleProps {
  path: string;
  role: UserRole;
  onRoleChange: (r: UserRole) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  managedUsers: ManagedUser[];
  onManagedUsersChange: (next: ManagedUser[]) => void;
  roles: RoleDefinition[];
  onRolesChange: (next: RoleDefinition[]) => void;
  auditLogs: AuditLogEntry[];
  onAppendAudit: (entry: AuditLogEntry) => void;
  settings: SystemSettingsState;
  onSaveSettings: (next: SystemSettingsState, label: string) => void;
  departments: string[];
  onResetDemoData: () => void;
  studentCount: number;
  leadCount: number;
  txnCount: number;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const emptyUserDraft = (): Omit<ManagedUser, 'id' | 'lastLogin'> => ({
  name: '',
  email: '',
  roleId: 'role-faculty',
  roleName: 'Faculty',
  campusId: 'main',
  department: 'Computer Science',
  status: 'Active',
});

export function AdminModule({
  path,
  role,
  onRoleChange,
  theme,
  onToggleTheme,
  managedUsers,
  onManagedUsersChange,
  roles,
  onRolesChange,
  auditLogs,
  onAppendAudit,
  settings,
  onSaveSettings,
  departments,
  onResetDemoData,
  studentCount,
  leadCount,
  txnCount,
  onNavigate,
  onNotify,
}: AdminModuleProps) {
  // User Management state
  const [userDrawerOpen, setUserDrawerOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userDraft, setUserDraft] = useState(emptyUserDraft());
  const [activityUser, setActivityUser] = useState<ManagedUser | null>(null);

  // Role & Matrix state
  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[1]?.id ?? roles[0]?.id ?? '');
  const [roleDrafts, setRoleDrafts] = useState<RoleDefinition[] | null>(null);
  const [newRoleOpen, setNewRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [assignRoleTarget, setAssignRoleTarget] = useState<RoleDefinition | null>(null);

  // Activity filter state
  const [moduleFilter, setModuleFilter] = useState<string>('ALL');
  const activityModules = useMemo(
    () => ['ALL', ...Array.from(new Set(auditLogs.map((l) => l.module)))],
    [auditLogs],
  );

  const workingRoles = roleDrafts ?? roles;
  const activeRoleObj = workingRoles.find((r) => r.id === selectedRoleId) ?? workingRoles[0];
  const hasUnsavedRoleChanges = roleDrafts !== null;

  const logAction = (action: string, module: string, record: string, previousValue?: string, updatedValue?: string) => {
    onAppendAudit(
      createAuditEntry({
        user: managedUsers[0]?.name ?? 'Administrator',
        role,
        action,
        module,
        record,
        previousValue,
        updatedValue,
      }),
    );
  };

  // 1. USER MANAGEMENT
  if (path === '/admin/users') {
    const openCreate = () => {
      setEditingUserId(null);
      setUserDraft(emptyUserDraft());
      setUserDrawerOpen(true);
    };
    const openEdit = (u: ManagedUser) => {
      setEditingUserId(u.id);
      setUserDraft({
        name: u.name,
        email: u.email,
        roleId: u.roleId,
        roleName: u.roleName,
        campusId: u.campusId,
        department: u.department,
        status: u.status,
      });
      setUserDrawerOpen(true);
    };
    const saveUser = () => {
      if (!userDraft.name.trim() || !userDraft.email.includes('@')) {
        onNotify('Provide a valid name and email address.', 'error');
        return;
      }
      const chosenRole = roles.find((r) => r.id === userDraft.roleId);
      const roleName = chosenRole?.name ?? userDraft.roleName;
      if (editingUserId) {
        const prev = managedUsers.find((u) => u.id === editingUserId);
        onManagedUsersChange(
          managedUsers.map((u) =>
            u.id === editingUserId ? {...u, ...userDraft, roleName} : u,
          ),
        );
        logAction('Edit User', 'Administration', userDraft.email, `${prev?.roleName} · ${prev?.campusId}`, `${roleName} · ${userDraft.campusId}`);
        onNotify(`Updated ${userDraft.name}.`);
      } else {
        const created: ManagedUser = {
          id: `usr-${Date.now()}`,
          ...userDraft,
          roleName,
          lastLogin: 'Never',
        };
        onManagedUsersChange([created, ...managedUsers]);
        logAction('Create User', 'Administration', created.email, undefined, `${created.roleName} · ${created.department}`);
        onNotify(`Created user ${created.name}.`);
      }
      setUserDrawerOpen(false);
    };
    const toggleStatus = (u: ManagedUser) => {
      const nextStatus: ManagedUser['status'] = u.status === 'Active' ? 'Disabled' : 'Active';
      onManagedUsersChange(managedUsers.map((x) => (x.id === u.id ? {...x, status: nextStatus} : x)));
      logAction(nextStatus === 'Active' ? 'Enable User' : 'Disable User', 'Administration', u.email, u.status, nextStatus);
      onNotify(`${nextStatus === 'Active' ? 'Enabled' : 'Disabled'} ${u.name}.`, 'info');
    };
    const demoPasswordReset = (u: ManagedUser) => {
      // Never log actual passwords/tokens — sanitizer forces [REDACTED]
      logAction('Demo Password Reset', 'Administration', u.email, 'password: old-hash', 'password: reset-link-issued');
      onNotify(`Demo password reset link issued for ${u.email} (no secret logged).`, 'info');
    };

    const columns: DataTableColumn<ManagedUser>[] = [
      {
        key: 'name',
        label: 'User',
        minWidth: 210,
        render: (r) => (
          <div className="flex items-center gap-2.5">
            <Avatar name={r.name} size="sm" />
            <div className="min-w-0">
              <p className="font-medium truncate">{r.name}</p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">{r.email}</p>
            </div>
          </div>
        ),
      },
      {key: 'roleName', label: 'Role', minWidth: 120, render: (r) => r.roleName},
      {
        key: 'campusId',
        label: 'Campus',
        minWidth: 110,
        render: (r) => (r.campusId === 'all' ? 'All Campuses' : CAMPUSES.find((c) => c.id === r.campusId)?.name ?? r.campusId),
      },
      {key: 'department', label: 'Department', minWidth: 125, render: (r) => r.department},
      {key: 'status', label: 'Status', minWidth: 95, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : 'danger'} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 190,
        render: (r) => (
          <div className="inline-flex items-center gap-0.5">
            <Button size="sm" variant="ghost" title="Edit user" aria-label="Edit user" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEdit(r)} />
            <Button size="sm" variant="ghost" title="Demo password reset" aria-label="Demo password reset" icon={<KeyRound className="w-3.5 h-3.5" />} onClick={() => demoPasswordReset(r)} />
            <Button size="sm" variant="ghost" title="View activity" aria-label="View activity" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setActivityUser(r)} />
            <Button size="sm" variant="ghost" title={r.status === 'Active' ? 'Disable' : 'Enable'} aria-label={r.status === 'Active' ? 'Disable' : 'Enable'} icon={<Power className="w-3.5 h-3.5" />} onClick={() => toggleStatus(r)} />
          </div>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Administration'}, {label: 'User Management'}]}
          title="User Management"
          description="Create/edit users, assign roles, campuses, and departments, enable/disable accounts, and inspect audit trails."
          primaryAction={
            <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreate}>
              Create User
            </Button>
          }
        />
        <DataTable
          tableId="admin-managed-users"
          data={managedUsers}
          columns={columns}
          searchPlaceholder="Search name, email, role, or department..."
          searchAccessor={(r) => `${r.name} ${r.email} ${r.roleName} ${r.department}`}
          exportFileName="campus-users.csv"
        />

        {/* Create / Edit User Drawer */}
        <Drawer
          open={userDrawerOpen}
          onClose={() => setUserDrawerOpen(false)}
          title={editingUserId ? 'Edit User Account' : 'Create User Account'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setUserDrawerOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveUser}>{editingUserId ? 'Save Changes' : 'Create User'}</Button>
            </>
          }
        >
          <div className="space-y-4">
            <FormField label="Full Name" required>
              <TextInput value={userDraft.name} onChange={(e) => setUserDraft({...userDraft, name: e.target.value})} />
            </FormField>
            <FormField label="Email Address" required>
              <TextInput type="email" value={userDraft.email} onChange={(e) => setUserDraft({...userDraft, email: e.target.value})} />
            </FormField>
            <FormField label="Assigned Role">
              <SelectField
                value={userDraft.roleId}
                onChange={(e) => {
                  const found = roles.find((r) => r.id === e.target.value);
                  setUserDraft({...userDraft, roleId: e.target.value, roleName: found?.name ?? userDraft.roleName});
                }}
              >
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Assigned Campus">
              <SelectField value={userDraft.campusId} onChange={(e) => setUserDraft({...userDraft, campusId: e.target.value as CampusId})}>
                <option value="all">All Campuses</option>
                {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Assigned Department">
              <SelectField value={userDraft.department} onChange={(e) => setUserDraft({...userDraft, department: e.target.value})}>
                {Array.from(new Set(['Administration', 'Academics', 'Admissions', 'Finance', 'Examinations', 'Guardian', ...departments])).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </SelectField>
            </FormField>
          </div>
        </Drawer>

        {/* User Activity Drawer */}
        <Drawer
          open={!!activityUser}
          onClose={() => setActivityUser(null)}
          title={activityUser ? `Activity · ${activityUser.name}` : 'User Activity'}
          subtitle={activityUser?.email}
        >
          <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
            {auditLogs.filter((l) => l.user === activityUser?.name || l.record === activityUser?.email).length === 0 ? (
              <p className="py-6 text-center text-[var(--text-muted)]">No activity recorded yet for this user.</p>
            ) : (
              auditLogs
                .filter((l) => l.user === activityUser?.name || l.record === activityUser?.email)
                .map((l) => (
                  <div key={l.id} className="py-3">
                    <p className="font-medium">{l.action} · {l.module}</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">{l.record}</p>
                    <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">{l.timestamp}</p>
                  </div>
                ))
            )}
          </div>
        </Drawer>
      </div>
    );
  }

  // 2 & 3. ROLE MANAGEMENT & INTERACTIVE PERMISSIONS MATRIX
  if (path === '/admin/roles' || path === '/admin/permissions') {
    const togglePerm = (moduleKey: PermissionModuleKey, action: PermissionAction) => {
      if (!activeRoleObj) return;
      const base = roleDrafts ?? roles;
      const updated = base.map((r) => {
        if (r.id !== activeRoleObj.id) return r;
        const nextVal = !r.permissions[moduleKey][action];
        return {
          ...r,
          permissions: {
            ...r.permissions,
            [moduleKey]: {
              ...r.permissions[moduleKey],
              [action]: nextVal,
            },
          },
        };
      });
      setRoleDrafts(updated);
    };

    const saveMatrix = () => {
      if (!roleDrafts) return;
      onRolesChange(roleDrafts);
      logAction('Save Permissions', 'RBAC', activeRoleObj?.name ?? 'Roles', 'Previous Matrix', 'Updated Matrix');
      setRoleDrafts(null);
      onNotify(`Saved permissions for ${activeRoleObj?.name ?? 'role'}. Navigation updated immediately.`);
    };

    const resetMatrix = () => {
      setRoleDrafts(null);
      onNotify('Reverted unsaved permission changes.', 'info');
    };

    const duplicateRole = (source: RoleDefinition) => {
      const clone: RoleDefinition = {
        id: `role-${Date.now()}`,
        name: `${source.name} Copy`,
        description: `Duplicated from ${source.name}.`,
        isSystem: false,
        permissions: JSON.parse(JSON.stringify(source.permissions)),
      };
      onRolesChange([...roles, clone]);
      setRoleDrafts(null);
      setSelectedRoleId(clone.id);
      logAction('Duplicate Role', 'RBAC', clone.name, source.name, clone.name);
      onNotify(`Duplicated role as "${clone.name}".`);
    };

    const createRole = () => {
      const clean = newRoleName.trim();
      if (!clean) {
        onNotify('Enter a role name.', 'error');
        return;
      }
      const template = roles.find((r) => r.id === 'role-faculty') ?? roles[0];
      const created: RoleDefinition = {
        id: `role-${Date.now()}`,
        name: clean,
        description: newRoleDesc.trim() || 'Custom institutional role.',
        isSystem: false,
        permissions: JSON.parse(JSON.stringify(template.permissions)),
      };
      onRolesChange([...roles, created]);
      setSelectedRoleId(created.id);
      setNewRoleName('');
      setNewRoleDesc('');
      setNewRoleOpen(false);
      logAction('Create Role', 'RBAC', created.name, undefined, 'Custom Role');
      onNotify(`Created custom role "${created.name}".`);
    };

    const assignUserToRole = (userId: string, targetRole: RoleDefinition) => {
      onManagedUsersChange(
        managedUsers.map((u) => (u.id === userId ? {...u, roleId: targetRole.id, roleName: targetRole.name} : u)),
      );
      logAction('Assign Role', 'RBAC', userId, undefined, targetRole.name);
      onNotify(`Assigned user to ${targetRole.name}.`);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Administration', onClick: () => onNavigate('/admin/users')}, {label: 'Roles & Permissions Matrix'}]}
          title="Role Management & Permissions Matrix"
          description="Toggle granular module permissions (View, Create, Edit, Delete, Approve, Publish, Import, Export, Print). Changes apply immediately across navigation."
          secondaryActions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setNewRoleOpen(true)}>
                Create Role
              </Button>
              {activeRoleObj && (
                <Button variant="secondary" size="sm" icon={<Copy className="w-3.5 h-3.5" />} onClick={() => duplicateRole(activeRoleObj)}>
                  Duplicate
                </Button>
              )}
              {hasUnsavedRoleChanges && (
                <Button variant="secondary" size="sm" icon={<RotateCcw className="w-3.5 h-3.5" />} onClick={resetMatrix}>
                  Reset Changes
                </Button>
              )}
            </div>
          }
          primaryAction={
            <Button variant="primary" disabled={!hasUnsavedRoleChanges} icon={<Save className="w-4 h-4" />} onClick={saveMatrix}>
              Save Permissions
            </Button>
          }
        />

        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Role selector list */}
          <aside className="w-full lg:w-[240px] shrink-0 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-default)]">
              <h2 className="text-[13px] font-semibold">Roles ({workingRoles.length})</h2>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] max-h-[540px] overflow-y-auto gv-scroll">
              {workingRoles.map((r) => {
                const count = managedUsers.filter((u) => u.roleId === r.id).length;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRoleId(r.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      activeRoleObj?.id === r.id ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium truncate">{r.name}</span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">{count}</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{r.description}</p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Interactive Permissions Matrix */}
          {activeRoleObj && (
            <div className="flex-1 min-w-0 w-full space-y-4">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                    {activeRoleObj.name}
                  </h2>
                  <p className="text-[12px] text-[var(--text-secondary)]">{activeRoleObj.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="secondary" icon={<Users className="w-3.5 h-3.5" />} onClick={() => setAssignRoleTarget(activeRoleObj)}>
                    Assign Users
                  </Button>
                  <Button
                    size="sm"
                    variant={role === activeRoleObj.name ? 'primary' : 'secondary'}
                    onClick={() => {
                      onRoleChange(activeRoleObj.name as UserRole);
                      onNotify(`Now previewing workspace as ${activeRoleObj.name}.`, 'info');
                    }}
                  >
                    {role === activeRoleObj.name ? 'Active Role' : 'Preview Role'}
                  </Button>
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
                <table className="w-full text-left text-[12px] min-w-[680px]">
                  <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-3.5 py-2.5 sticky left-0 bg-[var(--bg-elevated)]">Module / Resource</th>
                      {PERMISSION_ACTIONS.map((act) => (
                        <th key={act} className="px-2 py-2.5 text-center capitalize font-medium">{act}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {PERMISSION_MODULES.map((mod) => (
                      <tr key={mod.key} className="hover:bg-[var(--bg-hover)]/40">
                        <td className="px-3.5 py-2.5 font-medium text-[var(--text-primary)] whitespace-nowrap">{mod.label}</td>
                        {PERMISSION_ACTIONS.map((act) => {
                          const checked = Boolean(activeRoleObj.permissions[mod.key]?.[act]);
                          return (
                            <td key={act} className="px-2 py-2.5 text-center">
                              <input
                                type="checkbox"
                                aria-label={`${activeRoleObj.name} ${mod.label} ${act}`}
                                checked={checked}
                                onChange={() => togglePerm(mod.key, act)}
                                className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Create Role Dialog */}
        <Dialog
          open={newRoleOpen}
          onClose={() => setNewRoleOpen(false)}
          title="Create Custom Role"
          footer={
            <>
              <Button variant="secondary" onClick={() => setNewRoleOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={createRole}>Create Role</Button>
            </>
          }
        >
          <div className="space-y-3">
            <FormField label="Role Name" required>
              <TextInput value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="e.g. Librarian" />
            </FormField>
            <FormField label="Description">
              <TextInput value={newRoleDesc} onChange={(e) => setNewRoleDesc(e.target.value)} />
            </FormField>
          </div>
        </Dialog>

        {/* Assign Users Drawer */}
        <Drawer
          open={!!assignRoleTarget}
          onClose={() => setAssignRoleTarget(null)}
          title={assignRoleTarget ? `Assign Users · ${assignRoleTarget.name}` : 'Assign Users'}
        >
          <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
            {managedUsers.map((u) => {
              const assigned = u.roleId === assignRoleTarget?.id;
              return (
                <div key={u.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{u.name}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{u.email} · Current: {u.roleName}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={assigned ? 'secondary' : 'primary'}
                    disabled={assigned}
                    onClick={() => assignRoleTarget && assignUserToRole(u.id, assignRoleTarget)}
                  >
                    {assigned ? 'Assigned' : 'Assign'}
                  </Button>
                </div>
              );
            })}
          </div>
        </Drawer>
      </div>
    );
  }

  // 4. ACTIVITY LOGS
  if (path === '/admin/activity') {
    const filtered = auditLogs.filter((l) => moduleFilter === 'ALL' || l.module === moduleFilter);
    const columns: DataTableColumn<AuditLogEntry>[] = [
      {key: 'timestamp', label: 'Timestamp', minWidth: 135, render: (r) => <span className="font-mono text-[11px]">{r.timestamp}</span>},
      {
        key: 'user',
        label: 'User & Role',
        minWidth: 150,
        render: (r) => (
          <div>
            <p className="font-medium text-[12px]">{r.user}</p>
            <p className="text-[11px] text-[var(--text-muted)]">{r.role}</p>
          </div>
        ),
      },
      {key: 'action', label: 'Action', minWidth: 130, render: (r) => r.action},
      {key: 'module', label: 'Module', minWidth: 105, render: (r) => r.module},
      {key: 'record', label: 'Record', minWidth: 145, render: (r) => <span className="text-[12px]">{r.record}</span>},
      {key: 'previousValue', label: 'Previous Value', minWidth: 120, render: (r) => <span className="text-[11px] font-mono text-[var(--text-muted)]">{r.previousValue ?? '—'}</span>},
      {key: 'updatedValue', label: 'Updated Value', minWidth: 120, render: (r) => <span className="text-[11px] font-mono text-[var(--text-primary)]">{r.updatedValue ?? '—'}</span>},
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Administration', onClick: () => onNavigate('/admin/users')}, {label: 'Activity Logs'}]}
          title="Activity Logs"
          description="Immutable audit log with automatic secret sanitization — passwords, tokens, and API keys are always redacted."
          primaryAction={
            <select
              aria-label="Filter by module"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
            >
              {activityModules.map((m) => <option key={m} value={m}>{m === 'ALL' ? 'All Modules' : m}</option>)}
            </select>
          }
        />
        <DataTable
          tableId="admin-audit-logs"
          data={filtered}
          columns={columns}
          searchPlaceholder="Search user, role, action, or record..."
          searchAccessor={(r) => `${r.user} ${r.role} ${r.action} ${r.module} ${r.record}`}
          exportFileName="audit-logs.csv"
        />
      </div>
    );
  }

  // 5. SETTINGS, BRANDING, NOTIFICATIONS, DEMO DATA
  const mode =
    path === '/admin/branding'
      ? 'branding'
      : path === '/admin/notifications'
        ? 'notifications'
        : path === '/admin/demo-data'
          ? 'demo-data'
          : 'settings';

  return (
    <AdminSettingsView
      mode={mode}
      settings={settings}
      onSaveSettings={onSaveSettings}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onResetDemoData={onResetDemoData}
      counts={{students: studentCount, leads: leadCount, txns: txnCount, users: managedUsers.length}}
      onNavigate={onNavigate}
      onNotify={onNotify}
    />
  );
}
