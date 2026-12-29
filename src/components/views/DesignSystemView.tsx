import {useState} from 'react';
import {Check, Copy, Moon, Sun} from 'lucide-react';
import type {ThemeMode} from '../../types';
import {FormField, SearchableSelect, TextInput} from '../ui/FormControls';
import {Button, PageHeader, StatusText} from '../ui/Primitives';

const LIGHT_TOKENS = [
  {name: 'Primary Blue', hex: '#2563EB', usage: 'Primary CTAs, active tabs'},
  {name: 'Primary Hover', hex: '#1D4ED8', usage: 'Hover state'},
  {name: 'Primary Light', hex: '#EFF6FF', usage: 'Active nav & row selection'},
  {name: 'Secondary Indigo', hex: '#4F46E5', usage: 'Secondary chart series'},
  {name: 'Background', hex: '#F6F8FC', usage: 'Main application canvas'},
  {name: 'Surface', hex: '#FFFFFF', usage: 'Tables, panels, top bar'},
  {name: 'Primary Text', hex: '#0F172A', usage: 'Headings & data values'},
  {name: 'Secondary Text', hex: '#64748B', usage: 'Labels & descriptions'},
  {name: 'Muted Text', hex: '#94A3B8', usage: 'Placeholders & subtle metadata'},
  {name: 'Border', hex: '#E2E8F0', usage: 'Hairline structural dividers'},
  {name: 'Success', hex: '#16A34A', usage: 'Paid, Active, Verified'},
  {name: 'Warning', hex: '#D97706', usage: 'Partial, Late, Pending'},
  {name: 'Danger', hex: '#DC2626', usage: 'Overdue, Absent, Error'},
  {name: 'Information', hex: '#0284C7', usage: 'Excused, Informational'},
];

const DARK_TOKENS = [
  {name: 'Background', hex: '#0B1120', usage: 'Main canvas'},
  {name: 'Surface', hex: '#111827', usage: 'Cards, sidebar, top bar'},
  {name: 'Elevated Surface', hex: '#1E293B', usage: 'Table headers, popovers'},
  {name: 'Border', hex: '#293548', usage: 'Hairline structural dividers'},
  {name: 'Primary Text', hex: '#F8FAFC', usage: 'Headings & primary content'},
  {name: 'Secondary Text', hex: '#94A3B8', usage: 'Labels & muted content'},
  {name: 'Primary', hex: '#60A5FA', usage: 'Primary CTAs & active indicators'},
];

export function DesignSystemView({
  theme,
  onToggleTheme,
}: {
  theme: ThemeMode;
  onToggleTheme: () => void;
}) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [sampleSelect, setSampleSelect] = useState('btech');

  const copyHex = (hex: string) => {
    navigator.clipboard?.writeText(hex).catch(() => undefined);
    setCopiedHex(hex);
    window.setTimeout(() => setCopiedHex(null), 1600);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        breadcrumbs={[{label: 'Operations'}, {label: 'Design System'}]}
        title="GyanVaniAI Campus Visual System"
        description="Unified color tokens, typography scale, spacing rhythm, and reusable component specifications across every module."
        primaryAction={
          <Button
            variant="secondary"
            icon={theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            onClick={onToggleTheme}
          >
            Preview {theme === 'dark' ? 'Light' : 'Dark'} theme
          </Button>
        }
      />

      {/* Light Theme Tokens */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Light theme palette</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {LIGHT_TOKENS.map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => copyHex(t.hex)}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3 text-left flex items-center gap-3 hover:border-[var(--primary)] transition-colors"
            >
              <span
                className="w-10 h-10 rounded-md border border-[var(--border-default)] shrink-0"
                style={{backgroundColor: t.hex}}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">{t.name}</p>
                <p className="text-[12px] font-mono text-[var(--text-secondary)] flex items-center gap-1">
                  {t.hex}
                  {copiedHex === t.hex ? (
                    <Check className="w-3 h-3 text-[var(--success)]" />
                  ) : (
                    <Copy className="w-3 h-3 text-[var(--text-muted)]" />
                  )}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Dark Theme Tokens */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">Dark theme palette</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DARK_TOKENS.map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => copyHex(t.hex)}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3 text-left flex items-center gap-3 hover:border-[var(--primary)] transition-colors"
            >
              <span
                className="w-10 h-10 rounded-md border border-[var(--border-default)] shrink-0"
                style={{backgroundColor: t.hex}}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">{t.name}</p>
                <p className="text-[12px] font-mono text-[var(--text-secondary)] flex items-center gap-1">
                  {t.hex}
                  {copiedHex === t.hex ? (
                    <Check className="w-3 h-3 text-[var(--success)]" />
                  ) : (
                    <Copy className="w-3 h-3 text-[var(--text-muted)]" />
                  )}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Typography Scale */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-default)]">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Typography scale (Inter + JetBrains Mono)</h2>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {[
            {role: 'Page heading', spec: '26px / SemiBold / -0.02em', sample: 'Campus Overview', cls: 'text-[26px] font-semibold tracking-[-0.02em]'},
            {role: 'Section heading', spec: '18px / SemiBold / -0.015em', sample: 'Enrollment trajectory', cls: 'text-[18px] font-semibold tracking-[-0.015em]'},
            {role: 'Card heading', spec: '16px / SemiBold', sample: 'Fee collections', cls: 'text-[16px] font-semibold'},
            {role: 'Body text', spec: '14px / Regular', sample: 'Track prospective inquiries from initial contact through enrollment.', cls: 'text-[14px]'},
            {role: 'Table & labels', spec: '13px / Medium', sample: 'B.Tech Computer Science · Section A', cls: 'text-[13px] font-medium'},
            {role: 'Supporting / Tabular', spec: '12px / Mono tabular-nums', sample: 'GV-26-0104 · $6,400 · 94.8%', cls: 'text-[12px] font-mono tabular-nums text-[var(--text-secondary)]'},
          ].map((row) => (
            <div key={row.role} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="w-48 shrink-0">
                <p className="text-[13px] font-medium text-[var(--text-primary)]">{row.role}</p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">{row.spec}</p>
              </div>
              <p className={`flex-1 min-w-0 truncate text-[var(--text-primary)] ${row.cls}`}>{row.sample}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Component Samples */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Buttons & semantic statuses</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary">Primary action</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" loading>Saving</Button>
          </div>
          <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap gap-5">
            <StatusText label="Paid / Active" tone="success" />
            <StatusText label="Partial / Pending" tone="warning" />
            <StatusText label="Overdue / Alert" tone="danger" />
            <StatusText label="Excused / Info" tone="info" />
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Form controls</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Student email" required hint="Used for portal alerts">
              <TextInput placeholder="student@gyanvani.edu" />
            </FormField>
            <FormField label="Searchable select" required>
              <SearchableSelect
                value={sampleSelect}
                onChange={setSampleSelect}
                options={[
                  {value: 'btech', label: 'B.Tech Computer Science'},
                  {value: 'msc', label: 'M.Sc Data Science'},
                  {value: 'mba', label: 'MBA General Management'},
                ]}
              />
            </FormField>
          </div>
        </section>
      </div>
    </div>
  );
}
