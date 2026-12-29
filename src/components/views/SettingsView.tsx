import {useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {ACADEMIC_SESSIONS, CAMPUSES} from '../../data/seedData';
import type {CampusId, ThemeMode} from '../../types';
import {Button, ConfirmDialog, PageHeader} from '../ui/Primitives';

export function SettingsView({
  theme,
  onToggleTheme,
  campusId,
  onCampusChange,
  session,
  onSessionChange,
  onResetDemoData,
}: {
  theme: ThemeMode;
  onToggleTheme: () => void;
  campusId: CampusId;
  onCampusChange: (c: CampusId) => void;
  session: string;
  onSessionChange: (s: string) => void;
  onResetDemoData: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        breadcrumbs={[{label: 'Operations'}, {label: 'Settings'}]}
        title="Campus Settings"
        description="Manage workspace defaults, theme appearance, academic session context, and local demo records."
      />

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">Interface appearance</h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Current theme: {theme === 'dark' ? 'Dark (#0B1120)' : 'Light (#F6F8FC)'}.
            </p>
          </div>
          <Button variant="secondary" onClick={onToggleTheme}>
            Switch to {theme === 'dark' ? 'Light' : 'Dark'} mode
          </Button>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">Default campus filter</h2>
            <p className="text-[13px] text-[var(--text-secondary)]">Scope dashboards and tables to a specific campus.</p>
          </div>
          <select
            aria-label="Default campus"
            value={campusId}
            onChange={(e) => onCampusChange(e.target.value as CampusId)}
            className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[13px] text-[var(--text-primary)]"
          >
            <option value="all">All Campuses</option>
            {CAMPUSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.city})
              </option>
            ))}
          </select>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">Active academic session</h2>
            <p className="text-[13px] text-[var(--text-secondary)]">Used when posting receipts and reviewing term analytics.</p>
          </div>
          <select
            aria-label="Active academic session"
            value={session}
            onChange={(e) => onSessionChange(e.target.value)}
            className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[13px] text-[var(--text-primary)] tabular-nums"
          >
            {ACADEMIC_SESSIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">Reset workspace data</h2>
            <p className="text-[13px] text-[var(--text-secondary)]">Restore initial seed records for students, CRM leads, attendance, timetable, and ledger.</p>
          </div>
          <Button variant="danger" icon={<RotateCcw className="w-4 h-4" />} onClick={() => setConfirmReset(true)}>
            Reset data
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all campus workspace data?"
        description="Any students added, payments recorded, attendance edits, or CRM changes stored locally will be restored to default seed data."
        confirmLabel="Reset workspace"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          onResetDemoData();
        }}
      />
    </div>
  );
}
