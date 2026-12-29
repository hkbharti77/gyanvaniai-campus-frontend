import {useMemo, useState} from 'react';
import {CalendarDays, ChevronLeft, ChevronRight, Copy, Layers, Lock, Play, Plus, Trash2} from 'lucide-react';
import type {
  OrgBatch,
  OrgCalendarEvent,
  OrgCampus,
  OrgProgram,
  OrgSection,
  OrgSemester,
  OrgSession,
} from '../../types/academicOrg';
import {
  checkBatchDeleteDependencies,
  checkSectionDeleteDependencies,
  checkSemesterDeleteDependencies,
  checkSessionDeleteDependencies,
  duplicateSessionConfig,
  generateSemestersForBatch,
  isDuplicateCode,
  isValidDateRange,
  normalizeCode,
  validateSessionInput,
  type DependencyContext,
} from '../../utils/academicOrgLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {DateInput, FormField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';
import {BlockedDialog} from './InstitutionCampusModule';

interface AcademicSessionModuleProps {
  path: string;
  campuses: OrgCampus[];
  programs: OrgProgram[];
  sessions: OrgSession[];
  onSessionsChange: (next: OrgSession[]) => void;
  batches: OrgBatch[];
  onBatchesChange: (next: OrgBatch[]) => void;
  semesters: OrgSemester[];
  onSemestersChange: (next: OrgSemester[]) => void;
  sections: OrgSection[];
  onSectionsChange: (next: OrgSection[]) => void;
  calendarEvents: OrgCalendarEvent[];
  onCalendarEventsChange: (next: OrgCalendarEvent[]) => void;
  facultyNames: string[];
  depCtx: DependencyContext;
  onSyncActiveSessionName: (name: string) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AcademicSessionModule({
  path,
  campuses,
  programs,
  sessions,
  onSessionsChange,
  batches,
  onBatchesChange,
  semesters,
  onSemestersChange,
  sections,
  onSectionsChange,
  calendarEvents,
  onCalendarEventsChange,
  facultyNames,
  depCtx,
  onSyncActiveSessionName,
  onNavigate,
  onNotify,
}: AcademicSessionModuleProps) {
  const [blockedDialog, setBlockedDialog] = useState<{title: string; entityName: string; reasons: string[]} | null>(null);

  // Session drawer
  const [sesDrawer, setSesDrawer] = useState(false);
  const [sesForm, setSesForm] = useState<Omit<OrgSession, 'id'>>({
    name: '',
    startDate: '2027-07-15',
    endDate: '2028-06-15',
    admissionStartDate: '2027-02-01',
    admissionEndDate: '2027-08-20',
    isCurrent: false,
    status: 'Draft',
    scopeCampusId: 'all',
  });
  const [sesErr, setSesErr] = useState<Record<string, string>>({});

  // Batch drawer
  const [batDrawer, setBatDrawer] = useState(false);
  const [batForm, setBatForm] = useState({name: '', code: '', programId: programs[0]?.id ?? '', sessionId: sessions[0]?.id ?? '', startYear: 2027, endYear: 2031});
  const [batErr, setBatErr] = useState<Record<string, string>>({});

  // Generate semesters drawer
  const [genBatchId, setGenBatchId] = useState(batches[0]?.id ?? '');

  // Section drawer
  const [secDrawer, setSecDrawer] = useState(false);
  const [secForm, setSecForm] = useState({name: 'Section C', code: '', semesterId: semesters[0]?.id ?? '', classTeacher: facultyNames[0] ?? '', capacity: 60});
  const [secErr, setSecErr] = useState<Record<string, string>>({});

  // Calendar state
  const [calView, setCalView] = useState<'month' | 'week' | 'agenda'>('month');
  const [calMonth, setCalMonth] = useState(() => ({year: 2027, month: 0})); // January 2027
  const [calCatFilter, setCalCatFilter] = useState<'all' | OrgCalendarEvent['category']>('all');
  const [evDrawer, setEvDrawer] = useState(false);
  const [evForm, setEvForm] = useState<{title: string; date: string; endDate: string; startTime: string; category: OrgCalendarEvent['category']; campusId: string; description: string}>({
    title: '',
    date: '2027-01-18',
    endDate: '',
    startTime: '09:30',
    category: 'Academic',
    campusId: 'all',
    description: '',
  });
  const [evErr, setEvErr] = useState<Record<string, string>>({});

  const visibleEvents = useMemo(
    () => (calCatFilter === 'all' ? calendarEvents : calendarEvents.filter((e) => e.category === calCatFilter)),
    [calendarEvents, calCatFilter],
  );

  // ==================== /academics/sessions ====================
  if (path === '/academics/sessions') {
    const saveSession = () => {
      const errs = validateSessionInput(sesForm, sessions);
      setSesErr(errs);
      if (Object.keys(errs).length > 0) return;

      const created: OrgSession = {...sesForm, id: `ses-${Date.now()}`, name: sesForm.name.trim()};
      onSessionsChange([created, ...sessions]);
      if (created.isCurrent) onSyncActiveSessionName(created.name);
      onNotify(`Created academic session "${created.name}".`);
      setSesDrawer(false);
    };

    const activateSession = (target: OrgSession) => {
      if (target.status === 'Closed') {
        onNotify('Cannot activate a closed session. Duplicate it to start a new year.', 'error');
        return;
      }
      const next = sessions.map((s) => {
        if (s.id === target.id) return {...s, status: 'Active' as const, isCurrent: true};
        if (s.scopeCampusId === target.scopeCampusId || s.scopeCampusId === 'all' || target.scopeCampusId === 'all') {
          return {...s, isCurrent: false};
        }
        return s;
      });
      onSessionsChange(next);
      onSyncActiveSessionName(target.name.replace(/^Academic Year\s+/i, ''));
      onNotify(`Activated "${target.name}" as the current session.`);
    };

    const closeSession = (target: OrgSession) => {
      onSessionsChange(sessions.map((s) => (s.id === target.id ? {...s, status: 'Closed', isCurrent: false} : s)));
      onNotify(`Closed academic session "${target.name}".`, 'info');
    };

    const duplicateSession = (target: OrgSession) => {
      const dup = duplicateSessionConfig(target, `${target.name} (Copy)`, 1);
      onSessionsChange([dup, ...sessions]);
      onNotify(`Duplicated configuration into draft "${dup.name}".`);
    };

    const columns: DataTableColumn<OrgSession>[] = [
      {
        key: 'name',
        label: 'Session',
        minWidth: 210,
        sortable: true,
        sortAccessor: (r) => r.name,
        render: (r) => (
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium text-[var(--text-primary)]">{r.name}</p>
              {r.isCurrent && <span className="text-[11px] font-semibold text-[var(--primary)]">· Current</span>}
            </div>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Scope: {r.scopeCampusId === 'all' ? 'All Campuses' : campuses.find((c) => c.id === r.scopeCampusId)?.name ?? r.scopeCampusId}
            </p>
          </div>
        ),
      },
      {key: 'dates', label: 'Session Dates', minWidth: 185, render: (r) => <span className="font-mono text-[12px]">{r.startDate} → {r.endDate}</span>},
      {key: 'admDates', label: 'Admission Window', minWidth: 185, render: (r) => <span className="font-mono text-[12px]">{r.admissionStartDate} → {r.admissionEndDate}</span>},
      {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : r.status === 'Draft' ? 'info' : 'neutral'} />},
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Academics'}, {label: 'Academic Sessions'}]}
          title="Academic Sessions"
          description="Create, activate, close, and duplicate academic year configurations with overlap protection."
          primaryAction={
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setSesForm({name: 'Academic Year 2028–29', startDate: '2028-07-15', endDate: '2029-06-15', admissionStartDate: '2028-02-01', admissionEndDate: '2028-08-20', isCurrent: false, status: 'Draft', scopeCampusId: 'all'});
                setSesErr({});
                setSesDrawer(true);
              }}
            >
              Create session
            </Button>
          }
        />
        <StatStrip
          items={[
            {label: 'Current session', value: sessions.find((s) => s.isCurrent)?.name.replace('Academic Year ', '') ?? 'None'},
            {label: 'Total sessions', value: String(sessions.length)},
            {label: 'Linked batches', value: String(batches.length)},
            {label: 'Generated semesters', value: String(semesters.length)},
          ]}
        />
        <DataTable
          tableId="mod3-sessions"
          data={sessions}
          columns={columns}
          searchPlaceholder="Search sessions..."
          searchAccessor={(r) => `${r.name} ${r.status} ${r.startDate}`}
          rowActions={[
            {label: 'Activate as current', icon: <Play className="w-3.5 h-3.5" />, onClick: (r) => activateSession(r)},
            {label: 'Duplicate config', icon: <Copy className="w-3.5 h-3.5" />, onClick: (r) => duplicateSession(r)},
            {label: 'Close session', icon: <Lock className="w-3.5 h-3.5" />, onClick: (r) => closeSession(r)},
            {
              label: 'Delete',
              danger: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                const check = checkSessionDeleteDependencies(r, depCtx);
                if (!check.allowed) {
                  setBlockedDialog({title: 'Cannot delete academic session', entityName: r.name, reasons: check.reasons});
                  return;
                }
                onSessionsChange(sessions.filter((s) => s.id !== r.id));
                onNotify(`Deleted session ${r.name}.`, 'info');
              },
            },
          ]}
          exportFileName="academic-sessions.csv"
        />

        <Drawer
          open={sesDrawer}
          onClose={() => setSesDrawer(false)}
          title="Create academic session"
          widthClass="sm:max-w-[540px]"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSesDrawer(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveSession}>Save session</Button>
            </>
          }
        >
          <div className="space-y-4">
            <FormField label="Session Name" required error={sesErr.name}><TextInput value={sesForm.name} onChange={(e) => setSesForm((f) => ({...f, name: e.target.value}))} error={!!sesErr.name} /></FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Start Date" required><DateInput value={sesForm.startDate} onChange={(e) => setSesForm((f) => ({...f, startDate: e.target.value}))} /></FormField>
              <FormField label="End Date" required error={sesErr.endDate}><DateInput value={sesForm.endDate} onChange={(e) => setSesForm((f) => ({...f, endDate: e.target.value}))} error={!!sesErr.endDate} /></FormField>
              <FormField label="Admission Start" required error={sesErr.admissionStartDate}><DateInput value={sesForm.admissionStartDate} onChange={(e) => setSesForm((f) => ({...f, admissionStartDate: e.target.value}))} error={!!sesErr.admissionStartDate} /></FormField>
              <FormField label="Admission End" required error={sesErr.admissionEndDate}><DateInput value={sesForm.admissionEndDate} onChange={(e) => setSesForm((f) => ({...f, admissionEndDate: e.target.value}))} error={!!sesErr.admissionEndDate} /></FormField>
            </div>
            <FormField label="Campus Scope">
              <select value={sesForm.scopeCampusId} onChange={(e) => setSesForm((f) => ({...f, scopeCampusId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option value="all">All Campuses</option>
                {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </FormField>
            <label className="flex items-start gap-2.5 text-[13px] cursor-pointer">
              <input type="checkbox" checked={sesForm.isCurrent} onChange={(e) => setSesForm((f) => ({...f, isCurrent: e.target.checked, status: e.target.checked ? 'Active' : f.status}))} className="mt-1 accent-[var(--primary)]" />
              <span>Set as current active session (checks for conflicting current sessions in same scope)</span>
            </label>
            {sesErr.isCurrent && <p className="text-[12px] text-[var(--danger)]" role="alert">{sesErr.isCurrent}</p>}
          </div>
        </Drawer>
        <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
      </div>
    );
  }

  // ==================== /academics/batches ====================
  if (path === '/academics/batches') {
    const saveBatch = () => {
      const errs: Record<string, string> = {};
      if (!batForm.name.trim()) errs.name = 'Batch name is required.';
      if (!batForm.code.trim()) errs.code = 'Batch code is required.';
      else if (isDuplicateCode(batches, batForm.code)) errs.code = `Code "${normalizeCode(batForm.code)}" already exists.`;
      if (batForm.endYear <= batForm.startYear) errs.endYear = 'End year must be after start year.';
      setBatErr(errs);
      if (Object.keys(errs).length > 0) return;

      const created: OrgBatch = {
        id: `bat-${Date.now()}`,
        name: batForm.name.trim(),
        code: normalizeCode(batForm.code),
        programId: batForm.programId,
        sessionId: batForm.sessionId,
        startYear: Number(batForm.startYear),
        endYear: Number(batForm.endYear),
        status: 'Active',
      };
      onBatchesChange([created, ...batches]);
      onNotify(`Created batch ${created.name}.`);
      setBatDrawer(false);
    };

    const handleGenForBatch = (batch: OrgBatch) => {
      const prog = programs.find((p) => p.id === batch.programId);
      const ses = sessions.find((s) => s.id === batch.sessionId) ?? sessions[0];
      if (!prog || !ses) return;
      const generated = generateSemestersForBatch(batch, prog, ses, semesters);
      if (generated.length === 0) {
        onNotify(`All ${prog.semesters} semesters already exist for ${batch.code}.`, 'info');
        return;
      }
      onSemestersChange([...semesters, ...generated]);
      onNotify(`Generated ${generated.length} semester(s) for ${batch.name}.`);
    };

    const columns: DataTableColumn<OrgBatch>[] = [
      {key: 'code', label: 'Code', minWidth: 110, render: (r) => <span className="font-mono text-[12px] font-medium">{r.code}</span>},
      {key: 'name', label: 'Batch', minWidth: 200, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'program', label: 'Program', minWidth: 190, render: (r) => programs.find((p) => p.id === r.programId)?.name ?? '—'},
      {key: 'years', label: 'Cohort Years', minWidth: 120, render: (r) => <span className="font-mono text-[12px]">{r.startYear}–{r.endYear}</span>},
      {key: 'sems', label: 'Semesters', align: 'right', minWidth: 100, render: (r) => semesters.filter((s) => s.batchId === r.id).length},
      {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : 'neutral'} />},
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Academics', onClick: () => onNavigate('/academics/sessions')}, {label: 'Batches'}]}
          title="Batches"
          description="Create multi-year student cohorts and generate their semester sequences in one click."
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => {setBatErr({}); setBatDrawer(true);}}>Create batch</Button>}
        />
        <DataTable
          tableId="mod3-batches"
          data={batches}
          columns={columns}
          searchPlaceholder="Search batches or codes..."
          searchAccessor={(r) => `${r.name} ${r.code}`}
          rowActions={[
            {label: 'Generate semesters', icon: <Layers className="w-3.5 h-3.5" />, onClick: (r) => handleGenForBatch(r)},
            {
              label: 'Delete',
              danger: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                const check = checkBatchDeleteDependencies(r, depCtx);
                if (!check.allowed) {
                  setBlockedDialog({title: 'Cannot delete batch', entityName: r.name, reasons: check.reasons});
                  return;
                }
                onBatchesChange(batches.filter((b) => b.id !== r.id));
                onNotify(`Deleted batch ${r.name}.`, 'info');
              },
            },
          ]}
          exportFileName="batches.csv"
        />
        <Drawer
          open={batDrawer}
          onClose={() => setBatDrawer(false)}
          title="Create batch"
          footer={
            <>
              <Button variant="secondary" onClick={() => setBatDrawer(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveBatch}>Save batch</Button>
            </>
          }
        >
          <div className="space-y-4">
            <FormField label="Batch Name" required error={batErr.name}><TextInput value={batForm.name} onChange={(e) => setBatForm((f) => ({...f, name: e.target.value}))} placeholder="B.Tech CS 2027–31" error={!!batErr.name} /></FormField>
            <FormField label="Batch Code" required error={batErr.code}><TextInput value={batForm.code} onChange={(e) => setBatForm((f) => ({...f, code: e.target.value}))} placeholder="CSE-2731" className="font-mono uppercase" error={!!batErr.code} /></FormField>
            <FormField label="Program">
              <select value={batForm.programId} onChange={(e) => setBatForm((f) => ({...f, programId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </FormField>
            <FormField label="Academic Session">
              <select value={batForm.sessionId} onChange={(e) => setBatForm((f) => ({...f, sessionId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                {sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Start Year"><TextInput type="number" value={batForm.startYear} onChange={(e) => setBatForm((f) => ({...f, startYear: Number(e.target.value)}))} /></FormField>
              <FormField label="End Year" error={batErr.endYear}><TextInput type="number" value={batForm.endYear} onChange={(e) => setBatForm((f) => ({...f, endYear: Number(e.target.value)}))} error={!!batErr.endYear} /></FormField>
            </div>
          </div>
        </Drawer>
        <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
      </div>
    );
  }

  // ==================== /academics/semesters ====================
  if (path === '/academics/semesters') {
    const runGenerator = () => {
      const batch = batches.find((b) => b.id === genBatchId);
      if (!batch) return;
      const prog = programs.find((p) => p.id === batch.programId);
      const ses = sessions.find((s) => s.id === batch.sessionId) ?? sessions[0];
      if (!prog || !ses) return;
      const generated = generateSemestersForBatch(batch, prog, ses, semesters);
      if (generated.length === 0) {
        onNotify(`No missing semesters to generate for ${batch.name}.`, 'info');
        return;
      }
      onSemestersChange([...semesters, ...generated]);
      onNotify(`Generated ${generated.length} semester(s) for ${batch.name}.`);
    };

    const columns: DataTableColumn<OrgSemester>[] = [
      {key: 'name', label: 'Semester', minWidth: 130, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'batch', label: 'Batch', minWidth: 180, render: (r) => batches.find((b) => b.id === r.batchId)?.name ?? '—'},
      {key: 'program', label: 'Program', minWidth: 180, render: (r) => programs.find((p) => p.id === r.programId)?.code ?? '—'},
      {key: 'dates', label: 'Date Range', minWidth: 190, render: (r) => <span className="font-mono text-[12px]">{r.startDate} → {r.endDate}</span>},
      {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : r.status === 'Upcoming' ? 'info' : 'neutral'} />},
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Academics', onClick: () => onNavigate('/academics/sessions')}, {label: 'Semesters'}]}
          title="Semesters"
          description="Auto-generate semester terms from program durations and manage instructional windows."
          secondaryActions={
            <select value={genBatchId} onChange={(e) => setGenBatchId(e.target.value)} className="h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          }
          primaryAction={<Button variant="primary" icon={<Layers className="w-4 h-4" />} onClick={runGenerator}>Generate semesters</Button>}
        />
        <DataTable
          tableId="mod3-semesters"
          data={semesters}
          columns={columns}
          searchPlaceholder="Search semesters..."
          searchAccessor={(r) => `${r.name} ${r.status} ${r.startDate}`}
          rowActions={[
            {
              label: 'Delete',
              danger: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                const check = checkSemesterDeleteDependencies(r, depCtx);
                if (!check.allowed) {
                  setBlockedDialog({title: 'Cannot delete semester', entityName: r.name, reasons: check.reasons});
                  return;
                }
                onSemestersChange(semesters.filter((s) => s.id !== r.id));
                onNotify(`Deleted ${r.name}.`, 'info');
              },
            },
          ]}
          exportFileName="semesters.csv"
        />
        <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
      </div>
    );
  }

  // ==================== /academics/sections ====================
  if (path === '/academics/sections') {
    const saveSection = () => {
      const errs: Record<string, string> = {};
      if (!secForm.name.trim()) errs.name = 'Section name is required.';
      if (!secForm.code.trim()) errs.code = 'Section code is required.';
      else if (isDuplicateCode(sections, secForm.code)) errs.code = `Code "${normalizeCode(secForm.code)}" already exists.`;
      if (Number(secForm.capacity) <= 0) errs.capacity = 'Capacity must be greater than 0.';
      setSecErr(errs);
      if (Object.keys(errs).length > 0) return;

      const sem = semesters.find((s) => s.id === secForm.semesterId) ?? semesters[0];
      const prog = programs.find((p) => p.id === sem?.programId);
      const created: OrgSection = {
        id: `sec-${Date.now()}`,
        name: secForm.name.trim(),
        code: normalizeCode(secForm.code),
        semesterId: sem?.id ?? '',
        programId: prog?.id ?? programs[0]?.id ?? '',
        campusId: depCtx.departments.find((d) => d.id === prog?.departmentId)?.campusId ?? 'main',
        classTeacher: secForm.classTeacher,
        capacity: Number(secForm.capacity),
        enrolledCount: 0,
        status: 'Active',
      };
      onSectionsChange([...sections, created]);
      onNotify(`Created section ${created.name} (${created.code}).`);
      setSecDrawer(false);
    };

    const columns: DataTableColumn<OrgSection>[] = [
      {key: 'code', label: 'Code', minWidth: 110, render: (r) => <span className="font-mono text-[12px] font-medium">{r.code}</span>},
      {key: 'name', label: 'Section', minWidth: 130, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'program', label: 'Program', minWidth: 170, render: (r) => programs.find((p) => p.id === r.programId)?.code ?? '—'},
      {key: 'classTeacher', label: 'Class Teacher', minWidth: 170, render: (r) => r.classTeacher},
      {
        key: 'capacity',
        label: 'Seat Utilization',
        minWidth: 190,
        render: (r) => {
          const pct = r.capacity > 0 ? Math.min(100, Math.round((r.enrolledCount / r.capacity) * 100)) : 0;
          return (
            <div className="flex items-center gap-2.5">
              <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                <div className={`h-full ${pct >= 90 ? 'bg-[var(--warning)]' : 'bg-[var(--primary)]'}`} style={{width: `${pct}%`}} />
              </div>
              <span className="font-mono text-[12px] tabular-nums w-16 text-right">{r.enrolledCount}/{r.capacity}</span>
            </div>
          );
        },
      },
      {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : 'neutral'} />},
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Academics', onClick: () => onNavigate('/academics/sessions')}, {label: 'Sections'}]}
          title="Sections"
          description="Create class divisions, assign class teachers, and enforce room seating capacities."
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => {setSecErr({}); setSecDrawer(true);}}>Create section</Button>}
        />
        <DataTable
          tableId="mod3-sections"
          data={sections}
          columns={columns}
          searchPlaceholder="Search sections or teachers..."
          searchAccessor={(r) => `${r.name} ${r.code} ${r.classTeacher}`}
          rowActions={[
            {
              label: 'Delete',
              danger: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                const check = checkSectionDeleteDependencies(r, depCtx);
                if (!check.allowed) {
                  setBlockedDialog({title: 'Cannot delete section', entityName: `${r.name} (${r.code})`, reasons: check.reasons});
                  return;
                }
                onSectionsChange(sections.filter((s) => s.id !== r.id));
                onNotify(`Deleted section ${r.code}.`, 'info');
              },
            },
          ]}
          exportFileName="sections.csv"
        />
        <Drawer
          open={secDrawer}
          onClose={() => setSecDrawer(false)}
          title="Create section"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSecDrawer(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveSection}>Save section</Button>
            </>
          }
        >
          <div className="space-y-4">
            <FormField label="Section Name" required error={secErr.name}><TextInput value={secForm.name} onChange={(e) => setSecForm((f) => ({...f, name: e.target.value}))} error={!!secErr.name} /></FormField>
            <FormField label="Section Code" required error={secErr.code}><TextInput value={secForm.code} onChange={(e) => setSecForm((f) => ({...f, code: e.target.value}))} placeholder="CSE-S5-C" className="font-mono uppercase" error={!!secErr.code} /></FormField>
            <FormField label="Semester">
              <select value={secForm.semesterId} onChange={(e) => setSecForm((f) => ({...f, semesterId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                {semesters.map((s) => <option key={s.id} value={s.id}>{s.name} ({programs.find((p) => p.id === s.programId)?.code ?? ''})</option>)}
              </select>
            </FormField>
            <FormField label="Class Teacher">
              <select value={secForm.classTeacher} onChange={(e) => setSecForm((f) => ({...f, classTeacher: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                {facultyNames.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
              </select>
            </FormField>
            <FormField label="Section Capacity" required error={secErr.capacity}><TextInput type="number" value={secForm.capacity} onChange={(e) => setSecForm((f) => ({...f, capacity: Number(e.target.value)}))} error={!!secErr.capacity} /></FormField>
          </div>
        </Drawer>
        <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
      </div>
    );
  }

  // ==================== /academics/calendar (Month / Week / Agenda) ====================
  const firstDay = new Date(calMonth.year, calMonth.month, 1).getDay();
  const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
  const monthPrefix = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}`;

  const saveEvent = () => {
    const errs: Record<string, string> = {};
    if (!evForm.title.trim()) errs.title = 'Title is required.';
    if (!evForm.date) errs.date = 'Date is required.';
    if (evForm.endDate && !isValidDateRange(evForm.date, evForm.endDate)) {
      errs.endDate = 'End date must be after start date.';
    }
    setEvErr(errs);
    if (Object.keys(errs).length > 0) return;

    const created: OrgCalendarEvent = {
      id: `ev-${Date.now()}`,
      title: evForm.title.trim(),
      date: evForm.date,
      endDate: evForm.endDate || undefined,
      startTime: evForm.startTime || undefined,
      category: evForm.category,
      campusId: evForm.campusId,
      sessionId: sessions.find((s) => s.isCurrent)?.id ?? sessions[0]?.id ?? 'ses-1',
      description: evForm.description || undefined,
    };
    onCalendarEventsChange([...calendarEvents, created]);
    onNotify(`Added ${created.category.toLowerCase()} "${created.title}".`);
    setEvDrawer(false);
  };

  const eventTone = (cat: OrgCalendarEvent['category']) =>
    cat === 'Exam' ? 'warning' : cat === 'Holiday' ? 'neutral' : 'info';

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Academics', onClick: () => onNavigate('/academics/sessions')}, {label: 'Academic Calendar'}]}
        title="Academic Calendar"
        description="Manage institutional holidays, academic milestones, and examination dates across month, week, and agenda views."
        primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => {setEvErr({}); setEvDrawer(true);}}>Add event</Button>}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'Academic', 'Holiday', 'Exam'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCalCatFilter(cat)}
              className={`h-8 px-3 rounded-md text-[12px] font-medium border transition-colors ${
                calCatFilter === cat
                  ? 'bg-[var(--primary-light)] text-[var(--primary)] border-[var(--primary)]/30'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat === 'all' ? 'All types' : cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {calView === 'month' && (
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="secondary" aria-label="Previous month" onClick={() => setCalMonth((m) => m.month === 0 ? {year: m.year - 1, month: 11} : {year: m.year, month: m.month - 1})}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-[13px] font-semibold min-w-[120px] text-center">{MONTH_NAMES[calMonth.month]} {calMonth.year}</span>
              <Button size="sm" variant="secondary" aria-label="Next month" onClick={() => setCalMonth((m) => m.month === 11 ? {year: m.year + 1, month: 0} : {year: m.year, month: m.month + 1})}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
          <div className="inline-flex rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5">
            {(['month', 'week', 'agenda'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCalView(v)}
                className={`px-3 h-7 rounded text-[12px] font-medium capitalize transition-colors ${
                  calView === v ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Month View */}
      {calView === 'month' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[var(--border-default)] bg-[var(--bg-elevated)]">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="px-2 py-2 text-[11px] font-medium text-[var(--text-secondary)] text-center">{wd}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-subtle)]">
            {Array.from({length: firstDay}).map((_, i) => (
              <div key={`pad-${i}`} className="min-h-[84px] bg-[var(--bg-elevated)]/30" />
            ))}
            {Array.from({length: daysInMonth}, (_, idx) => {
              const day = idx + 1;
              const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
              const dayEvents = visibleEvents.filter((e) => e.date === iso || (e.endDate && iso >= e.date && iso <= e.endDate));
              return (
                <div key={iso} className="min-h-[84px] p-1.5 align-top space-y-1">
                  <span className="text-[11px] font-mono text-[var(--text-secondary)]">{day}</span>
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`text-[10px] leading-tight px-1.5 py-0.5 rounded truncate font-medium ${
                        ev.category === 'Exam'
                          ? 'bg-amber-500/15 text-[var(--warning)]'
                          : ev.category === 'Holiday'
                            ? 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                            : 'bg-[var(--primary-light)] text-[var(--primary)]'
                      }`}
                      title={ev.title}
                    >
                      {ev.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {calView === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
          {['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'].map((iso) => {
            const items = visibleEvents.filter((e) => e.date === iso || (e.endDate && iso >= e.date && iso <= e.endDate));
            return (
              <div key={iso} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3 min-h-[160px] space-y-2">
                <p className="text-[12px] font-mono font-semibold text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-1.5">{iso}</p>
                {items.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)]">No events</p>
                ) : (
                  items.map((ev) => (
                    <div key={ev.id} className="p-2 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-0.5">
                      <p className="text-[12px] font-medium leading-snug">{ev.title}</p>
                      <p className="text-[10px] text-[var(--text-secondary)]">{ev.category}{ev.startTime ? ` · ${ev.startTime}` : ''}</p>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Agenda View */}
      {calView === 'agenda' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {visibleEvents
            .slice()
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((ev) => (
              <div key={ev.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CalendarDays className="w-4 h-4 mt-1 text-[var(--primary)] shrink-0" />
                  <div>
                    <p className="text-[14px] font-medium">{ev.title}</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      {ev.campusId === 'all' ? 'All Campuses' : campuses.find((c) => c.id === ev.campusId)?.name ?? ev.campusId}
                      {ev.description ? ` · ${ev.description}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono text-[12px]">{ev.date}{ev.endDate ? ` → ${ev.endDate}` : ''}</span>
                  <StatusText label={ev.category} tone={eventTone(ev.category)} showIcon={false} />
                </div>
              </div>
            ))}
        </div>
      )}

      <Drawer
        open={evDrawer}
        onClose={() => setEvDrawer(false)}
        title="Add calendar event"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEvDrawer(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveEvent}>Save event</Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Event Title" required error={evErr.title}><TextInput value={evForm.title} onChange={(e) => setEvForm((f) => ({...f, title: e.target.value}))} placeholder="e.g. Founders Day Holiday" error={!!evErr.title} /></FormField>
          <FormField label="Event Type">
            <select value={evForm.category} onChange={(e) => setEvForm((f) => ({...f, category: e.target.value as OrgCalendarEvent['category']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option value="Academic">Academic Event</option>
              <option value="Holiday">Holiday</option>
              <option value="Exam">Examination Date</option>
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Start Date" required error={evErr.date}><DateInput value={evForm.date} onChange={(e) => setEvForm((f) => ({...f, date: e.target.value}))} error={!!evErr.date} /></FormField>
            <FormField label="End Date (optional)" error={evErr.endDate}><DateInput value={evForm.endDate} onChange={(e) => setEvForm((f) => ({...f, endDate: e.target.value}))} error={!!evErr.endDate} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Start Time"><TextInput type="time" value={evForm.startTime} onChange={(e) => setEvForm((f) => ({...f, startTime: e.target.value}))} /></FormField>
            <FormField label="Campus Scope">
              <select value={evForm.campusId} onChange={(e) => setEvForm((f) => ({...f, campusId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option value="all">All Campuses</option>
                {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </FormField>
          </div>
          <FormField label="Description"><TextArea rows={2} value={evForm.description} onChange={(e) => setEvForm((f) => ({...f, description: e.target.value}))} /></FormField>
        </div>
      </Drawer>
    </div>
  );
}
