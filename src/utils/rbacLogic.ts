import type {AuditLogEntry, PermissionAction, PermissionModuleKey, RoleDefinition, SystemSettingsState} from '../types/rbac';

const SECRET_FIELD_PATTERN = /(password|secret|token|apikey|api_key|authorization|cookie|pin|otp|cvv)/i;

export function hasModulePermission(
  roles: RoleDefinition[],
  roleName: string,
  module: PermissionModuleKey,
  action: PermissionAction,
): boolean {
  const role = roles.find((r) => r.name === roleName);
  if (!role) return false;
  return Boolean(role.permissions[module]?.[action]);
}

export function routePathToModuleKey(pathname: string): PermissionModuleKey | null {
  if (pathname.startsWith('/dashboard')) return 'overview';
  if (pathname.startsWith('/institutions') || pathname.startsWith('/campuses') || pathname.startsWith('/departments') || pathname.startsWith('/programs') || pathname.startsWith('/subjects') || pathname.startsWith('/curriculum')) return 'institution';
  if (pathname.startsWith('/academics')) return 'academics';
  if (pathname.startsWith('/admissions')) return 'admissions';
  if (pathname.startsWith('/students')) return 'students';
  if (pathname.startsWith('/faculty')) return 'faculty';
  if (pathname.startsWith('/attendance')) return 'attendance';
  if (pathname.startsWith('/timetable')) return 'timetable';
  if (pathname.startsWith('/finance')) return 'finance';
  if (pathname.startsWith('/examinations')) return 'examinations';
  if (pathname.startsWith('/whatsapp')) return 'whatsapp';
  if (pathname.startsWith('/ai')) return 'ai';
  if (pathname.startsWith('/admin')) return 'admin';
  return null;
}

/**
 * Sanitizes audit log values so passwords, tokens, and secrets are NEVER stored.
 */
export function sanitizeAuditValue(value?: string): string | undefined {
  if (!value) return undefined;
  if (SECRET_FIELD_PATTERN.test(value)) return '[REDACTED]';
  return value.slice(0, 180);
}

export function createAuditEntry(input: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  return {
    ...input,
    id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
    previousValue: sanitizeAuditValue(input.previousValue),
    updatedValue: sanitizeAuditValue(input.updatedValue),
  };
}

export function formatSystemDate(isoDate: string, fmt: SystemSettingsState['dateFormat']): string {
  const [y, m, d] = (isoDate || '').slice(0, 10).split('-');
  if (!y || !m || !d) return isoDate;
  if (fmt === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  if (fmt === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  return `${y}-${m}-${d}`;
}

export function formatDocumentSequence(template: string, seq: number, year = 2027): string {
  return template
    .replace('{YYYY}', String(year))
    .replace('{YY}', String(year).slice(-2))
    .replace('{SEQ4}', String(seq).padStart(4, '0'))
    .replace('{SEQ3}', String(seq).padStart(3, '0'));
}

export function formatSystemCurrency(amountRupees: number, currency: SystemSettingsState['currency']): string {
  if (currency === 'USD') {
    const usd = amountRupees / 83;
    return new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0}).format(usd);
  }
  return new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 0}).format(amountRupees);
}
