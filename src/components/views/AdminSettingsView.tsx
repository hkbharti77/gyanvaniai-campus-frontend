import {useState} from 'react';
import {RotateCcw, Save} from 'lucide-react';
import {ACADEMIC_SESSIONS, CAMPUSES} from '../../data/seedData';
import type {CampusId, ThemeMode} from '../../types';
import type {SystemSettingsState} from '../../types/rbac';
import {formatDocumentSequence, formatSystemDate} from '../../utils/rbacLogic';
import {FormField, SelectField, TextInput} from '../ui/FormControls';
import {Button, ConfirmDialog, PageHeader, StatStrip} from '../ui/Primitives';

const BRAND_SWATCHES = ['#2563EB', '#0D9488', '#4F46E5', '#DC2626', '#D97706', '#0F172A'];
const TIME_ZONES = ['Asia/Kolkata (IST)', 'UTC', 'America/New_York (EST)', 'Europe/London (GMT)', 'Asia/Dubai (GST)', 'Asia/Singapore (SGT)'];

export function AdminSettingsView({
  mode = 'settings',
  settings,
  onSaveSettings,
  theme,
  onToggleTheme,
  onResetDemoData,
  counts,
  onNavigate,
  onNotify,
}: {
  mode?: 'settings' | 'branding' | 'notifications' | 'demo-data';
  settings: SystemSettingsState;
  onSaveSettings: (next: SystemSettingsState, changedLabel: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onResetDemoData: () => void;
  counts: {students: number; leads: number; txns: number; users: number};
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [draft, setDraft] = useState<SystemSettingsState>(settings);
  const [confirmReset, setConfirmReset] = useState(false);

  const commit = (label: string) => {
    onSaveSettings(draft, label);
    onNotify(`Saved ${label}.`);
  };

  if (mode === 'demo-data') {
    return (
      <div className="space-y-5 max-w-3xl">
        <PageHeader
          breadcrumbs={[{label: 'Administration', onClick: () => onNavigate('/admin/users')}, {label: 'Demo Data Management'}]}
          title="Demo Data Management"
          description="Inspect locally persisted record counts or restore default seed data across all modules."
        />
        <StatStrip
          items={[
            {label: 'Students', value: String(counts.students)},
            {label: 'CRM Leads', value: String(counts.leads)},
            {label: 'Transactions', value: String(counts.txns)},
            {label: 'Staff & Portal Users', value: String(counts.users)},
          ]}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold">Reset workspace to seed state</p>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
              Restores students, admissions, academics, attendance, timetable, fees, exams, WhatsApp, AI assistant, RBAC, and settings.
            </p>
          </div>
          <Button variant="danger" icon={<RotateCcw className="w-4 h-4" />} onClick={() => setConfirmReset(true)}>
            Reset Demo Data
          </Button>
        </div>
        <ConfirmDialog
          open={confirmReset}
          title="Reset all campus workspace data?"
          description="All locally persisted edits across every module will be restored to default seed data."
          confirmLabel="Reset Workspace"
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            setConfirmReset(false);
            onResetDemoData();
          }}
        />
      </div>
    );
  }

  if (mode === 'branding') {
    return (
      <div className="space-y-5 max-w-2xl">
        <PageHeader
          breadcrumbs={[{label: 'Administration', onClick: () => onNavigate('/admin/users')}, {label: 'Institution Branding'}]}
          title="Institution Branding"
          description="Customize display identity applied live across sidebar navigation, dashboards, and document headers."
          primaryAction={
            <Button variant="primary" icon={<Save className="w-4 h-4" />} onClick={() => commit('Institution Branding')}>
              Save Branding
            </Button>
          }
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-4">
          <FormField label="Institution Name">
            <TextInput value={draft.institutionName} onChange={(e) => setDraft({...draft, institutionName: e.target.value})} />
          </FormField>
          <FormField label="Tagline">
            <TextInput value={draft.institutionTagline} onChange={(e) => setDraft({...draft, institutionTagline: e.target.value})} />
          </FormField>
          <div className="space-y-2">
            <label className="text-[12px] font-medium text-[var(--text-secondary)]">Primary Brand Color</label>
            <div className="flex flex-wrap items-center gap-2">
              {BRAND_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setDraft({...draft, brandColor: hex})}
                  className={`w-7 h-7 rounded-full border-2 ${draft.brandColor === hex ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'}`}
                  style={{backgroundColor: hex}}
                  aria-label={`Brand color ${hex}`}
                />
              ))}
              <input
                type="color"
                value={draft.brandColor}
                onChange={(e) => setDraft({...draft, brandColor: e.target.value})}
                className="w-8 h-8 rounded border border-[var(--border-default)] bg-transparent cursor-pointer"
                aria-label="Custom brand color"
              />
              <span className="font-mono text-[12px] text-[var(--text-secondary)]">{draft.brandColor}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'notifications') {
    const items: Array<{key: 'notifyOnPayment' | 'notifyOnShortAttendance' | 'notifyOnResultPublished'; label: string; desc: string}> = [
      {key: 'notifyOnPayment', label: 'Payment Receipts', desc: 'Send confirmation notice whenever a fee payment settles.'},
      {key: 'notifyOnShortAttendance', label: 'Short Attendance Alerts', desc: 'Alert faculty and guardians when attendance dips below minimum threshold.'},
      {key: 'notifyOnResultPublished', label: 'Result Published Notices', desc: 'Notify students and trigger configured automations upon result publication.'},
    ];
    return (
      <div className="space-y-5 max-w-2xl">
        <PageHeader
          breadcrumbs={[{label: 'Administration', onClick: () => onNavigate('/admin/users')}, {label: 'Notification Preferences'}]}
          title="Notification Preferences"
          description="Global event-driven notification switches persisted in workspace settings."
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {items.map((it) => (
            <div key={it.key} className="px-5 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-[14px] font-medium">{it.label}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{it.desc}</p>
              </div>
              <Button
                size="sm"
                variant={draft[it.key] ? 'primary' : 'secondary'}
                onClick={() => {
                  const next = {...draft, [it.key]: !draft[it.key]};
                  setDraft(next);
                  onSaveSettings(next, it.label);
                  onNotify(`${next[it.key] ? 'Enabled' : 'Disabled'} ${it.label}.`, 'info');
                }}
              >
                {draft[it.key] ? 'Enabled' : 'Disabled'}
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // FULL SYSTEM SETTINGS PAGE (/admin/settings)
  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        breadcrumbs={[{label: 'Administration', onClick: () => onNavigate('/admin/users')}, {label: 'System Settings'}]}
        title="System Settings"
        description="Configure branding, regional formats, numbering sequences, attendance rules, notifications, theme, and demo data."
        secondaryActions={
          <Button variant="secondary" onClick={() => setDraft(settings)}>
            Revert Unsaved
          </Button>
        }
        primaryAction={
          <Button variant="primary" icon={<Save className="w-4 h-4" />} onClick={() => commit('System Settings')}>
            Save All Settings
          </Button>
        }
      />

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
        <h2 className="text-[15px] font-semibold">Institution Branding</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Institution Name">
            <TextInput value={draft.institutionName} onChange={(e) => setDraft({...draft, institutionName: e.target.value})} />
          </FormField>
          <FormField label="Institution Tagline">
            <TextInput value={draft.institutionTagline} onChange={(e) => setDraft({...draft, institutionTagline: e.target.value})} />
          </FormField>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-[var(--text-secondary)] mr-1">Brand Accent:</span>
          {BRAND_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setDraft({...draft, brandColor: hex})}
              className={`w-6 h-6 rounded-full border-2 ${draft.brandColor === hex ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'}`}
              style={{backgroundColor: hex}}
              aria-label={`Color ${hex}`}
            />
          ))}
          <input type="color" value={draft.brandColor} onChange={(e) => setDraft({...draft, brandColor: e.target.value})} className="w-7 h-7 rounded border border-[var(--border-default)] cursor-pointer bg-transparent" aria-label="Custom brand color" />
        </div>
      </section>

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
        <h2 className="text-[15px] font-semibold">Regional Formats & Academic Defaults</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Date Format" hint={`Preview: ${formatSystemDate('2026-12-28', draft.dateFormat)}`}>
            <SelectField value={draft.dateFormat} onChange={(e) => setDraft({...draft, dateFormat: e.target.value as SystemSettingsState['dateFormat']})}>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            </SelectField>
          </FormField>
          <FormField label="Time Zone">
            <SelectField value={draft.timeZone} onChange={(e) => setDraft({...draft, timeZone: e.target.value})}>
              {TIME_ZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </SelectField>
          </FormField>
          <FormField label="Currency">
            <SelectField value={draft.currency} onChange={(e) => setDraft({...draft, currency: e.target.value as SystemSettingsState['currency']})}>
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
            </SelectField>
          </FormField>
          <FormField label="Default Academic Session">
            <SelectField value={draft.defaultSession} onChange={(e) => setDraft({...draft, defaultSession: e.target.value})}>
              {ACADEMIC_SESSIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </SelectField>
          </FormField>
          <FormField label="Default Campus Scope">
            <SelectField value={draft.defaultCampusId} onChange={(e) => setDraft({...draft, defaultCampusId: e.target.value as CampusId})}>
              <option value="all">All Campuses</option>
              {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
          </FormField>
        </div>
      </section>

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
        <h2 className="text-[15px] font-semibold">Document Numbering & Attendance Rules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Admission Number Format" hint={`Sample: ${formatDocumentSequence(draft.admissionNumberFormat, 42, 2027)}`}>
            <TextInput value={draft.admissionNumberFormat} onChange={(e) => setDraft({...draft, admissionNumberFormat: e.target.value})} className="font-mono" />
          </FormField>
          <FormField label="Receipt Number Format" hint={`Sample: ${formatDocumentSequence(draft.receiptNumberFormat, 108, 2027)}`}>
            <TextInput value={draft.receiptNumberFormat} onChange={(e) => setDraft({...draft, receiptNumberFormat: e.target.value})} className="font-mono" />
          </FormField>
          <FormField label="Minimum Attendance Threshold (%)">
            <TextInput
              type="number"
              min={50}
              max={100}
              value={draft.minAttendancePercent}
              onChange={(e) => setDraft({...draft, minAttendancePercent: Math.max(50, Math.min(100, Number(e.target.value) || 75))})}
              className="font-mono"
            />
          </FormField>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.allowFacultyEditLockedAttendance}
                onChange={(e) => setDraft({...draft, allowFacultyEditLockedAttendance: e.target.checked})}
                className="w-4 h-4 accent-[var(--primary)]"
              />
              Allow faculty to edit locked attendance sheets
            </label>
          </div>
        </div>
      </section>

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
        <h2 className="text-[15px] font-semibold">Notification Preferences & Theme</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
          <label className="flex items-center gap-2 p-3 rounded border border-[var(--border-subtle)] cursor-pointer">
            <input type="checkbox" checked={draft.notifyOnPayment} onChange={(e) => setDraft({...draft, notifyOnPayment: e.target.checked})} className="w-4 h-4 accent-[var(--primary)]" />
            Payment receipts
          </label>
          <label className="flex items-center gap-2 p-3 rounded border border-[var(--border-subtle)] cursor-pointer">
            <input type="checkbox" checked={draft.notifyOnShortAttendance} onChange={(e) => setDraft({...draft, notifyOnShortAttendance: e.target.checked})} className="w-4 h-4 accent-[var(--primary)]" />
            Short attendance alerts
          </label>
          <label className="flex items-center gap-2 p-3 rounded border border-[var(--border-subtle)] cursor-pointer">
            <input type="checkbox" checked={draft.notifyOnResultPublished} onChange={(e) => setDraft({...draft, notifyOnResultPublished: e.target.checked})} className="w-4 h-4 accent-[var(--primary)]" />
            Result published notices
          </label>
        </div>
        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)]">
          <div className="text-[13px]">
            <span className="font-medium">Active Theme: </span>
            <span className="text-[var(--text-secondary)] capitalize">{theme} mode</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onToggleTheme}>
              Switch to {theme === 'dark' ? 'Light' : 'Dark'}
            </Button>
            <Button variant="danger" size="sm" icon={<RotateCcw className="w-3.5 h-3.5" />} onClick={() => setConfirmReset(true)}>
              Reset Demo Data
            </Button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all campus workspace data?"
        description="All locally persisted records and settings will be restored to seed defaults."
        confirmLabel="Reset Workspace"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          onResetDemoData();
        }}
      />
    </div>
  );
}
