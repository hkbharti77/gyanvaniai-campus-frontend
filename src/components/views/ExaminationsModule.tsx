import React, {useMemo, useRef, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Play,
  Plus,
  Printer,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, StudentRecord, ThemeMode} from '../../types';
import type {
  ExamScheduleItem,
  ExamTypeItem,
  GradeBand,
  GradingConfig,
  MarkEntryFlag,
  MarksSheetState,
  ProcessedStudentResult,
  ResultWorkflowStage,
  StudentMarkEntry,
} from '../../types/exams';
import {
  buildA4MarksheetPdfBlob,
  canTransitionResultStage,
  computeExamReports,
  detectExamScheduleOverlap,
  evaluateSubjectMark,
  exportMarksToExcelBlob,
  parseMarksExcelFile,
  processStudentSemesterResult,
  validateMarkComponent,
  WORKFLOW_ORDER,
} from '../../utils/examsLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {FormField, SelectField, TextInput} from '../ui/FormControls';
import {Button, Dialog, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface ExaminationsModuleProps {
  path: string;
  theme: ThemeMode;
  role: UserRole;
  campusId: CampusId;
  institutionName: string;
  students: StudentRecord[];
  facultyNames: string[];
  examTypes: ExamTypeItem[];
  onExamTypesChange: (next: ExamTypeItem[]) => void;
  schedules: ExamScheduleItem[];
  onSchedulesChange: (next: ExamScheduleItem[]) => void;
  markEntries: StudentMarkEntry[];
  onMarkEntriesChange: (next: StudentMarkEntry[]) => void;
  sheetStates: Record<string, MarksSheetState>;
  onSheetStatesChange: (next: Record<string, MarksSheetState>) => void;
  gradingConfig: GradingConfig;
  onGradingConfigChange: (next: GradingConfig) => void;
  processedResults: ProcessedStudentResult[];
  onProcessedResultsChange: (next: ProcessedStudentResult[]) => void;
  onResultPublished?: (result: ProcessedStudentResult) => void;
  onLogAudit?: (action: string, record: string, prev?: string, next?: string) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const CHART_COLORS = ['#2563EB', '#4F46E5', '#0D9488', '#D97706', '#64748B', '#DC2626'];

export function ExaminationsModule({
  path,
  theme,
  role,
  campusId,
  institutionName,
  students,
  facultyNames,
  examTypes,
  onExamTypesChange,
  schedules,
  onSchedulesChange,
  markEntries,
  onMarkEntriesChange,
  sheetStates,
  onSheetStatesChange,
  gradingConfig,
  onGradingConfigChange,
  processedResults,
  onProcessedResultsChange,
  onResultPublished,
  onLogAudit,
  onNavigate,
  onNotify,
}: ExaminationsModuleProps) {
  const isAdmin = role === 'Super Admin' || role === 'Campus Admin' || role === 'Exam Controller' as string;
  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1E293B' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: '6px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
  };

  const scopedSchedules = useMemo(
    () => (campusId === 'all' ? schedules : schedules.filter((s) => s.campusId === campusId)),
    [schedules, campusId],
  );
  const scopedResults = useMemo(
    () => (campusId === 'all' ? processedResults : processedResults.filter((r) => r.campusId === campusId)),
    [processedResults, campusId],
  );

  // Types modal state
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [newType, setNewType] = useState({code: '', name: '', description: '', weight: '15', maxMarks: '50', passingMarks: '20'});

  // Schedule modal state
  const [schModalOpen, setSchModalOpen] = useState(false);
  const [editingSchId, setEditingSchId] = useState<string | null>(null);
  const [schDraft, setSchDraft] = useState<ExamScheduleItem>({
    id: '',
    examName: 'End Semester · Dec 2026',
    examTypeCode: 'END',
    academicSession: '2026–27',
    campusId: 'main',
    program: 'B.Tech Computer Science',
    semester: 'Sem 5',
    section: 'A',
    subjectCode: 'CS-320',
    subjectTitle: 'Computer Networks',
    facultyName: facultyNames[0] ?? 'Dr. Kavita Rao',
    credits: 4,
    examDate: '2027-01-18',
    startTime: '09:30',
    endTime: '12:30',
    room: 'C-102',
    invigilator: facultyNames[0] ?? 'Dr. Kavita Rao',
    maxMarks: 100,
    passingMarks: 40,
    internalMax: 25,
    externalMax: 50,
    practicalMax: 25,
  });

  // Marks entry state
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(schedules[0]?.id ?? '');
  const [bulkInternal, setBulkInternal] = useState('');
  const [bulkExternal, setBulkExternal] = useState('');
  const [bulkPractical, setBulkPractical] = useState('');
  const excelInputRef = useRef<HTMLInputElement>(null);

  // Approval audit drawer
  const [auditResult, setAuditResult] = useState<ProcessedStudentResult | null>(null);

  // Marksheet preview modal
  const [previewResult, setPreviewResult] = useState<ProcessedStudentResult | null>(null);

  // Results search
  const [resultFilter, setResultFilter] = useState('');

  const reports = useMemo(() => computeExamReports(scopedResults), [scopedResults]);

  const missingMarksCount = useMemo(() => {
    let count = 0;
    for (const e of markEntries) {
      const sch = schedules.find((s) => s.id === e.scheduleId);
      if (!sch || e.flag !== 'Normal') continue;
      if ((sch.internalMax > 0 && e.internalMarks === null) || (sch.externalMax > 0 && e.externalMarks === null) || (sch.practicalMax > 0 && e.practicalMarks === null)) {
        count += 1;
      }
    }
    return count;
  }, [markEntries, schedules]);

  const liveConflicts = useMemo(
    () => (schModalOpen ? detectExamScheduleOverlap(schDraft, schedules) : []),
    [schModalOpen, schDraft, schedules],
  );

  // 1. DASHBOARD
  if (path === '/examinations/dashboard') {
    const publishedCount = scopedResults.filter((r) => r.workflowStage === 'Published').length;
    const pendingApproval = scopedResults.filter((r) => r.workflowStage === 'Submitted' || r.workflowStage === 'Verified' || r.workflowStage === 'Approved').length;
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Dashboard'}]}
          title="Examination & Results Dashboard"
          description="Live exam schedule oversight, marks entry completeness, credit-weighted SGPA/CGPA processing, and RBAC result publishing."
          secondaryActions={
            <Button variant="secondary" onClick={() => onNavigate('/examinations/marks')}>Marks Entry</Button>
          }
          primaryAction={
            <Button variant="primary" icon={<Play className="w-4 h-4" />} onClick={() => onNavigate('/examinations/processing')}>
              Process Results
            </Button>
          }
        />

        <StatStrip
          items={[
            {label: 'Scheduled Papers', value: String(scopedSchedules.length), meta: 'Conflict-checked slots'},
            {label: 'Missing Mark Entries', value: String(missingMarksCount), delta: missingMarksCount > 0 ? 'Never coerced to 0' : 'Complete', deltaTone: missingMarksCount > 0 ? 'negative' : 'positive'},
            {label: 'Pass Rate (Processed)', value: `${reports.passPercent}%`, delta: `${scopedResults.length} students`, deltaTone: 'neutral'},
            {label: 'Published Results', value: String(publishedCount), delta: `${pendingApproval} pending workflow`, deltaTone: 'neutral'},
          ]}
        />

        {missingMarksCount > 0 && (
          <div className="p-4 rounded-lg border border-[var(--warning)]/40 bg-[var(--bg-surface)] flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
              <div className="text-[13px]">
                <p className="font-semibold text-[var(--text-primary)]">{missingMarksCount} mark entry row(s) have unentered components</p>
                <p className="text-[var(--text-secondary)]">Missing marks remain blank (Incomplete) and are never treated as zero automatically.</p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('/examinations/marks')}>Review Marks</Button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Subject-wise Average Performance</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Calculated dynamically from entered marks</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reports.subjectPerformance} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="code" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="avgPercent" name="Avg %" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="passRate" name="Pass %" fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[15px] font-semibold mb-1">Grade Distribution</h2>
            <p className="text-[12px] text-[var(--text-secondary)] mb-4">Based on Example 10-point CBCS config</p>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={reports.gradeDistribution} dataKey="count" nameKey="grade" cx="50%" cy="50%" innerRadius={52} outerRadius={86} paddingAngle={2}>
                    {reports.gradeDistribution.map((entry, idx) => (
                      <Cell key={entry.grade} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Quick Workflow Actions</h2>
            <StatusText label={gradingConfig.isExample ? 'Example Grading Scale Active' : 'Custom Grading Scale'} tone="info" />
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {title: 'Schedule Exam', desc: 'Room, invigilator & section overlap guard', path: '/examinations/schedules'},
              {title: 'Spreadsheet Marks Entry', desc: 'Keyboard grid, Excel import/export', path: '/examinations/marks'},
              {title: 'Approve & Publish', desc: 'RBAC Draft → Published workflow', path: '/examinations/approval'},
              {title: 'A4 Marksheets', desc: 'Watermarked DEMO PDF transcript', path: '/examinations/marksheets'},
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className="text-left p-4 rounded-md border border-[var(--border-default)] hover:border-[var(--primary)]/50 bg-[var(--bg-elevated)] transition-colors"
              >
                <p className="text-[13px] font-semibold text-[var(--text-primary)]">{item.title}</p>
                <p className="text-[12px] text-[var(--text-secondary)] mt-1">{item.desc}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 2. EXAMINATION TYPES
  if (path === '/examinations/types') {
    const handleAddType = () => {
      if (!newType.code.trim() || !newType.name.trim()) {
        onNotify('Enter both code and examination type name.', 'error');
        return;
      }
      if (examTypes.some((t) => t.code.toLowerCase() === newType.code.trim().toLowerCase())) {
        onNotify(`Exam type code "${newType.code.trim()}" already exists.`, 'error');
        return;
      }
      const created: ExamTypeItem = {
        id: `et-c-${Date.now()}`,
        code: newType.code.trim().toUpperCase(),
        name: newType.name.trim(),
        description: newType.description.trim() || 'Custom institutional assessment type.',
        defaultWeightPercent: Number(newType.weight) || 10,
        defaultMaxMarks: Number(newType.maxMarks) || 50,
        defaultPassingMarks: Number(newType.passingMarks) || 20,
        isCustom: true,
        active: true,
      };
      onExamTypesChange([...examTypes, created]);
      onLogAudit?.('Create Exam Type', created.name, undefined, `${created.code} (${created.defaultMaxMarks} marks)`);
      setTypeModalOpen(false);
      setNewType({code: '', name: '', description: '', weight: '15', maxMarks: '50', passingMarks: '20'});
      onNotify(`Created custom exam type ${created.name}.`);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Exam Types'}]}
          title="Examination Types"
          description="Standard institutional assessment categories plus custom examination types."
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setTypeModalOpen(true)}>Create Custom Type</Button>}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[680px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Type Name</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3 text-right">Weight</th>
                <th className="px-5 py-3 text-right">Default Max / Pass</th>
                <th className="px-5 py-3">Source</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {examTypes.map((et) => (
                <tr key={et.id}>
                  <td className="px-5 py-3 font-mono text-[12px] font-medium">{et.code}</td>
                  <td className="px-5 py-3 font-medium">{et.name}</td>
                  <td className="px-5 py-3 text-[var(--text-secondary)] max-w-xs">{et.description}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{et.defaultWeightPercent}%</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">{et.defaultMaxMarks} / {et.defaultPassingMarks}</td>
                  <td className="px-5 py-3 text-[var(--text-secondary)]">{et.isCustom ? 'Custom' : 'Standard'}</td>
                  <td className="px-5 py-3"><StatusText label={et.active ? 'Active' : 'Disabled'} tone={et.active ? 'success' : 'neutral'} /></td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        onExamTypesChange(examTypes.map((x) => (x.id === et.id ? {...x, active: !x.active} : x)));
                        onNotify(`${et.name} ${et.active ? 'disabled' : 'enabled'}.`, 'info');
                      }}
                    >
                      {et.active ? 'Disable' : 'Enable'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Dialog
          open={typeModalOpen}
          onClose={() => setTypeModalOpen(false)}
          title="Create Custom Examination Type"
          maxWidthClass="max-w-md"
          footer={
            <>
              <Button variant="secondary" onClick={() => setTypeModalOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleAddType}>Create Type</Button>
            </>
          }
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Code" required><TextInput value={newType.code} onChange={(e) => setNewType({...newType, code: e.target.value})} placeholder="PROJ" /></FormField>
              <FormField label="Weight %" required><TextInput type="number" value={newType.weight} onChange={(e) => setNewType({...newType, weight: e.target.value})} /></FormField>
            </div>
            <FormField label="Type Name" required><TextInput value={newType.name} onChange={(e) => setNewType({...newType, name: e.target.value})} placeholder="Capstone Project Jury" /></FormField>
            <FormField label="Description"><TextInput value={newType.description} onChange={(e) => setNewType({...newType, description: e.target.value})} /></FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Default Max Marks"><TextInput type="number" value={newType.maxMarks} onChange={(e) => setNewType({...newType, maxMarks: e.target.value})} /></FormField>
              <FormField label="Default Passing Marks"><TextInput type="number" value={newType.passingMarks} onChange={(e) => setNewType({...newType, passingMarks: e.target.value})} /></FormField>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // 3. EXAMINATION SCHEDULING
  if (path === '/examinations/schedules') {
    const openCreate = () => {
      setEditingSchId(null);
      setSchDraft({
        id: `esch-${Date.now()}`,
        examName: 'End Semester · Dec 2026',
        examTypeCode: examTypes[0]?.code ?? 'END',
        academicSession: '2026–27',
        campusId: campusId === 'all' ? 'main' : campusId,
        program: 'B.Tech Computer Science',
        semester: 'Sem 5',
        section: 'A',
        subjectCode: '',
        subjectTitle: '',
        facultyName: facultyNames[0] ?? 'Dr. Kavita Rao',
        credits: 4,
        examDate: '2027-01-18',
        startTime: '09:30',
        endTime: '12:30',
        room: 'C-102',
        invigilator: facultyNames[0] ?? 'Dr. Kavita Rao',
        maxMarks: 100,
        passingMarks: 40,
        internalMax: 25,
        externalMax: 50,
        practicalMax: 25,
      });
      setSchModalOpen(true);
    };

    const handleSaveSchedule = () => {
      if (!schDraft.subjectCode.trim() || !schDraft.subjectTitle.trim() || !schDraft.room.trim()) {
        onNotify('Subject code, title, and room are required.', 'error');
        return;
      }
      if (liveConflicts.length > 0) {
        onNotify(`Schedule blocked: ${liveConflicts[0].message}`, 'error');
        return;
      }
      if (editingSchId) {
        onSchedulesChange(schedules.map((s) => (s.id === editingSchId ? schDraft : s)));
        onLogAudit?.('Update Exam Schedule', `${schDraft.subjectCode} · ${schDraft.examDate}`);
        onNotify(`Updated schedule for ${schDraft.subjectCode}.`);
      } else {
        onSchedulesChange([schDraft, ...schedules]);
        // Initialize blank (null) mark rows for matching enrolled students
        const matchingStudents = students.filter(
          (st) => st.program === schDraft.program || st.section === schDraft.section,
        );
        const newEntries: StudentMarkEntry[] = (matchingStudents.length ? matchingStudents : students.slice(0, 3)).map((st) => ({
          id: `me-${schDraft.id}-${st.id}`,
          scheduleId: schDraft.id,
          studentId: st.id,
          rollNo: st.rollNo,
          studentName: st.name,
          internalMarks: null,
          externalMarks: null,
          practicalMarks: null,
          flag: 'Normal',
          remarks: '',
          updatedAt: new Date().toISOString().slice(0, 10),
        }));
        onMarkEntriesChange([...markEntries, ...newEntries]);
        onSheetStatesChange({...sheetStates, [schDraft.id]: 'Draft'});
        onLogAudit?.('Create Exam Schedule', `${schDraft.subjectCode} · ${schDraft.examDate}`, undefined, `Room ${schDraft.room}`);
        onNotify(`Scheduled ${schDraft.subjectCode} on ${schDraft.examDate}.`);
      }
      setSchModalOpen(false);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Exam Schedule'}]}
          title="Examination Scheduling"
          description="Prevent overlapping rooms, invigilators, and section exam sittings automatically."
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreate}>Schedule Examination</Button>}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[820px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Program / Sem</th>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Invigilator</th>
                <th className="px-4 py-3 text-right">Max / Pass</th>
                <th className="px-4 py-3">Sheet</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {scopedSchedules.map((sch) => (
                <tr key={sch.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{sch.subjectCode} · {sch.subjectTitle}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">{sch.examName} · {sch.credits} Cr</p>
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{sch.program}<br /><span className="text-[11px]">{sch.semester} · Sec {sch.section}</span></td>
                  <td className="px-4 py-3 font-mono text-[12px] tabular-nums">{sch.examDate}<br />{sch.startTime}–{sch.endTime}</td>
                  <td className="px-4 py-3 font-mono text-[12px]">{sch.room}</td>
                  <td className="px-4 py-3">{sch.invigilator}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{sch.maxMarks} / {sch.passingMarks}</td>
                  <td className="px-4 py-3">
                    <StatusText
                      label={sheetStates[sch.id] ?? 'Draft'}
                      tone={sheetStates[sch.id] === 'Locked' ? 'success' : sheetStates[sch.id] === 'Submitted' ? 'info' : 'warning'}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingSchId(sch.id);
                          setSchDraft(sch);
                          setSchModalOpen(true);
                        }}
                      >Edit</Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSelectedScheduleId(sch.id);
                          onNavigate('/examinations/marks');
                        }}
                      >Marks</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Dialog
          open={schModalOpen}
          onClose={() => setSchModalOpen(false)}
          title={editingSchId ? 'Edit Examination Schedule' : 'Schedule Examination'}
          description="Live overlap detection blocks conflicting rooms, invigilators, and sections."
          maxWidthClass="max-w-2xl"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSchModalOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleSaveSchedule} disabled={liveConflicts.length > 0}>
                {editingSchId ? 'Save Changes' : 'Save Schedule'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {liveConflicts.length > 0 && (
              <div className="p-3 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/5 text-[12px] text-[var(--danger)] space-y-1">
                {liveConflicts.map((c, i) => <p key={i} className="font-medium">• {c.message}</p>)}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Examination Name" required><TextInput value={schDraft.examName} onChange={(e) => setSchDraft({...schDraft, examName: e.target.value})} /></FormField>
              <FormField label="Academic Session" required><TextInput value={schDraft.academicSession} onChange={(e) => setSchDraft({...schDraft, academicSession: e.target.value})} /></FormField>
              <FormField label="Campus">
                <SelectField value={schDraft.campusId} onChange={(e) => setSchDraft({...schDraft, campusId: e.target.value as 'main' | 'north' | 'science'})}>
                  {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectField>
              </FormField>
              <FormField label="Program"><TextInput value={schDraft.program} onChange={(e) => setSchDraft({...schDraft, program: e.target.value})} /></FormField>
              <FormField label="Semester"><TextInput value={schDraft.semester} onChange={(e) => setSchDraft({...schDraft, semester: e.target.value})} /></FormField>
              <FormField label="Section"><TextInput value={schDraft.section} onChange={(e) => setSchDraft({...schDraft, section: e.target.value})} /></FormField>
              <FormField label="Subject Code" required><TextInput value={schDraft.subjectCode} onChange={(e) => setSchDraft({...schDraft, subjectCode: e.target.value})} placeholder="CS-320" /></FormField>
              <FormField label="Subject Title" required><TextInput value={schDraft.subjectTitle} onChange={(e) => setSchDraft({...schDraft, subjectTitle: e.target.value})} placeholder="Computer Networks" /></FormField>
              <FormField label="Exam Date" required><TextInput type="date" value={schDraft.examDate} onChange={(e) => setSchDraft({...schDraft, examDate: e.target.value})} /></FormField>
              <div className="grid grid-cols-2 gap-2">
                <FormField label="Start Time" required><TextInput type="time" value={schDraft.startTime} onChange={(e) => setSchDraft({...schDraft, startTime: e.target.value})} /></FormField>
                <FormField label="End Time" required><TextInput type="time" value={schDraft.endTime} onChange={(e) => setSchDraft({...schDraft, endTime: e.target.value})} /></FormField>
              </div>
              <FormField label="Room" required><TextInput value={schDraft.room} onChange={(e) => setSchDraft({...schDraft, room: e.target.value})} placeholder="B-204" /></FormField>
              <FormField label="Invigilator" required>
                <SelectField value={schDraft.invigilator} onChange={(e) => setSchDraft({...schDraft, invigilator: e.target.value})}>
                  {(facultyNames.length ? facultyNames : ['Dr. Kavita Rao', 'Prof. Arjun Mehta', 'Dr. Priya Nair']).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </SelectField>
              </FormField>
              <FormField label="Maximum Marks" required><TextInput type="number" value={schDraft.maxMarks} onChange={(e) => setSchDraft({...schDraft, maxMarks: Number(e.target.value)})} /></FormField>
              <FormField label="Passing Marks" required><TextInput type="number" value={schDraft.passingMarks} onChange={(e) => setSchDraft({...schDraft, passingMarks: Number(e.target.value)})} /></FormField>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // 4. MARKS ENTRY (Spreadsheet-style editable grid)
  if (path === '/examinations/marks') {
    const activeSch = schedules.find((s) => s.id === selectedScheduleId) ?? schedules[0];
    const sheetState: MarksSheetState = activeSch ? (sheetStates[activeSch.id] ?? 'Draft') : 'Draft';
    const isLocked = sheetState === 'Locked';
    const rows = activeSch ? markEntries.filter((m) => m.scheduleId === activeSch.id) : [];

    const updateCell = (entryId: string, field: 'internalMarks' | 'externalMarks' | 'practicalMarks', raw: string) => {
      if (!activeSch || isLocked) return;
      const max = field === 'internalMarks' ? activeSch.internalMax : field === 'externalMarks' ? activeSch.externalMax : activeSch.practicalMax;
      const parsed: number | null = raw.trim() === '' ? null : Number(raw);
      const check = validateMarkComponent(parsed, max);
      if (!check.ok) {
        onNotify(check.error ?? 'Invalid mark value.', 'error');
        return;
      }
      onMarkEntriesChange(
        markEntries.map((m) => (m.id === entryId ? {...m, [field]: parsed, updatedAt: new Date().toISOString().slice(0, 10)} : m)),
      );
    };

    const setRowFlag = (entryId: string, flag: MarkEntryFlag) => {
      if (isLocked) return;
      onMarkEntriesChange(markEntries.map((m) => (m.id === entryId ? {...m, flag} : m)));
    };

    const applyBulkFill = () => {
      if (!activeSch || isLocked) return;
      const iVal = bulkInternal.trim() === '' ? undefined : Number(bulkInternal);
      const eVal = bulkExternal.trim() === '' ? undefined : Number(bulkExternal);
      const pVal = bulkPractical.trim() === '' ? undefined : Number(bulkPractical);
      if (iVal !== undefined && !validateMarkComponent(iVal, activeSch.internalMax).ok) {
        onNotify(`Internal bulk value exceeds ${activeSch.internalMax}.`, 'error');
        return;
      }
      if (eVal !== undefined && !validateMarkComponent(eVal, activeSch.externalMax).ok) {
        onNotify(`External bulk value exceeds ${activeSch.externalMax}.`, 'error');
        return;
      }
      if (pVal !== undefined && !validateMarkComponent(pVal, activeSch.practicalMax).ok) {
        onNotify(`Practical bulk value exceeds ${activeSch.practicalMax}.`, 'error');
        return;
      }
      onMarkEntriesChange(
        markEntries.map((m) => {
          if (m.scheduleId !== activeSch.id || m.flag !== 'Normal') return m;
          return {
            ...m,
            internalMarks: iVal !== undefined ? iVal : m.internalMarks,
            externalMarks: eVal !== undefined ? eVal : m.externalMarks,
            practicalMarks: pVal !== undefined ? pVal : m.practicalMarks,
          };
        }),
      );
      onNotify(`Applied bulk marks fill to ${activeSch.subjectCode}.`);
    };

    const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !activeSch) return;
      try {
        const imported = await parseMarksExcelFile(file);
        let updatedCount = 0;
        const nextEntries = markEntries.map((m) => {
          if (m.scheduleId !== activeSch.id) return m;
          const match = imported.find((r) => r.rollNo === m.rollNo);
          if (!match) return m;
          if (!validateMarkComponent(match.internalMarks, activeSch.internalMax).ok || !validateMarkComponent(match.externalMarks, activeSch.externalMax).ok || !validateMarkComponent(match.practicalMarks, activeSch.practicalMax).ok) {
            return m;
          }
          updatedCount += 1;
          return {
            ...m,
            internalMarks: match.internalMarks,
            externalMarks: match.externalMarks,
            practicalMarks: match.practicalMarks,
            flag: match.flag,
          };
        });
        onMarkEntriesChange(nextEntries);
        onNotify(`Imported ${updatedCount} mark row(s) from ${file.name}.`);
      } catch {
        onNotify('Failed to parse Excel workbook.', 'error');
      } finally {
        e.target.value = '';
      }
    };

    const handleKeyNav = (e: React.KeyboardEvent<HTMLInputElement>, rowIdx: number, colIdx: number) => {
      const key = e.key;
      if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(key)) return;
      e.preventDefault();
      const nextRow = key === 'ArrowUp' ? Math.max(0, rowIdx - 1) : Math.min(rows.length - 1, rowIdx + 1);
      const target = document.querySelector<HTMLInputElement>(`[data-cell="${nextRow}-${colIdx}"]`);
      target?.focus();
      target?.select();
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Marks Entry'}]}
          title="Marks Entry Spreadsheet"
          description="Use arrow keys or Enter to navigate. Blank cells stay Missing (never coerced to zero automatically)."
          secondaryActions={
            <div className="flex items-center gap-2">
              <input ref={excelInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleExcelImport} />
              <Button variant="secondary" size="sm" icon={<Upload className="w-3.5 h-3.5" />} disabled={isLocked} onClick={() => excelInputRef.current?.click()}>Import Excel</Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!activeSch) return;
                  triggerBlobDownload(exportMarksToExcelBlob(rows, activeSch), `${activeSch.subjectCode}_marks.xlsx`);
                  onNotify(`Exported ${activeSch.subjectCode}_marks.xlsx.`);
                }}
              >Export Excel</Button>
            </div>
          }
          primaryAction={
            isLocked ? (
              <Button
                variant="secondary"
                icon={<Lock className="w-4 h-4" />}
                onClick={() => {
                  if (!activeSch) return;
                  onNotify('Correction request submitted to Examination Controller.', 'info');
                  onLogAudit?.('Request Marks Correction', `${activeSch.subjectCode} (${activeSch.examName})`);
                }}
              >Request Correction</Button>
            ) : (
              <Button
                variant="primary"
                icon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => {
                  if (!activeSch) return;
                  onSheetStatesChange({...sheetStates, [activeSch.id]: 'Submitted'});
                  onLogAudit?.('Submit Marks', activeSch.subjectCode, sheetState, 'Submitted');
                  onNotify(`Submitted marks sheet for ${activeSch.subjectCode}.`);
                }}
              >Submit Marks</Button>
            )
          }
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-80 md:w-96">
              <FormField label="Select Examination Paper">
                <SelectField value={activeSch?.id ?? ''} onChange={(e) => setSelectedScheduleId(e.target.value)}>
                  {schedules.map((s) => (
                    <option key={s.id} value={s.id}>{s.subjectCode} · {s.subjectTitle} ({s.semester} {s.section})</option>
                  ))}
                </SelectField>
              </FormField>
            </div>
            <div className="pb-1.5">
              <StatusText label={`Sheet: ${sheetState}`} tone={sheetState === 'Locked' ? 'success' : sheetState === 'Submitted' ? 'info' : 'warning'} />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <input aria-label="Bulk Internal" placeholder={`Int (/${activeSch?.internalMax ?? 0})`} value={bulkInternal} onChange={(e) => setBulkInternal(e.target.value)} className="w-24 h-8 px-2 text-[12px] font-mono rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" />
            <input aria-label="Bulk External" placeholder={`Ext (/${activeSch?.externalMax ?? 0})`} value={bulkExternal} onChange={(e) => setBulkExternal(e.target.value)} className="w-24 h-8 px-2 text-[12px] font-mono rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" />
            <input aria-label="Bulk Practical" placeholder={`Prc (/${activeSch?.practicalMax ?? 0})`} value={bulkPractical} onChange={(e) => setBulkPractical(e.target.value)} className="w-24 h-8 px-2 text-[12px] font-mono rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" />
            <Button size="sm" variant="secondary" disabled={isLocked} icon={<FileSpreadsheet className="w-3.5 h-3.5" />} onClick={applyBulkFill}>Bulk Fill</Button>
            <Button size="sm" variant="ghost" disabled={isLocked} onClick={() => onNotify(`Draft saved for ${activeSch?.subjectCode}.`, 'info')}>Save Draft</Button>
            {isAdmin && !isLocked && (
              <Button
                size="sm"
                variant="secondary"
                icon={<Lock className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!activeSch) return;
                  onSheetStatesChange({...sheetStates, [activeSch.id]: 'Locked'});
                  onLogAudit?.('Lock Marks', activeSch.subjectCode, sheetState, 'Locked');
                  onNotify(`Locked marks sheet for ${activeSch.subjectCode}.`);
                }}
              >Lock Marks</Button>
            )}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[880px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Roll No</th>
                <th className="px-4 py-3">Student Name</th>
                <th className="px-4 py-3 text-right">Internal (/{activeSch?.internalMax ?? 0})</th>
                <th className="px-4 py-3 text-right">External (/{activeSch?.externalMax ?? 0})</th>
                <th className="px-4 py-3 text-right">Practical (/{activeSch?.practicalMax ?? 0})</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-center">Grade</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {activeSch && rows.map((row, idx) => {
                const ev = evaluateSubjectMark(row, activeSch, gradingConfig);
                const disabledCell = isLocked || row.flag !== 'Normal';
                return (
                  <tr key={row.id}>
                    <td className="px-4 py-2.5 font-mono text-[12px]">{row.rollNo}</td>
                    <td className="px-4 py-2.5 font-medium">{row.studentName}</td>
                    <td className="px-4 py-2 text-right">
                      <input
                        data-cell={`${idx}-0`}
                        type="number"
                        disabled={disabledCell}
                        value={row.internalMarks ?? ''}
                        placeholder="—"
                        onKeyDown={(e) => handleKeyNav(e, idx, 0)}
                        onChange={(e) => updateCell(row.id, 'internalMarks', e.target.value)}
                        className="w-20 h-8 px-2 text-right font-mono tabular-nums rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] disabled:opacity-50"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        data-cell={`${idx}-1`}
                        type="number"
                        disabled={disabledCell}
                        value={row.externalMarks ?? ''}
                        placeholder="—"
                        onKeyDown={(e) => handleKeyNav(e, idx, 1)}
                        onChange={(e) => updateCell(row.id, 'externalMarks', e.target.value)}
                        className="w-20 h-8 px-2 text-right font-mono tabular-nums rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] disabled:opacity-50"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        data-cell={`${idx}-2`}
                        type="number"
                        disabled={disabledCell}
                        value={row.practicalMarks ?? ''}
                        placeholder="—"
                        onKeyDown={(e) => handleKeyNav(e, idx, 2)}
                        onChange={(e) => updateCell(row.id, 'practicalMarks', e.target.value)}
                        className="w-20 h-8 px-2 text-right font-mono tabular-nums rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] disabled:opacity-50"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                      {ev.totalObtained !== null ? `${ev.totalObtained}/${ev.maxTotal}` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold">{ev.grade}</td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        label={ev.status}
                        tone={ev.status === 'Pass' ? 'success' : ev.status === 'Missing' ? 'warning' : ev.status === 'Withheld' ? 'info' : 'danger'}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant={row.flag === 'Absent' ? 'danger' : 'ghost'} disabled={isLocked} onClick={() => setRowFlag(row.id, row.flag === 'Absent' ? 'Normal' : 'Absent')}>AB</Button>
                        <Button size="sm" variant={row.flag === 'Withheld' ? 'secondary' : 'ghost'} disabled={isLocked} onClick={() => setRowFlag(row.id, row.flag === 'Withheld' ? 'Normal' : 'Withheld')}>WH</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 5. GRADE CONFIGURATION
  if (path === '/examinations/grading') {
    const updateBand = (id: string, patch: Partial<GradeBand>) => {
      onGradingConfigChange({
        ...gradingConfig,
        bands: gradingConfig.bands.map((b) => (b.id === id ? {...b, ...patch} : b)),
      });
    };
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Grade Configuration'}]}
          title="Grade & Credit Configuration"
          description="Configurable grade bands, grade points, and component-wise passing rules."
          primaryAction={<Button variant="primary" onClick={() => onNotify('Saved grading configuration rules.')}>Save Grading Scale</Button>}
        />
        <div className="p-4 rounded-lg border border-[var(--info)]/40 bg-[var(--bg-surface)] text-[13px] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[var(--info)] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[var(--text-primary)]">{gradingConfig.name}</p>
            <p className="text-[var(--text-secondary)]">{gradingConfig.note}</p>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <FormField label="Overall Passing %">
            <TextInput type="number" value={gradingConfig.overallPassPercent} onChange={(e) => onGradingConfigChange({...gradingConfig, overallPassPercent: Number(e.target.value)})} />
          </FormField>
          <FormField label="Min Internal Pass %">
            <TextInput type="number" value={gradingConfig.minInternalPassPercent} onChange={(e) => onGradingConfigChange({...gradingConfig, minInternalPassPercent: Number(e.target.value)})} />
          </FormField>
          <FormField label="Min External Pass %">
            <TextInput type="number" value={gradingConfig.minExternalPassPercent} onChange={(e) => onGradingConfigChange({...gradingConfig, minExternalPassPercent: Number(e.target.value)})} />
          </FormField>
          <FormField label="Component Rules">
            <label className="h-9 px-3 rounded-md border border-[var(--border-default)] flex items-center gap-2 text-[13px] cursor-pointer">
              <input type="checkbox" checked={gradingConfig.componentPassingRequired} onChange={(e) => onGradingConfigChange({...gradingConfig, componentPassingRequired: e.target.checked})} />
              <span>Enforce per-component pass</span>
            </label>
          </FormField>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[640px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Grade</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3 text-right">Min %</th>
                <th className="px-4 py-3 text-right">Max %</th>
                <th className="px-4 py-3 text-right">Grade Point</th>
                <th className="px-4 py-3">Passing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {gradingConfig.bands.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-2.5"><input value={b.grade} onChange={(e) => updateBand(b.id, {grade: e.target.value})} className="w-16 h-8 px-2 font-semibold rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" /></td>
                  <td className="px-4 py-2.5"><input value={b.label} onChange={(e) => updateBand(b.id, {label: e.target.value})} className="w-36 h-8 px-2 rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" /></td>
                  <td className="px-4 py-2.5 text-right"><input type="number" value={b.minPercent} onChange={(e) => updateBand(b.id, {minPercent: Number(e.target.value)})} className="w-20 h-8 px-2 text-right font-mono rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" /></td>
                  <td className="px-4 py-2.5 text-right"><input type="number" value={b.maxPercent} onChange={(e) => updateBand(b.id, {maxPercent: Number(e.target.value)})} className="w-20 h-8 px-2 text-right font-mono rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" /></td>
                  <td className="px-4 py-2.5 text-right"><input type="number" value={b.gradePoint} onChange={(e) => updateBand(b.id, {gradePoint: Number(e.target.value)})} className="w-16 h-8 px-2 text-right font-mono rounded border border-[var(--border-default)] bg-[var(--bg-elevated)]" /></td>
                  <td className="px-4 py-2.5">
                    <label className="inline-flex items-center gap-2 text-[12px]">
                      <input type="checkbox" checked={b.passing} onChange={(e) => updateBand(b.id, {passing: e.target.checked})} />
                      <span>{b.passing ? 'Pass' : 'Fail'}</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 6. RESULT PROCESSING
  if (path === '/examinations/processing') {
    const runProcessing = () => {
      const uniqueStudentIds = Array.from(new Set(markEntries.map((m) => m.studentId)));
      const next: ProcessedStudentResult[] = uniqueStudentIds.map((sid) => {
        const stu = students.find((s) => s.id === sid);
        const existing = processedResults.find((r) => r.studentId === sid);
        const anyEntry = markEntries.find((m) => m.studentId === sid)!;
        return processStudentSemesterResult({
          studentId: sid,
          rollNo: stu?.rollNo ?? anyEntry.rollNo,
          admissionNo: stu?.admissionNo ?? stu?.rollNo ?? anyEntry.rollNo,
          studentName: stu?.name ?? anyEntry.studentName,
          program: stu?.program ?? 'B.Tech Computer Science',
          campusId: stu?.campusId ?? 'main',
          semester: stu?.semester ?? 'Sem 5',
          section: stu?.section ?? 'A',
          academicSession: '2026–27',
          examName: schedules[0]?.examName ?? 'End Semester · Dec 2026',
          schedules,
          entries: markEntries,
          config: gradingConfig,
          priorCgpa: stu?.gpa ? Math.min(10, Math.max(0, stu.gpa * 2.15)) : 8.1,
          priorCredits: 76,
          existingResult: existing,
        });
      });
      onProcessedResultsChange(next);
      onLogAudit?.('Process Results', `${next.length} students`, undefined, 'Calculated credit-weighted SGPA/CGPA');
      onNotify(`Processed ${next.length} semester result(s) using active grading rules.`);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Result Processing'}]}
          title="Result Processing Engine"
          description="Computes total marks, credit-weighted SGPA/CGPA, earned credits, backlogs, and Incomplete/Withheld flags."
          primaryAction={<Button variant="primary" icon={<Play className="w-4 h-4" />} onClick={runProcessing}>Run Semester Processing</Button>}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[780px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Roll No</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3 text-right">Marks</th>
                <th className="px-4 py-3 text-right">Credits</th>
                <th className="px-4 py-3 text-right">SGPA</th>
                <th className="px-4 py-3 text-right">CGPA</th>
                <th className="px-4 py-3">Backlogs</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Workflow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {scopedResults.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-[12px]">{r.rollNo}</td>
                  <td className="px-4 py-3 font-medium">{r.studentName}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{r.totalObtainedMarks}/{r.totalMaxMarks} ({r.percentage.toFixed(1)}%)</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{r.earnedCredits}/{r.totalCredits}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{r.sgpa.toFixed(2)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{r.cgpa.toFixed(2)}</td>
                  <td className="px-4 py-3 text-[12px] font-mono text-[var(--danger)]">{r.backlogs.length ? r.backlogs.join(', ') : '—'}</td>
                  <td className="px-4 py-3"><StatusText label={r.overallStatus} tone={r.overallStatus === 'Pass' ? 'success' : r.overallStatus === 'Incomplete' ? 'warning' : 'danger'} /></td>
                  <td className="px-4 py-3"><StatusText label={r.workflowStage} tone={r.workflowStage === 'Published' ? 'success' : 'info'} showIcon={false} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 7. RESULT APPROVAL WORKFLOW
  if (path === '/examinations/approval') {
    const advanceStage = (res: ProcessedStudentResult, target: ResultWorkflowStage) => {
      const check = canTransitionResultStage(res.workflowStage, target, role === 'Exam Controller' as string ? 'Super Admin' : role);
      if (!check.ok) {
        onNotify(check.error ?? 'Transition not allowed.', 'error');
        return;
      }
      if (target === 'Published' && res.overallStatus === 'Incomplete') {
        onNotify('Cannot publish an Incomplete result with missing marks.', 'error');
        return;
      }
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const updated: ProcessedStudentResult = {
        ...res,
        workflowStage: target,
        publishedAt: target === 'Published' ? now.slice(0, 10) : res.publishedAt,
        publishedBy: target === 'Published' ? role : res.publishedBy,
        auditTrail: [
          ...res.auditTrail,
          {id: `ea-${Date.now()}`, timestamp: now, actor: role, fromStage: res.workflowStage, toStage: target, note: `Transitioned to ${target}`},
        ],
      };
      onProcessedResultsChange(processedResults.map((x) => (x.id === res.id ? updated : x)));
      onLogAudit?.(`Result ${target}`, `${res.studentName} (${res.semester})`, res.workflowStage, target);
      if (target === 'Published') onResultPublished?.(updated);
      onNotify(`${res.studentName}: ${res.workflowStage} → ${target}.`);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Result Approval'}]}
          title="Result Approval Workflow"
          description="Strict RBAC pipeline: Draft → Submitted → Verified → Approved → Published. Only authorized admins can Approve or Publish."
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[780px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3 text-right">SGPA</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3">Current Stage</th>
                <th className="px-4 py-3 text-right">Next Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {scopedResults.map((res) => {
                const idx = WORKFLOW_ORDER.indexOf(res.workflowStage);
                const nextStage = idx < WORKFLOW_ORDER.length - 1 ? WORKFLOW_ORDER[idx + 1] : null;
                return (
                  <tr key={res.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{res.studentName}</p>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)]">{res.rollNo} · {res.semester}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{res.sgpa.toFixed(2)}</td>
                    <td className="px-4 py-3"><StatusText label={res.overallStatus} tone={res.overallStatus === 'Pass' ? 'success' : res.overallStatus === 'Incomplete' ? 'warning' : 'danger'} /></td>
                    <td className="px-4 py-3"><StatusText label={res.workflowStage} tone={res.workflowStage === 'Published' ? 'success' : 'info'} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setAuditResult(res)}>Audit Trail</Button>
                        {nextStage && (
                          <Button size="sm" variant="primary" onClick={() => advanceStage(res, nextStage)}>
                            Mark {nextStage}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Drawer open={Boolean(auditResult)} onClose={() => setAuditResult(null)} title={`Audit Trail · ${auditResult?.studentName ?? ''}`} subtitle={auditResult?.examName}>
          <div className="space-y-3 border-l border-[var(--border-default)] pl-4 ml-1.5">
            {auditResult?.auditTrail.map((a) => (
              <div key={a.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2 h-2 rounded-full bg-[var(--primary)]" />
                <p className="text-[13px] font-medium">{a.fromStage} → {a.toStage}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{a.note}</p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">{a.timestamp} · {a.actor}</p>
              </div>
            ))}
          </div>
        </Drawer>
      </div>
    );
  }

  // 8. PUBLISHED RESULTS
  if (path === '/examinations/results') {
    const published = scopedResults.filter((r) => {
      if (r.workflowStage !== 'Published') return false;
      if (!resultFilter.trim()) return true;
      const q = resultFilter.toLowerCase();
      return r.studentName.toLowerCase().includes(q) || r.rollNo.toLowerCase().includes(q);
    });
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Published Results'}]}
          title="Published Results"
          description="Only officially Published results are shown here and synced to Student/Parent Portals."
        />
        <div className="max-w-sm">
          <TextInput value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} placeholder="Search by student name or roll no..." />
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {published.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-[var(--text-muted)]">No results published yet.</p>
          ) : published.map((r) => (
            <div key={r.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold">{r.studentName} <span className="font-mono text-[12px] text-[var(--text-secondary)]">({r.rollNo})</span></h3>
                  <p className="text-[12px] text-[var(--text-secondary)]">{r.program} · {r.semester} · Published {r.publishedAt}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-[13px] font-semibold">SGPA {r.sgpa.toFixed(2)} · CGPA {r.cgpa.toFixed(2)}</span>
                  <StatusText label={r.overallStatus} tone={r.overallStatus === 'Pass' ? 'success' : 'danger'} />
                  <Button size="sm" variant="secondary" icon={<Award className="w-3.5 h-3.5" />} onClick={() => setPreviewResult(r)}>Marksheet</Button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px]">
                {r.subjects.map((s) => (
                  <div key={s.subjectCode} className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
                    <span className="truncate">{s.subjectCode} · {s.subjectTitle}</span>
                    <span className="font-mono font-semibold shrink-0">{s.grade}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        {previewResult && (
          <MarksheetPreviewDialog
            result={previewResult}
            institutionName={institutionName}
            onClose={() => setPreviewResult(null)}
            onDownload={() => {
              const campusName = CAMPUSES.find((c) => c.id === previewResult.campusId)?.name ?? previewResult.campusId;
              triggerBlobDownload(
                buildA4MarksheetPdfBlob({institutionName, campusName, result: previewResult}),
                `${previewResult.rollNo}_${previewResult.semester}_Marksheet_DEMO.pdf`,
              );
              onNotify('Downloaded A4 watermarked DEMO marksheet PDF.');
            }}
          />
        )}
      </div>
    );
  }

  // 9. MARKSHEET GENERATION
  if (path === '/examinations/marksheets') {
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Examinations'}, {label: 'Marksheets'}]}
          title="Marksheet Generation (A4 PDF)"
          description="Generate printable A4 statements of grades with institution branding, signatures, and prominent DEMO watermark."
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scopedResults.map((r) => (
            <div key={r.id} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold">{r.studentName}</h3>
                  <p className="text-[12px] font-mono text-[var(--text-secondary)]">{r.rollNo} · {r.semester}</p>
                </div>
                <StatusText label={r.workflowStage} tone={r.workflowStage === 'Published' ? 'success' : 'warning'} />
              </div>
              <div className="text-[12px] text-[var(--text-secondary)] space-y-1">
                <p>SGPA: <strong className="font-mono text-[var(--text-primary)]">{r.sgpa.toFixed(2)}</strong> · CGPA: <strong className="font-mono text-[var(--text-primary)]">{r.cgpa.toFixed(2)}</strong></p>
                <p>Credits Earned: {r.earnedCredits}/{r.totalCredits} · Status: {r.overallStatus}</p>
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="primary" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => setPreviewResult(r)}>Preview A4</Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const campusName = CAMPUSES.find((c) => c.id === r.campusId)?.name ?? r.campusId;
                    triggerBlobDownload(
                      buildA4MarksheetPdfBlob({institutionName, campusName, result: r}),
                      `${r.rollNo}_${r.semester}_Marksheet_DEMO.pdf`,
                    );
                    onNotify(`Downloaded ${r.studentName} A4 DEMO marksheet.`);
                  }}
                >PDF</Button>
              </div>
            </div>
          ))}
        </div>

        {previewResult && (
          <MarksheetPreviewDialog
            result={previewResult}
            institutionName={institutionName}
            onClose={() => setPreviewResult(null)}
            onDownload={() => {
              const campusName = CAMPUSES.find((c) => c.id === previewResult.campusId)?.name ?? previewResult.campusId;
              triggerBlobDownload(
                buildA4MarksheetPdfBlob({institutionName, campusName, result: previewResult}),
                `${previewResult.rollNo}_${previewResult.semester}_Marksheet_DEMO.pdf`,
              );
              onNotify('Downloaded A4 watermarked DEMO marksheet PDF.');
            }}
          />
        )}
      </div>
    );
  }

  // 10. EXAMINATION REPORTS
  const backlogRows = scopedResults.filter((r) => r.overallStatus === 'Fail' || r.backlogs.length > 0);
  const incompleteWithBacklogCount = backlogRows.filter((r) => r.overallStatus === 'Incomplete').length;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Examinations'}, {label: 'Reports'}]}
        title="Examination Reports & Analytics"
        description="All metrics derived dynamically from calculated examination records."
      />
      <StatStrip
        items={[
          {label: 'Overall Pass %', value: `${reports.passPercent}%`},
          {
            label: 'Failed Students',
            value: String(reports.failedStudents.length),
            meta: incompleteWithBacklogCount > 0 ? `${incompleteWithBacklogCount} incomplete w/ backlog` : 'Confirmed failures',
          },
          {label: 'Top SGPA', value: reports.topPerformers[0]?.sgpa.toFixed(2) ?? '—'},
          {label: 'Subjects Analysed', value: String(reports.subjectPerformance.length)},
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-3">Subject & Faculty Performance</h2>
          <table className="w-full text-left text-[13px]">
            <thead className="text-[12px] text-[var(--text-secondary)] border-b border-[var(--border-default)]">
              <tr><th className="py-2">Subject</th><th className="py-2">Faculty</th><th className="py-2 text-right">Avg %</th><th className="py-2 text-right">Pass %</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {reports.subjectPerformance.map((s) => (
                <tr key={s.code}>
                  <td className="py-2.5 font-medium">{s.code} · {s.title}</td>
                  <td className="py-2.5 text-[var(--text-secondary)]">{s.faculty}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{s.avgPercent.toFixed(1)}%</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{s.passRate.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-3">Top Performers</h2>
          <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
            {reports.topPerformers.length === 0 ? (
              <p className="py-4 text-[var(--text-muted)]">No passing records processed yet.</p>
            ) : reports.topPerformers.map((t, i) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">#{i + 1} · {t.studentName}</p>
                  <p className="text-[11px] font-mono text-[var(--text-secondary)]">{t.rollNo} · {t.semester}</p>
                </div>
                <span className="font-mono font-semibold text-[var(--primary)]">SGPA {t.sgpa.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-3">Semester-wise Performance</h2>
          <table className="w-full text-left text-[13px]">
            <thead className="text-[12px] text-[var(--text-secondary)] border-b border-[var(--border-default)]">
              <tr><th className="py-2">Semester</th><th className="py-2 text-right">Students</th><th className="py-2 text-right">Avg SGPA</th><th className="py-2 text-right">Pass %</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {reports.semesterPerformance.length === 0 ? (
                <tr><td colSpan={4} className="py-4 text-[var(--text-muted)]">No semester results calculated yet.</td></tr>
              ) : reports.semesterPerformance.map((sp) => (
                <tr key={sp.semester}>
                  <td className="py-2.5 font-medium">{sp.semester}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{sp.count}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{sp.avgSgpa.toFixed(2)}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{sp.passRate.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[15px] font-semibold mb-3">Grade Distribution</h2>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reports.gradeDistribution} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="grade" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Subjects" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Failed Students & Backlogs</h2>
          <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">{backlogRows.length} student(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[620px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-5 py-2.5">Roll No</th>
                <th className="px-5 py-2.5">Student</th>
                <th className="px-5 py-2.5">Semester</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5">Backlog Subjects</th>
                <th className="px-5 py-2.5 text-right">SGPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {backlogRows.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-6 text-center text-[var(--text-muted)]">No failed students or backlogs in current processed records.</td></tr>
              ) : backlogRows.map((fs) => (
                <tr key={fs.id}>
                  <td className="px-5 py-2.5 font-mono text-[12px]">{fs.rollNo}</td>
                  <td className="px-5 py-2.5 font-medium">{fs.studentName}</td>
                  <td className="px-5 py-2.5">{fs.semester}</td>
                  <td className="px-5 py-2.5">
                    <StatusText label={fs.overallStatus} tone={fs.overallStatus === 'Incomplete' ? 'warning' : 'danger'} />
                  </td>
                  <td className="px-5 py-2.5 font-mono text-[12px] text-[var(--danger)]">{fs.backlogs.join(', ') || '—'}</td>
                  <td className="px-5 py-2.5 text-right font-mono tabular-nums">{fs.sgpa.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function MarksheetPreviewDialog({
  result,
  institutionName,
  onClose,
  onDownload,
}: {
  result: ProcessedStudentResult;
  institutionName: string;
  onClose: () => void;
  onDownload: () => void;
}) {
  const campusName = CAMPUSES.find((c) => c.id === result.campusId)?.name ?? result.campusId;
  return (
    <Dialog
      open
      onClose={onClose}
      title={`A4 Marksheet Preview · ${result.studentName}`}
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={() => window.print()} icon={<Printer className="w-4 h-4" />}>Print</Button>
          <Button variant="primary" onClick={onDownload} icon={<Download className="w-4 h-4" />}>Download A4 PDF</Button>
        </>
      }
    >
      <div className="relative bg-white text-slate-900 border border-slate-300 rounded-md p-6 sm:p-8 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center -rotate-30 opacity-[0.09] text-3xl sm:text-5xl font-bold tracking-widest text-slate-800 whitespace-nowrap"
        >
          DEMO MARKSHEET
        </div>
        <div className="relative z-10 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b-2 border-blue-600 pb-4">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded bg-blue-600 text-white font-bold text-lg flex items-center justify-center">GV</span>
              <div>
                <h3 className="text-lg font-bold text-slate-900">{institutionName}</h3>
                <p className="text-xs text-slate-600">{campusName} · Statement of Grades (A4 Format)</p>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">DEMO WATERMARK</p>
              <p className="text-slate-500 mt-1">{result.academicSession} · {result.semester}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div><dt className="text-slate-500">Student</dt><dd className="font-semibold">{result.studentName}</dd></div>
            <div><dt className="text-slate-500">Roll No</dt><dd className="font-mono">{result.rollNo}</dd></div>
            <div><dt className="text-slate-500">Admission No</dt><dd className="font-mono">{result.admissionNo}</dd></div>
            <div><dt className="text-slate-500">Program</dt><dd className="font-medium">{result.program}</dd></div>
          </dl>

          <table className="w-full text-xs border border-slate-300">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2 text-left border-b border-slate-300">Code</th>
                <th className="p-2 text-left border-b border-slate-300">Subject</th>
                <th className="p-2 text-right border-b border-slate-300">Cr</th>
                <th className="p-2 text-right border-b border-slate-300">Marks</th>
                <th className="p-2 text-center border-b border-slate-300">Grade</th>
                <th className="p-2 text-right border-b border-slate-300">GP</th>
                <th className="p-2 text-center border-b border-slate-300">Result</th>
              </tr>
            </thead>
            <tbody>
              {result.subjects.map((s) => (
                <tr key={s.subjectCode} className="border-b border-slate-200">
                  <td className="p-2 font-mono">{s.subjectCode}</td>
                  <td className="p-2">{s.subjectTitle}</td>
                  <td className="p-2 text-right font-mono">{s.credits}</td>
                  <td className="p-2 text-right font-mono">{s.totalObtained !== null ? `${s.totalObtained}/${s.maxTotal}` : s.status}</td>
                  <td className="p-2 text-center font-semibold">{s.grade}</td>
                  <td className="p-2 text-right font-mono">{s.gradePoint}</td>
                  <td className="p-2 text-center">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="bg-slate-50 border border-slate-200 rounded p-3 flex flex-wrap justify-between gap-3 text-xs">
            <span>SGPA: <strong className="font-mono text-sm">{result.sgpa.toFixed(2)}</strong></span>
            <span>CGPA: <strong className="font-mono text-sm">{result.cgpa.toFixed(2)}</strong></span>
            <span>Credits Earned: <strong className="font-mono">{result.earnedCredits}/{result.totalCredits}</strong></span>
            <span>Status: <strong>{result.overallStatus}</strong></span>
          </div>

          <div className="pt-8 flex justify-between text-xs text-slate-600">
            <div className="border-t border-slate-400 pt-1 px-4">Prepared By</div>
            <div className="border-t border-slate-400 pt-1 px-4">Controller of Examinations</div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
