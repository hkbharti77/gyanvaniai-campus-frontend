import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Coffee,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  GripVertical,
  Plus,
  Printer,
  Save,
  Send,
  Trash2,
  UserCheck,
  Utensils,
  XCircle,
} from 'lucide-react';
import type {FacultyRecord} from '../../data/phase1Data';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, DayOfWeek} from '../../types';
import type {OrgProgram} from '../../types/academicOrg';
import type {
  ManagedRoom,
  RoomType,
  SessionType,
  TimetableConfig,
  TimetablePeriod,
  TimetableSubstitution,
  UnscheduledSubjectItem,
} from '../../types/timetable';
import {
  ALL_DAYS,
  buildTimetableExcelBlob,
  buildTimetablePdfBlob,
  computeRoomUtilization,
  copyPreviousWeekPeriods,
  detectPeriodConflicts,
  getAvailableFacultyForSlot,
  getAvailableRoomsForSlot,
  getPeriodDurationHours,
  timesOverlap,
} from '../../utils/timetableLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Dialog, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface TimetableModuleProps {
  path: string;
  campusId: CampusId;
  session: string;
  institutionName: string;
  periods: TimetablePeriod[];
  onPeriodsChange: (next: TimetablePeriod[]) => void;
  config: TimetableConfig;
  onConfigChange: (next: TimetableConfig, action?: 'draft' | 'publish' | 'unpublish') => void;
  rooms: ManagedRoom[];
  onRoomsChange: (next: ManagedRoom[]) => void;
  substitutions: TimetableSubstitution[];
  onSubstitutionsChange: (next: TimetableSubstitution[]) => void;
  unscheduledSubjects: UnscheduledSubjectItem[];
  faculty: FacultyRecord[];
  programs: OrgProgram[];
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const SESSION_TYPE_STYLE: Record<SessionType, string> = {
  Lecture:
    'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A] dark:bg-[#2563EB]/20 dark:border-[#60A5FA]/40 dark:text-[#DBEAFE]',
  Practical:
    'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F] dark:bg-[#D97706]/20 dark:border-[#FBBF24]/40 dark:text-[#FEF3C7]',
  Lab:
    'bg-[#F0FDFA] border-[#99F6E4] text-[#134E4A] dark:bg-[#0D9488]/20 dark:border-[#2DD4BF]/40 dark:text-[#CCFBF1]',
};

const TONE_FOR_TYPE: Record<SessionType, TimetablePeriod['tone']> = {
  Lecture: 'blue',
  Practical: 'amber',
  Lab: 'teal',
};

export function TimetableModule({
  path,
  campusId,
  session,
  institutionName,
  periods,
  onPeriodsChange,
  config,
  onConfigChange,
  rooms,
  onRoomsChange,
  substitutions,
  onSubstitutionsChange,
  unscheduledSubjects,
  faculty,
  programs,
  onNavigate,
  onNotify,
}: TimetableModuleProps) {
  const todayISO = new Date().toISOString().slice(0, 10);
  const departments = useMemo(
    () => Array.from(new Set([...periods.map((p) => p.department), 'Computer Science', 'Business', 'Sciences', 'Design'])).sort(),
    [periods],
  );
  const activeFaculty = useMemo(() => faculty.filter((f) => f.status !== 'Inactive'), [faculty]);

  // Shared UI selection state
  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(periods[0]?.id ?? null);
  const [leftTab, setLeftTab] = useState<'subjects' | 'faculty' | 'rooms'>('subjects');
  const [filterDept, setFilterDept] = useState('all');
  const [filterType, setFilterType] = useState<'all' | SessionType>('all');
  const [dragPayload, setDragPayload] = useState<
    | {kind: 'period'; periodId: string}
    | {kind: 'subject'; subject: UnscheduledSubjectItem}
    | null
  >(null);
  const [dragOverCell, setDragOverCell] = useState<string | null>(null);

  // Create / Edit Period Modal (14 fields)
  const [periodModalOpen, setPeriodModalOpen] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [periodForm, setPeriodForm] = useState({
    academicSession: session || '2026–27',
    campusId: (campusId === 'all' ? 'main' : campusId) as Exclude<CampusId, 'all'>,
    department: 'Computer Science',
    program: programs[0]?.name ?? 'B.Tech Computer Science',
    semester: 'Sem 5',
    section: 'A',
    subjectCode: 'CS-306',
    subjectTitle: 'Software Engineering',
    facultyName: activeFaculty[0]?.name ?? 'Dr. Kavita Rao',
    roomCode: rooms.find((r) => r.status === 'Available')?.roomNumber ?? 'B-204',
    day: 'Thu' as DayOfWeek,
    startTime: '09:00',
    endTime: '10:00',
    sessionType: 'Lecture' as SessionType,
    effectiveDate: todayISO,
    expectedStudents: '50',
  });

  // Faculty & Class view selectors
  const [selectedFacultyName, setSelectedFacultyName] = useState(
    activeFaculty[0]?.name ?? 'Dr. Kavita Rao',
  );
  const classOptions = useMemo(
    () => Array.from(new Set(periods.map((p) => `${p.department} · ${p.semester} · Sec ${p.section}`))),
    [periods],
  );
  const [selectedClassKey, setSelectedClassKey] = useState(classOptions[0] ?? '');

  // Room CRUD state
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomForm, setRoomForm] = useState({
    roomNumber: '',
    building: 'Academic Block A',
    floor: '1st Floor',
    roomType: 'Lecture Hall' as RoomType,
    capacity: '60',
    facilities: 'Projector, AC, Whiteboard',
    status: 'Available' as ManagedRoom['status'],
    campusId: (campusId === 'all' ? 'main' : campusId) as Exclude<CampusId, 'all'>,
  });

  // Substitution CRUD state
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subForm, setSubForm] = useState({
    date: todayISO,
    periodId: periods[0]?.id ?? '',
    substituteFaculty: activeFaculty[1]?.name ?? activeFaculty[0]?.name ?? '',
    reason: '',
  });

  const selectedPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) ?? null,
    [periods, selectedPeriodId],
  );

  // Live conflict evaluation inside the Period Modal
  const modalConflicts = useMemo(() => {
    if (!periodModalOpen) return [];
    return detectPeriodConflicts({
      candidate: {
        id: editingPeriodId ?? undefined,
        academicSession: periodForm.academicSession,
        campusId: periodForm.campusId,
        department: periodForm.department,
        program: periodForm.program,
        semester: periodForm.semester,
        section: periodForm.section,
        subjectCode: periodForm.subjectCode.trim().toUpperCase(),
        subjectTitle: periodForm.subjectTitle.trim(),
        facultyName: periodForm.facultyName,
        roomCode: periodForm.roomCode,
        day: periodForm.day,
        startTime: periodForm.startTime,
        endTime: periodForm.endTime,
        sessionType: periodForm.sessionType,
        effectiveDate: periodForm.effectiveDate,
        expectedStudents: Number(periodForm.expectedStudents) || 0,
        tone: TONE_FOR_TYPE[periodForm.sessionType],
      },
      existingPeriods: periods,
      breaks: config.breaks,
      rooms,
      faculty,
    });
  }, [periodModalOpen, editingPeriodId, periodForm, periods, config.breaks, rooms, faculty]);

  const openCreatePeriod = (overrides?: Partial<typeof periodForm>) => {
    setEditingPeriodId(null);
    setPeriodForm({
      academicSession: session || '2026–27',
      campusId: (campusId === 'all' ? 'main' : campusId) as Exclude<CampusId, 'all'>,
      department: 'Computer Science',
      program: programs[0]?.name ?? 'B.Tech Computer Science',
      semester: 'Sem 5',
      section: 'A',
      subjectCode: '',
      subjectTitle: '',
      facultyName: activeFaculty[0]?.name ?? 'Dr. Kavita Rao',
      roomCode: rooms.find((r) => r.status === 'Available')?.roomNumber ?? 'B-204',
      day: 'Thu',
      startTime: '09:00',
      endTime: '10:00',
      sessionType: 'Lecture',
      effectiveDate: todayISO,
      expectedStudents: '45',
      ...overrides,
    });
    setPeriodModalOpen(true);
  };

  const openEditPeriod = (p: TimetablePeriod) => {
    setEditingPeriodId(p.id);
    setPeriodForm({
      academicSession: p.academicSession,
      campusId: p.campusId,
      department: p.department,
      program: p.program,
      semester: p.semester,
      section: p.section,
      subjectCode: p.subjectCode,
      subjectTitle: p.subjectTitle,
      facultyName: p.facultyName,
      roomCode: p.roomCode,
      day: p.day,
      startTime: p.startTime,
      endTime: p.endTime,
      sessionType: p.sessionType,
      effectiveDate: p.effectiveDate,
      expectedStudents: String(p.expectedStudents ?? 45),
    });
    setPeriodModalOpen(true);
  };

  const savePeriodModal = () => {
    if (!periodForm.subjectCode.trim() || !periodForm.subjectTitle.trim()) {
      onNotify('Subject code and title are required.', 'error');
      return;
    }
    const hardConflicts = modalConflicts.filter((c) => c.severity === 'hard');
    if (hardConflicts.length > 0) {
      onNotify(hardConflicts[0].message, 'error');
      return;
    }
    const next: TimetablePeriod = {
      id: editingPeriodId ?? `tp-${Date.now()}`,
      academicSession: periodForm.academicSession,
      campusId: periodForm.campusId,
      department: periodForm.department,
      program: periodForm.program,
      semester: periodForm.semester,
      section: periodForm.section,
      subjectCode: periodForm.subjectCode.trim().toUpperCase(),
      subjectTitle: periodForm.subjectTitle.trim(),
      facultyName: periodForm.facultyName,
      roomCode: periodForm.roomCode,
      day: periodForm.day,
      startTime: periodForm.startTime,
      endTime: periodForm.endTime,
      sessionType: periodForm.sessionType,
      effectiveDate: periodForm.effectiveDate,
      expectedStudents: Number(periodForm.expectedStudents) || 0,
      tone: TONE_FOR_TYPE[periodForm.sessionType],
    };
    const updated = editingPeriodId
      ? periods.map((p) => (p.id === editingPeriodId ? next : p))
      : [...periods, next];
    onPeriodsChange(updated);
    setSelectedPeriodId(next.id);
    setPeriodModalOpen(false);
    onNotify(editingPeriodId ? `Updated ${next.subjectCode}.` : `Added ${next.subjectCode} (${next.day} ${next.startTime}).`);
  };

  const handleDuplicatePeriod = (p: TimetablePeriod) => {
    const nextDay =
      config.workingDays[(config.workingDays.indexOf(p.day) + 1) % config.workingDays.length] ?? 'Thu';
    openCreatePeriod({
      academicSession: p.academicSession,
      campusId: p.campusId,
      department: p.department,
      program: p.program,
      semester: p.semester,
      section: p.section,
      subjectCode: p.subjectCode,
      subjectTitle: p.subjectTitle,
      facultyName: p.facultyName,
      roomCode: p.roomCode,
      day: nextDay,
      startTime: p.startTime,
      endTime: p.endTime,
      sessionType: p.sessionType,
      effectiveDate: p.effectiveDate,
      expectedStudents: String(p.expectedStudents ?? 45),
    });
    onNotify(`Duplicating ${p.subjectCode} — adjust day/slot if needed.`, 'info');
  };

  const handleRemovePeriod = (id: string) => {
    onPeriodsChange(periods.filter((p) => p.id !== id));
    if (selectedPeriodId === id) setSelectedPeriodId(null);
    onNotify('Removed period from timetable.', 'info');
  };

  const handleDropOnCell = (day: DayOfWeek, startTime: string, endTime: string) => {
    setDragOverCell(null);
    if (!dragPayload) return;

    if (dragPayload.kind === 'period') {
      const target = periods.find((p) => p.id === dragPayload.periodId);
      setDragPayload(null);
      if (!target) return;
      const moved: TimetablePeriod = {...target, day, startTime, endTime};
      const conflicts = detectPeriodConflicts({
        candidate: moved,
        existingPeriods: periods,
        breaks: config.breaks,
        rooms,
        faculty,
      });
      const hard = conflicts.filter((c) => c.severity === 'hard');
      if (hard.length > 0) {
        onNotify(`Move blocked: ${hard[0].message}`, 'error');
        return;
      }
      onPeriodsChange(periods.map((p) => (p.id === target.id ? moved : p)));
      setSelectedPeriodId(moved.id);
      onNotify(`Moved ${moved.subjectCode} to ${day} ${startTime}–${endTime}.`);
      return;
    }

    // Dropping an unscheduled subject from Left Panel
    const sub = dragPayload.subject;
    setDragPayload(null);
    const defaultRoom =
      rooms.find(
        (r) =>
          r.status === 'Available' &&
          (sub.defaultSessionType === 'Lab' ? r.roomType.includes('Lab') : r.roomType === 'Lecture Hall'),
      )?.roomNumber ?? rooms[0]?.roomNumber ?? 'B-204';
    const candidate: TimetablePeriod = {
      id: `tp-${Date.now()}`,
      academicSession: session || '2026–27',
      campusId: campusId === 'all' ? 'main' : campusId,
      department: sub.department,
      program: sub.program,
      semester: sub.semester,
      section: 'A',
      subjectCode: sub.code,
      subjectTitle: sub.title,
      facultyName: sub.preferredFaculty,
      roomCode: defaultRoom,
      day,
      startTime,
      endTime,
      sessionType: sub.defaultSessionType,
      effectiveDate: todayISO,
      expectedStudents: 35,
      tone: TONE_FOR_TYPE[sub.defaultSessionType],
    };
    const conflicts = detectPeriodConflicts({
      candidate,
      existingPeriods: periods,
      breaks: config.breaks,
      rooms,
      faculty,
    });
    const hard = conflicts.filter((c) => c.severity === 'hard');
    if (hard.length > 0) {
      onNotify(`Cannot schedule ${sub.code}: ${hard[0].message}`, 'error');
      openCreatePeriod({
        subjectCode: sub.code,
        subjectTitle: sub.title,
        department: sub.department,
        program: sub.program,
        semester: sub.semester,
        facultyName: sub.preferredFaculty,
        roomCode: defaultRoom,
        day,
        startTime,
        endTime,
        sessionType: sub.defaultSessionType,
      });
      return;
    }
    onPeriodsChange([...periods, candidate]);
    setSelectedPeriodId(candidate.id);
    onNotify(`Scheduled ${candidate.subjectCode} on ${day} ${startTime}–${endTime}.`);
  };

  const toggleWorkingDay = (day: DayOfWeek) => {
    const exists = config.workingDays.includes(day);
    if (exists && config.workingDays.length === 1) {
      onNotify('At least one working day must remain active.', 'error');
      return;
    }
    const next = exists
      ? config.workingDays.filter((d) => d !== day)
      : ALL_DAYS.filter((d) => d === day || config.workingDays.includes(d));
    onConfigChange({...config, workingDays: next});
  };

  // Shared Weekly Grid Renderer
  const renderGrid = (items: TimetablePeriod[], editable: boolean) => {
    const days = config.workingDays;
    return (
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
        <div className="overflow-x-auto gv-scroll">
          <table className="w-full border-collapse text-left min-w-[680px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="sticky left-0 z-10 bg-[var(--bg-elevated)] px-2.5 py-2.5 w-[90px] border-r border-[var(--border-default)] font-medium">
                  Time Slot
                </th>
                {days.map((d) => (
                  <th key={d} className="px-2 py-2.5 font-semibold text-[var(--text-primary)] min-w-[100px] border-r border-[var(--border-subtle)] last:border-r-0">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {config.periodSlots.map((slot) => {
                if (slot.isBreak) {
                  return (
                    <tr key={slot.id} className="bg-[var(--bg-elevated)]/80">
                      <td className="sticky left-0 z-10 bg-[var(--bg-elevated)] px-2.5 py-2 font-mono text-[10px] text-[var(--text-muted)] border-r border-[var(--border-default)] whitespace-nowrap">
                        {slot.startTime}–{slot.endTime}
                      </td>
                      <td
                        colSpan={days.length}
                        className="px-3 py-2 text-left text-[11px] font-medium tracking-wide uppercase text-[var(--text-secondary)]"
                      >
                        <span className="sticky left-[102px] inline-flex items-center gap-1.5 whitespace-nowrap">
                          {slot.breakKind === 'tea' ? (
                            <Coffee className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                          ) : (
                            <Utensils className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                          )}
                          {slot.label} · {slot.startTime}–{slot.endTime} (Protected)
                        </span>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={slot.id}>
                    <td className="sticky left-0 z-10 bg-[var(--bg-surface)] px-3 py-2.5 align-top border-r border-[var(--border-default)]">
                      <p className="text-[11px] font-medium text-[var(--text-primary)]">{slot.label}</p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)] mt-0.5">
                        {slot.startTime}–{slot.endTime}
                      </p>
                    </td>
                    {days.map((day) => {
                      const cellKey = `${day}|${slot.startTime}`;
                      const cellPeriods = items.filter(
                        (p) => p.day === day && timesOverlap(p.startTime, p.endTime, slot.startTime, slot.endTime),
                      );
                      const isOver = dragOverCell === cellKey;
                      return (
                        <td
                          key={cellKey}
                          onDragOver={(e) => {
                            if (!editable) return;
                            e.preventDefault();
                            if (dragOverCell !== cellKey) setDragOverCell(cellKey);
                          }}
                          onDragLeave={() => {
                            if (dragOverCell === cellKey) setDragOverCell(null);
                          }}
                          onDrop={(e) => {
                            if (!editable) return;
                            e.preventDefault();
                            handleDropOnCell(day, slot.startTime, slot.endTime);
                          }}
                          className={`p-1.5 align-top border-r border-[var(--border-subtle)] last:border-r-0 min-h-[78px] transition-colors ${
                            isOver ? 'bg-[var(--primary-light)]/70 ring-1 ring-inset ring-[var(--primary)]' : ''
                          }`}
                        >
                          <div className="space-y-1.5 min-h-[60px]">
                            {cellPeriods.map((p) => {
                              const isSelected = editable && selectedPeriodId === p.id;
                              return (
                                <div
                                  key={p.id}
                                  draggable={editable}
                                  onDragStart={() => editable && setDragPayload({kind: 'period', periodId: p.id})}
                                  onClick={() => setSelectedPeriodId(p.id)}
                                  className={`p-2 rounded border text-[11px] cursor-pointer transition-all ${SESSION_TYPE_STYLE[p.sessionType]} ${
                                    isSelected ? 'ring-2 ring-[var(--primary)]' : 'hover:brightness-95'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-mono font-semibold">{p.subjectCode}</span>
                                    <span className="text-[10px] opacity-80">{p.sessionType}</span>
                                  </div>
                                  <p className="font-medium leading-tight mt-0.5 truncate">{p.subjectTitle}</p>
                                  <p className="text-[10px] opacity-80 mt-1 truncate">
                                    {p.facultyName} · {p.roomCode} · {p.section}
                                  </p>
                                </div>
                              );
                            })}
                            {editable && cellPeriods.length === 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  openCreatePeriod({day, startTime: slot.startTime, endTime: slot.endTime})
                                }
                                aria-label={`Add period on ${day} ${slot.startTime}`}
                                className="w-full h-[60px] rounded border border-dashed border-transparent hover:border-[var(--primary)]/50 hover:bg-[var(--bg-hover)]/50 flex items-center justify-center text-[11px] text-transparent hover:text-[var(--primary)] transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5 mr-1" /> Add
                              </button>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ==================== 1. TIMETABLE BUILDER (3-PANEL DRAG & DROP) ====================
  if (path === '/timetable/builder') {
    const rightDay = selectedPeriod?.day ?? 'Mon';
    const rightStart = selectedPeriod?.startTime ?? '09:00';
    const rightEnd = selectedPeriod?.endTime ?? '10:00';
    const slotAvailFaculty = getAvailableFacultyForSlot(
      rightDay,
      rightStart,
      rightEnd,
      faculty,
      periods,
      selectedPeriod?.id,
    );
    const slotAvailRooms = getAvailableRoomsForSlot(
      rightDay,
      rightStart,
      rightEnd,
      rooms,
      periods,
      selectedPeriod?.id,
    );
    const selectedConflicts = selectedPeriod
      ? detectPeriodConflicts({
          candidate: selectedPeriod,
          existingPeriods: periods,
          breaks: config.breaks,
          rooms,
          faculty,
        })
      : [];

    return (
      <div className="space-y-4 pb-8">
        <PageHeader
          breadcrumbs={[
            {label: 'Timetable', onClick: () => onNavigate('/timetable')},
            {label: 'Timetable Builder'},
          ]}
          title="Timetable Builder"
          description="Drag subjects or periods directly onto the weekly grid. Hard conflicts are blocked automatically."
          secondaryActions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<Copy className="w-3.5 h-3.5" />}
                onClick={() => {
                  const copied = copyPreviousWeekPeriods(periods, todayISO);
                  onPeriodsChange(copied);
                  onNotify(`Copied ${copied.length} periods to week of ${todayISO}.`);
                }}
              >
                Copy Prev Week
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<Save className="w-3.5 h-3.5" />}
                onClick={() => onConfigChange({...config, status: 'Draft'}, 'draft')}
              >
                Save Draft
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<Printer className="w-3.5 h-3.5" />}
                onClick={() => window.print()}
              >
                Print
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<FileText className="w-3.5 h-3.5" />}
                onClick={() =>
                  triggerBlobDownload(
                    buildTimetablePdfBlob('Master Weekly Timetable', periods, config, institutionName),
                    'gyanvani-timetable.pdf',
                  )
                }
              >
                PDF
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
                onClick={() =>
                  triggerBlobDownload(
                    buildTimetableExcelBlob(periods, config),
                    'gyanvani-timetable.xlsx',
                  )
                }
              >
                Excel
              </Button>
            </div>
          }
          primaryAction={
            config.status === 'Published' ? (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onConfigChange({...config, status: 'Draft'}, 'unpublish')}
                >
                  Unpublish
                </Button>
                <Button size="sm" variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => openCreatePeriod()}>
                  Add Period
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => openCreatePeriod()}
                >
                  Add Period
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  icon={<Send className="w-3.5 h-3.5" />}
                  onClick={() =>
                    onConfigChange(
                      {
                        ...config,
                        status: 'Published',
                        publishedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                        publishedBy: 'Academic Registrar',
                      },
                      'publish',
                    )
                  }
                >
                  Publish Timetable
                </Button>
              </div>
            )
          }
        />

        {/* Working Days & Status Bar */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--text-secondary)] font-medium mr-1">Working days:</span>
            {ALL_DAYS.map((d) => {
              const on = config.workingDays.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleWorkingDay(d)}
                  className={`px-2.5 py-1 rounded border font-medium transition-colors ${
                    on
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <StatusText
              label={config.status === 'Published' ? `Published · ${config.publishedAt ?? 'Live'}` : 'Draft (not visible in portals)'}
              tone={config.status === 'Published' ? 'success' : 'warning'}
            />
          </div>
        </div>

        {/* 3-Panel Builder Workspace */}
        <div className="grid grid-cols-1 xl:grid-cols-[210px_1fr_230px] gap-3 items-start">
          {/* LEFT PANEL: Unscheduled Subjects, Available Faculty, Available Rooms */}
          <aside className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
            <div className="grid grid-cols-3 border-b border-[var(--border-default)] text-[11px] font-medium">
              {([
                {id: 'subjects', label: 'Subjects'},
                {id: 'faculty', label: 'Faculty'},
                {id: 'rooms', label: 'Rooms'},
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeftTab(tab.id)}
                  className={`py-2.5 border-b-2 transition-colors ${
                    leftTab === tab.id
                      ? 'border-[var(--primary)] text-[var(--primary)]'
                      : 'border-transparent text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="p-3 space-y-2 max-h-[600px] overflow-y-auto gv-scroll">
              {leftTab === 'subjects' &&
                unscheduledSubjects.map((sub) => {
                  const scheduledCount = periods.filter((p) => p.subjectCode === sub.code).length;
                  return (
                    <div
                      key={sub.code}
                      draggable
                      onDragStart={() => setDragPayload({kind: 'subject', subject: sub})}
                      className="p-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--primary)]/60 cursor-grab active:cursor-grabbing text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold">
                          <GripVertical className="w-3 h-3 text-[var(--text-muted)]" />
                          {sub.code}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {scheduledCount}/{sub.requiredWeeklyPeriods} wk
                        </span>
                      </div>
                      <p className="font-medium mt-0.5">{sub.title}</p>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {sub.defaultSessionType} · {sub.preferredFaculty}
                      </p>
                    </div>
                  );
                })}

              {leftTab === 'faculty' &&
                activeFaculty.map((f) => {
                  const hrs = periods
                    .filter((p) => p.facultyName === f.name)
                    .reduce((acc, p) => acc + getPeriodDurationHours(p.startTime, p.endTime), 0);
                  return (
                    <div key={f.id} className="p-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[12px]">
                      <p className="font-medium">{f.name}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">{f.department}</p>
                      <p className="font-mono text-[10px] text-[var(--text-muted)] mt-1">
                        {hrs}h / {f.maxHours}h max · {f.status}
                      </p>
                    </div>
                  );
                })}

              {leftTab === 'rooms' &&
                rooms.map((r) => (
                  <div key={r.id} className="p-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[12px]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold">{r.roomNumber}</span>
                      <StatusText
                        label={r.status}
                        tone={r.status === 'Available' ? 'success' : 'warning'}
                        showIcon={false}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {r.roomType} · {r.capacity} seats
                    </p>
                  </div>
                ))}
            </div>
          </aside>

          {/* MAIN PANEL: Weekly Drag-and-Drop Grid */}
          <div className="min-w-0">{renderGrid(periods, true)}</div>

          {/* RIGHT PANEL: Selected Details, Conflict Warnings, Availability */}
          <aside className="space-y-3">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 space-y-3">
              <h3 className="text-[13px] font-semibold">Selected Period Details</h3>
              {!selectedPeriod ? (
                <p className="text-[12px] text-[var(--text-secondary)]">
                  Click any period block on the grid to inspect details, edit, duplicate, or check availability.
                </p>
              ) : (
                <div className="space-y-2.5 text-[12px]">
                  <div>
                    <p className="font-mono text-[var(--primary)] font-semibold">{selectedPeriod.subjectCode}</p>
                    <p className="text-[14px] font-semibold">{selectedPeriod.subjectTitle}</p>
                    <p className="text-[var(--text-secondary)] mt-0.5">
                      {selectedPeriod.day} · {selectedPeriod.startTime}–{selectedPeriod.endTime} · {selectedPeriod.sessionType}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <div><dt className="text-[10px] text-[var(--text-muted)]">Faculty</dt><dd className="font-medium truncate">{selectedPeriod.facultyName}</dd></div>
                    <div><dt className="text-[10px] text-[var(--text-muted)]">Room</dt><dd className="font-mono">{selectedPeriod.roomCode}</dd></div>
                    <div><dt className="text-[10px] text-[var(--text-muted)]">Section</dt><dd>{selectedPeriod.semester} · {selectedPeriod.section}</dd></div>
                    <div><dt className="text-[10px] text-[var(--text-muted)]">Effective</dt><dd className="font-mono">{selectedPeriod.effectiveDate}</dd></div>
                  </dl>
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
                    <Button size="sm" variant="secondary" icon={<Edit3 className="w-3 h-3" />} onClick={() => openEditPeriod(selectedPeriod)}>Edit</Button>
                    <Button size="sm" variant="secondary" icon={<Copy className="w-3 h-3" />} onClick={() => handleDuplicatePeriod(selectedPeriod)}>Duplicate</Button>
                    <Button size="sm" variant="ghost" icon={<Trash2 className="w-3 h-3 text-[var(--danger)]" />} onClick={() => handleRemovePeriod(selectedPeriod.id)}>Remove</Button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 space-y-2 text-[12px]">
              <h3 className="text-[13px] font-semibold flex items-center gap-1.5">
                {selectedConflicts.length > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-[var(--danger)]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
                )}
                Conflict Warnings
              </h3>
              {selectedConflicts.length === 0 ? (
                <p className="text-[var(--text-secondary)]">Zero hard conflicts detected for this slot.</p>
              ) : (
                selectedConflicts.map((c, idx) => (
                  <p key={idx} className="text-[var(--danger)] bg-[#FEF2F2] dark:bg-[#DC2626]/15 p-2 rounded border border-[#FECACA] dark:border-[#DC2626]/30">
                    {c.message}
                  </p>
                ))
              )}
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 space-y-2 text-[12px]">
              <h3 className="text-[13px] font-semibold">Available Faculty ({rightDay} {rightStart})</h3>
              <div className="space-y-1 max-h-[120px] overflow-y-auto gv-scroll">
                {slotAvailFaculty.map((f) => (
                  <p key={f.id} className="text-[var(--text-secondary)] flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" /> {f.name}
                  </p>
                ))}
              </div>
              <h3 className="text-[13px] font-semibold pt-2 border-t border-[var(--border-subtle)]">Available Rooms</h3>
              <div className="flex flex-wrap gap-1.5">
                {slotAvailRooms.map((r) => (
                  <span key={r.id} className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                    {r.roomNumber} ({r.capacity})
                  </span>
                ))}
              </div>
            </div>
          </aside>
        </div>

        {/* CREATE / EDIT PERIOD MODAL (14 FIELDS + LIVE CONFLICT BLOCKER) */}
        <Dialog
          open={periodModalOpen}
          onClose={() => setPeriodModalOpen(false)}
          title={editingPeriodId ? 'Edit Timetable Period' : 'Create Timetable Period'}
          description="Hard conflicts (overlapping faculty/room/section, break overlap, capacity, unavailability, workload) are blocked before saving."
          maxWidthClass="max-w-2xl"
          footer={
            <>
              <Button variant="secondary" onClick={() => setPeriodModalOpen(false)}>Cancel</Button>
              <Button
                variant="primary"
                disabled={modalConflicts.some((c) => c.severity === 'hard')}
                onClick={savePeriodModal}
              >
                {editingPeriodId ? 'Save Changes' : 'Add Period'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {modalConflicts.length > 0 && (
              <div className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 space-y-1 text-[12px] text-[#B91C1C] dark:text-[#F87171]">
                {modalConflicts.map((c, idx) => (
                  <p key={idx} className="flex items-start gap-1.5">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" /> {c.message}
                  </p>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Academic Session">
                <TextInput value={periodForm.academicSession} onChange={(e) => setPeriodForm({...periodForm, academicSession: e.target.value})} />
              </FormField>
              <FormField label="Campus">
                <SelectField value={periodForm.campusId} onChange={(e) => setPeriodForm({...periodForm, campusId: e.target.value as Exclude<CampusId, 'all'>})}>
                  {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectField>
              </FormField>
              <FormField label="Department">
                <SelectField value={periodForm.department} onChange={(e) => setPeriodForm({...periodForm, department: e.target.value})}>
                  {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </SelectField>
              </FormField>
              <FormField label="Program">
                <TextInput value={periodForm.program} onChange={(e) => setPeriodForm({...periodForm, program: e.target.value})} />
              </FormField>
              <FormField label="Semester">
                <SelectField value={periodForm.semester} onChange={(e) => setPeriodForm({...periodForm, semester: e.target.value})}>
                  {['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'].map((s) => <option key={s} value={s}>{s}</option>)}
                </SelectField>
              </FormField>
              <FormField label="Section">
                <SelectField value={periodForm.section} onChange={(e) => setPeriodForm({...periodForm, section: e.target.value})}>
                  {['A', 'B', 'C'].map((sec) => <option key={sec} value={sec}>Section {sec}</option>)}
                </SelectField>
              </FormField>
              <FormField label="Subject Code" required>
                <TextInput value={periodForm.subjectCode} onChange={(e) => setPeriodForm({...periodForm, subjectCode: e.target.value})} className="font-mono" placeholder="CS-306" />
              </FormField>
              <FormField label="Subject Title" required>
                <TextInput value={periodForm.subjectTitle} onChange={(e) => setPeriodForm({...periodForm, subjectTitle: e.target.value})} placeholder="Software Engineering" />
              </FormField>
              <FormField label="Session Type">
                <SelectField value={periodForm.sessionType} onChange={(e) => setPeriodForm({...periodForm, sessionType: e.target.value as SessionType})}>
                  <option value="Lecture">Lecture</option>
                  <option value="Practical">Practical</option>
                  <option value="Lab">Lab</option>
                </SelectField>
              </FormField>
              <FormField label="Faculty">
                <SelectField value={periodForm.facultyName} onChange={(e) => setPeriodForm({...periodForm, facultyName: e.target.value})}>
                  {faculty.map((f) => <option key={f.id} value={f.name}>{f.name} ({f.status})</option>)}
                </SelectField>
              </FormField>
              <FormField label="Room">
                <SelectField value={periodForm.roomCode} onChange={(e) => setPeriodForm({...periodForm, roomCode: e.target.value})}>
                  {rooms.map((r) => <option key={r.id} value={r.roomNumber}>{r.roomNumber} · {r.capacity} seats ({r.status})</option>)}
                </SelectField>
              </FormField>
              <FormField label="Expected Students">
                <TextInput type="number" value={periodForm.expectedStudents} onChange={(e) => setPeriodForm({...periodForm, expectedStudents: e.target.value})} className="font-mono" />
              </FormField>
              <FormField label="Day">
                <SelectField value={periodForm.day} onChange={(e) => setPeriodForm({...periodForm, day: e.target.value as DayOfWeek})}>
                  {ALL_DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                </SelectField>
              </FormField>
              <FormField label="Start Time">
                <TextInput type="time" value={periodForm.startTime} onChange={(e) => setPeriodForm({...periodForm, startTime: e.target.value})} className="font-mono" />
              </FormField>
              <FormField label="End Time">
                <TextInput type="time" value={periodForm.endTime} onChange={(e) => setPeriodForm({...periodForm, endTime: e.target.value})} className="font-mono" />
              </FormField>
              <FormField label="Effective Date">
                <TextInput type="date" value={periodForm.effectiveDate} onChange={(e) => setPeriodForm({...periodForm, effectiveDate: e.target.value})} className="font-mono" />
              </FormField>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // ==================== 2. FACULTY TIMETABLE ====================
  if (path === '/timetable/faculty') {
    const facPeriods = periods.filter((p) => p.facultyName === selectedFacultyName);
    const totalHrs = facPeriods.reduce((sum, p) => sum + getPeriodDurationHours(p.startTime, p.endTime), 0);
    const facSubs = substitutions.filter(
      (s) => s.originalFaculty === selectedFacultyName || s.substituteFaculty === selectedFacultyName,
    );
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Faculty Timetable'}]}
          title="Faculty Timetable"
          description="Weekly published teaching schedule and substitution cover assignments."
          secondaryActions={
            <>
              <SelectField value={selectedFacultyName} onChange={(e) => setSelectedFacultyName(e.target.value)} className="!w-auto min-w-[200px]">
                {activeFaculty.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
              </SelectField>
              <Button size="sm" variant="secondary" icon={<Download className="w-3.5 h-3.5" />} onClick={() => triggerBlobDownload(buildTimetablePdfBlob(`${selectedFacultyName} Schedule`, facPeriods, config, institutionName), `schedule-${selectedFacultyName.replace(/\s+/g, '-')}.pdf`)}>PDF</Button>
            </>
          }
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/timetable/builder')}>Open Builder</Button>}
        />
        <StatStrip
          items={[
            {label: 'Weekly Periods', value: String(facPeriods.length)},
            {label: 'Teaching Hours', value: `${totalHrs}h`},
            {label: 'Active Substitutions', value: String(facSubs.length)},
            {label: 'Timetable Status', value: config.status, deltaTone: config.status === 'Published' ? 'positive' : 'negative'},
          ]}
        />
        {renderGrid(facPeriods, false)}
        {facSubs.length > 0 && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 space-y-2 text-[13px]">
            <h2 className="text-[14px] font-semibold">Substitution Cover Notes</h2>
            {facSubs.map((s) => (
              <p key={s.id} className="text-[var(--text-secondary)]">
                <span className="font-mono text-[var(--text-primary)]">{s.date}</span> · {s.subjectCode}:{' '}
                {s.originalFaculty} → <strong>{s.substituteFaculty}</strong> ({s.status})
              </p>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. CLASS TIMETABLE ====================
  if (path === '/timetable/classes') {
    const classPeriods = periods.filter(
      (p) => !selectedClassKey || `${p.department} · ${p.semester} · Sec ${p.section}` === selectedClassKey,
    );
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Class Timetable'}]}
          title="Class Timetable"
          description="Section-wise weekly schedule with lectures, practicals, labs, and protected breaks."
          secondaryActions={
            <>
              <SelectField value={selectedClassKey} onChange={(e) => setSelectedClassKey(e.target.value)} className="!w-auto min-w-[240px]">
                {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
              </SelectField>
              <Button size="sm" variant="secondary" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>Print</Button>
            </>
          }
          primaryAction={<Button variant="primary" onClick={() => triggerBlobDownload(buildTimetablePdfBlob(`Class Schedule - ${selectedClassKey}`, classPeriods, config, institutionName), 'class-timetable.pdf')}>Download PDF</Button>}
        />
        {renderGrid(classPeriods, false)}
      </div>
    );
  }

  // ==================== 4. ROOM MANAGEMENT (FULL CRUD) ====================
  if (path === '/timetable/rooms') {
    const openAddRoom = () => {
      setEditingRoomId(null);
      setRoomForm({
        roomNumber: '',
        building: 'Academic Block A',
        floor: '1st Floor',
        roomType: 'Lecture Hall',
        capacity: '60',
        facilities: 'Projector, AC, Whiteboard',
        status: 'Available',
        campusId: campusId === 'all' ? 'main' : campusId,
      });
      setRoomModalOpen(true);
    };
    const openEditRoom = (r: ManagedRoom) => {
      setEditingRoomId(r.id);
      setRoomForm({
        roomNumber: r.roomNumber,
        building: r.building,
        floor: r.floor,
        roomType: r.roomType,
        capacity: String(r.capacity),
        facilities: r.facilities.join(', '),
        status: r.status,
        campusId: r.campusId,
      });
      setRoomModalOpen(true);
    };
    const saveRoom = () => {
      if (!roomForm.roomNumber.trim()) {
        onNotify('Room number is required.', 'error');
        return;
      }
      const saved: ManagedRoom = {
        id: editingRoomId ?? `mr-${Date.now()}`,
        roomNumber: roomForm.roomNumber.trim().toUpperCase(),
        building: roomForm.building.trim(),
        floor: roomForm.floor.trim(),
        roomType: roomForm.roomType,
        capacity: Math.max(1, Number(roomForm.capacity) || 30),
        facilities: roomForm.facilities.split(',').map((s) => s.trim()).filter(Boolean),
        status: roomForm.status,
        campusId: roomForm.campusId,
      };
      const next = editingRoomId
        ? rooms.map((r) => (r.id === editingRoomId ? saved : r))
        : [saved, ...rooms];
      onRoomsChange(next);
      setRoomModalOpen(false);
      onNotify(editingRoomId ? `Updated room ${saved.roomNumber}.` : `Added room ${saved.roomNumber}.`);
    };

    const columns: DataTableColumn<ManagedRoom>[] = [
      {key: 'roomNumber', label: 'Room No', minWidth: 110, render: (r) => <span className="font-mono font-semibold">{r.roomNumber}</span>},
      {key: 'building', label: 'Building / Floor', minWidth: 170, render: (r) => <div><p className="font-medium">{r.building}</p><p className="text-[11px] text-[var(--text-muted)]">{r.floor}</p></div>},
      {key: 'roomType', label: 'Type', minWidth: 120, render: (r) => r.roomType},
      {key: 'capacity', label: 'Capacity', align: 'right', minWidth: 85, sortable: true, sortAccessor: (r) => r.capacity, render: (r) => <span className="font-mono">{r.capacity}</span>},
      {key: 'facilities', label: 'Facilities', minWidth: 200, render: (r) => <span className="text-[12px] text-[var(--text-secondary)]">{r.facilities.join(', ')}</span>},
      {
        key: 'utilization',
        label: 'Utilization',
        minWidth: 130,
        render: (r) => {
          const pct = computeRoomUtilization(r.roomNumber, periods);
          return (
            <div className="flex items-center gap-2">
              <div className="w-16 h-1.5 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                <div className="h-full bg-[var(--primary)]" style={{width: `${pct}%`}} />
              </div>
              <span className="font-mono text-[11px]">{pct}%</span>
            </div>
          );
        },
      },
      {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Available' ? 'success' : r.status === 'Maintenance' ? 'danger' : 'warning'} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 140,
        render: (r) => (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEditRoom(r)}>Edit</Button>
            <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />} onClick={() => {onRoomsChange(rooms.filter((x) => x.id !== r.id)); onNotify(`Removed room ${r.roomNumber}.`, 'info');}} />
          </div>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Room Management'}]}
          title="Room Management"
          description="Manage classrooms, labs, seating capacities, facilities, and maintenance availability used by conflict detection."
          primaryAction={<Button variant="primary" icon={<Building2 className="w-4 h-4" />} onClick={openAddRoom}>Add Room</Button>}
        />
        <DataTable
          tableId="tt-rooms-v2"
          data={rooms}
          columns={columns}
          searchPlaceholder="Search room number, building, or facility..."
          searchAccessor={(r) => `${r.roomNumber} ${r.building} ${r.roomType} ${r.facilities.join(' ')}`}
          exportFileName="campus-rooms.csv"
        />
        <Dialog
          open={roomModalOpen}
          onClose={() => setRoomModalOpen(false)}
          title={editingRoomId ? 'Edit Room' : 'Add Room'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setRoomModalOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveRoom}>Save Room</Button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Room Number" required><TextInput value={roomForm.roomNumber} onChange={(e) => setRoomForm({...roomForm, roomNumber: e.target.value})} className="font-mono" placeholder="B-305" /></FormField>
            <FormField label="Building"><TextInput value={roomForm.building} onChange={(e) => setRoomForm({...roomForm, building: e.target.value})} /></FormField>
            <FormField label="Floor"><TextInput value={roomForm.floor} onChange={(e) => setRoomForm({...roomForm, floor: e.target.value})} /></FormField>
            <FormField label="Room Type">
              <SelectField value={roomForm.roomType} onChange={(e) => setRoomForm({...roomForm, roomType: e.target.value as RoomType})}>
                {['Lecture Hall', 'Computer Lab', 'Science Lab', 'Seminar Hall', 'Studio'].map((t) => <option key={t} value={t}>{t}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Capacity"><TextInput type="number" value={roomForm.capacity} onChange={(e) => setRoomForm({...roomForm, capacity: e.target.value})} className="font-mono" /></FormField>
            <FormField label="Status">
              <SelectField value={roomForm.status} onChange={(e) => setRoomForm({...roomForm, status: e.target.value as ManagedRoom['status']})}>
                <option value="Available">Available</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Reserved">Reserved</option>
              </SelectField>
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Facilities (comma-separated)"><TextInput value={roomForm.facilities} onChange={(e) => setRoomForm({...roomForm, facilities: e.target.value})} /></FormField>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // ==================== 5. FACULTY SUBSTITUTIONS ====================
  if (path === '/timetable/substitutions') {
    const selectedTargetPeriod = periods.find((p) => p.id === subForm.periodId) ?? periods[0];
    const availSubs = selectedTargetPeriod
      ? getAvailableFacultyForSlot(
          selectedTargetPeriod.day,
          selectedTargetPeriod.startTime,
          selectedTargetPeriod.endTime,
          faculty,
          periods,
          selectedTargetPeriod.id,
        ).filter((f) => f.name !== selectedTargetPeriod.facultyName)
      : activeFaculty;

    const columns: DataTableColumn<TimetableSubstitution>[] = [
      {key: 'date', label: 'Date / Time', minWidth: 150, render: (r) => <div><p className="font-mono text-[12px] font-medium">{r.date}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.day} {r.startTime}–{r.endTime}</p></div>},
      {key: 'subject', label: 'Class', minWidth: 170, render: (r) => <div><p className="font-medium">{r.subjectCode} · {r.section}</p><p className="text-[11px] text-[var(--text-secondary)]">{r.subjectTitle} · {r.roomCode}</p></div>},
      {key: 'originalFaculty', label: 'Original Faculty', minWidth: 150, render: (r) => r.originalFaculty},
      {key: 'substituteFaculty', label: 'Substitute', minWidth: 150, render: (r) => <span className="font-medium text-[var(--primary)]">{r.substituteFaculty}</span>},
      {key: 'reason', label: 'Reason', minWidth: 180, render: (r) => r.reason},
      {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Confirmed' ? 'success' : 'warning'} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 150,
        render: (r) => (
          <div className="flex items-center gap-1">
            {r.status === 'Pending' && (
              <Button size="sm" variant="secondary" onClick={() => {onSubstitutionsChange(substitutions.map((s) => (s.id === r.id ? {...s, status: 'Confirmed'} : s))); onNotify(`Confirmed cover by ${r.substituteFaculty}.`);}}>Confirm</Button>
            )}
            <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />} onClick={() => onSubstitutionsChange(substitutions.filter((s) => s.id !== r.id))} />
          </div>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Timetable', onClick: () => onNavigate('/timetable')}, {label: 'Faculty Substitutions'}]}
          title="Faculty Substitutions"
          description="Assign conflict-free substitute faculty for a specific published class and date."
          primaryAction={<Button variant="primary" icon={<UserCheck className="w-4 h-4" />} onClick={() => setSubModalOpen(true)}>Assign Substitute</Button>}
        />
        <DataTable
          tableId="tt-subs-v2"
          data={substitutions}
          columns={columns}
          searchPlaceholder="Search class, faculty, or reason..."
          searchAccessor={(r) => `${r.subjectCode} ${r.originalFaculty} ${r.substituteFaculty} ${r.reason}`}
          exportFileName="substitutions.csv"
        />
        <Dialog
          open={subModalOpen}
          onClose={() => setSubModalOpen(false)}
          title="Assign Substitute Faculty"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSubModalOpen(false)}>Cancel</Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!selectedTargetPeriod || !subForm.substituteFaculty) return;
                  const created: TimetableSubstitution = {
                    id: `tsub-${Date.now()}`,
                    date: subForm.date,
                    periodId: selectedTargetPeriod.id,
                    day: selectedTargetPeriod.day,
                    startTime: selectedTargetPeriod.startTime,
                    endTime: selectedTargetPeriod.endTime,
                    subjectCode: selectedTargetPeriod.subjectCode,
                    subjectTitle: selectedTargetPeriod.subjectTitle,
                    section: `Sec ${selectedTargetPeriod.section}`,
                    roomCode: selectedTargetPeriod.roomCode,
                    originalFaculty: selectedTargetPeriod.facultyName,
                    substituteFaculty: subForm.substituteFaculty,
                    reason: subForm.reason.trim() || 'Planned leave cover',
                    status: 'Pending',
                  };
                  onSubstitutionsChange([created, ...substitutions]);
                  setSubModalOpen(false);
                  onNotify(`Assigned ${created.substituteFaculty} to cover ${created.subjectCode} on ${created.date}.`);
                }}
              >
                Save Substitution
              </Button>
            </>
          }
        >
          <div className="space-y-3.5">
            <FormField label="Date"><TextInput type="date" value={subForm.date} onChange={(e) => setSubForm({...subForm, date: e.target.value})} className="font-mono" /></FormField>
            <FormField label="Class Period">
              <SelectField value={subForm.periodId} onChange={(e) => setSubForm({...subForm, periodId: e.target.value})}>
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.day} {p.startTime} · {p.subjectCode} ({p.facultyName}) · Room {p.roomCode}
                  </option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Available Substitute Faculty (conflict-free)">
              <SelectField value={subForm.substituteFaculty} onChange={(e) => setSubForm({...subForm, substituteFaculty: e.target.value})}>
                {availSubs.map((f) => <option key={f.id} value={f.name}>{f.name} ({f.department})</option>)}
              </SelectField>
            </FormField>
            <FormField label="Reason">
              <TextArea rows={2} value={subForm.reason} onChange={(e) => setSubForm({...subForm, reason: e.target.value})} placeholder="Medical leave, workshop, committee duty..." />
            </FormField>
          </div>
        </Dialog>
      </div>
    );
  }

  // ==================== 6. MASTER TIMETABLE (DEFAULT /timetable) ====================
  const masterItems = periods.filter((p) => {
    if (campusId !== 'all' && p.campusId !== campusId) return false;
    if (filterDept !== 'all' && p.department !== filterDept) return false;
    if (filterType !== 'all' && p.sessionType !== filterType) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Timetable'}, {label: 'Master Timetable'}]}
        title="Master Timetable"
        description={`${config.weekLabel} · ${config.workingDays.join('–')} with protected tea & lunch breaks.`}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>Print</Button>
            <Button size="sm" variant="secondary" icon={<FileText className="w-3.5 h-3.5" />} onClick={() => triggerBlobDownload(buildTimetablePdfBlob('Master Timetable', masterItems, config, institutionName), 'master-timetable.pdf')}>PDF</Button>
            <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="w-3.5 h-3.5" />} onClick={() => triggerBlobDownload(buildTimetableExcelBlob(masterItems, config), 'master-timetable.xlsx')}>Excel</Button>
          </div>
        }
        primaryAction={<Button variant="primary" icon={<Edit3 className="w-4 h-4" />} onClick={() => onNavigate('/timetable/builder')}>Open Builder</Button>}
      />

      <StatStrip
        items={[
          {label: 'Schedule Status', value: config.status, deltaTone: config.status === 'Published' ? 'positive' : 'negative', meta: config.publishedAt ? `Published ${config.publishedAt}` : 'Draft only'},
          {label: 'Weekly Periods', value: String(masterItems.length)},
          {label: 'Lectures / Labs', value: `${masterItems.filter((p) => p.sessionType === 'Lecture').length} / ${masterItems.filter((p) => p.sessionType !== 'Lecture').length}`},
          {label: 'Rooms Active', value: String(rooms.filter((r) => r.status === 'Available').length), meta: `${rooms.filter((r) => r.status === 'Maintenance').length} in maintenance`},
          {label: 'Substitutions', value: String(substitutions.filter((s) => s.status === 'Pending').length), meta: 'Pending cover'},
        ]}
      />

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SelectField value={filterDept} onChange={(e) => setFilterDept(e.target.value)} className="!w-auto min-w-[170px]">
            <option value="all">All Departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </SelectField>
          <SelectField value={filterType} onChange={(e) => setFilterType(e.target.value as 'all' | SessionType)} className="!w-auto min-w-[150px]">
            <option value="all">All Session Types</option>
            <option value="Lecture">Lecture</option>
            <option value="Practical">Practical</option>
            <option value="Lab">Lab</option>
          </SelectField>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          {(['Lecture', 'Practical', 'Lab'] as SessionType[]).map((t) => (
            <span key={t} className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className={`w-3 h-3 rounded border ${SESSION_TYPE_STYLE[t]}`} />
              {t}
            </span>
          ))}
        </div>
      </div>

      {renderGrid(masterItems, false)}
    </div>
  );
}
