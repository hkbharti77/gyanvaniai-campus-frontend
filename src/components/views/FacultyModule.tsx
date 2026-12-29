import {useMemo, useState} from 'react';
import {Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {ArrowLeft, Download, Edit3, FileText, Mail, Phone, Plus, Power, Trash2, Upload} from 'lucide-react';
import type {FacultyAllocationRecord, FacultyRecord} from '../../data/phase1Data';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, ThemeMode, TimetableSession} from '../../types';
import type {OrgProgram, OrgSubject} from '../../types/academicOrg';
import {
  buildFacultySchedulePdfBlob,
  checkAllocationConflict,
  computeWorkloadMetrics,
} from '../../utils/facultyLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FileUploadDropzone, FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Avatar, Button, Dialog, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface FacultyModuleProps {
  path: string;
  facultyId?: string;
  theme: ThemeMode;
  campusId: CampusId;
  faculty: FacultyRecord[];
  onFacultyChange: (next: FacultyRecord[]) => void;
  allocations: FacultyAllocationRecord[];
  onAllocationsChange: (next: FacultyAllocationRecord[]) => void;
  programs: OrgProgram[];
  subjects: OrgSubject[];
  timetable: TimetableSession[];
  campusAttendanceRate?: number;
  pendingCorrectionsCount?: number;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type ProfileTab =
  | 'overview'
  | 'personal'
  | 'qualifications'
  | 'subjects'
  | 'classes'
  | 'timetable'
  | 'workload'
  | 'documents'
  | 'activity';

export function FacultyModule({
  path,
  facultyId,
  theme,
  campusId,
  faculty,
  onFacultyChange,
  allocations,
  onAllocationsChange,
  programs,
  subjects,
  timetable,
  campusAttendanceRate,
  pendingCorrectionsCount = 0,
  onNavigate,
  onNotify,
}: FacultyModuleProps) {
  // Complete 20-field Add/Edit Form state
  const [formState, setFormState] = useState({
    empId: `EMP-${110 + faculty.length}`,
    name: '',
    avatarUrl: '',
    email: '',
    phone: '',
    dob: '1986-04-12',
    gender: 'Female',
    campusId: (campusId === 'all' ? 'main' : campusId) as 'main' | 'north' | 'science',
    department: 'Computer Science',
    designation: 'Assistant Professor',
    employmentType: 'Full-Time' as NonNullable<FacultyRecord['employmentType']>,
    qualification: 'Ph.D Computer Science',
    specialization: 'Artificial Intelligence',
    experienceYears: '8',
    joinedDate: new Date().toISOString().slice(0, 10),
    reportingManager: 'Dr. Anjali Rao',
    maxHours: '18',
    status: 'Active' as FacultyRecord['status'],
    address: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  // Allocation form state
  const [allocForm, setAllocForm] = useState({
    facultyId: faculty[0]?.id ?? '',
    session: '2026–27',
    program: programs[0]?.name ?? 'B.Tech Computer Science',
    semester: 'Sem 5',
    section: 'A',
    subjectCode: subjects[0]?.code ?? 'CS-301',
    theoryHours: '3',
    practicalHours: '1',
    weeklyPeriods: '4',
  });

  // Profile state
  const [profileTab, setProfileTab] = useState<ProfileTab>('overview');
  const [deptDialogOpen, setDeptDialogOpen] = useState(false);
  const [classTeacherDialogOpen, setClassTeacherDialogOpen] = useState(false);
  const [workloadDialogOpen, setWorkloadDialogOpen] = useState(false);
  const [tempValue, setTempValue] = useState('');
  const [ttFacultyFilter, setTtFacultyFilter] = useState<string>('all');

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const scoped = useMemo(
    () => (campusId === 'all' ? faculty : faculty.filter((f) => f.campusId === campusId)),
    [faculty, campusId],
  );

  const workloadMetrics = useMemo(
    () => computeWorkloadMetrics(scoped, allocations, subjects),
    [scoped, allocations, subjects],
  );

  const chartData = scoped.map((f) => {
    const fAllocs = allocations.filter((a) => a.facultyId === f.id);
    const hrs = Math.max(f.weeklyHours, fAllocs.reduce((s, a) => s + a.theoryHours + a.practicalHours, 0));
    return {
      name: f.name.replace(/^(Dr\.|Prof\.)\s+/, '').split(' ')[0],
      hours: hrs,
      max: f.maxHours,
      overloaded: hrs > f.maxHours,
    };
  });

  const appendActivity = (m: FacultyRecord, action: string) => [
    {id: `fa-log-${Date.now()}`, timestamp: new Date().toISOString().slice(0, 10), actor: 'HR / Academic Dean', action},
    ...(m.activityHistory ?? []),
  ];

  // ==================== 1. FACULTY DASHBOARD ====================
  if (path === '/faculty/dashboard') {
    const active = scoped.filter((f) => f.status === 'Active').length;
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Faculty'}, {label: 'Faculty Dashboard'}]}
          title="Faculty Dashboard"
          description="Monitor teaching capacity, subject assignments, overloaded staff, and department coverage."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/faculty/workload')}>Workload board</Button>}
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => {setEditingMemberId(null); onNavigate('/faculty/new');}}>Add faculty</Button>}
        />
        <StatStrip
          items={[
            {label: 'Active teaching', value: `${active} / ${scoped.length}`},
            {label: 'Assigned hours/wk', value: `${workloadMetrics.totalAssignedHours}h`},
            {label: 'Overloaded staff', value: String(workloadMetrics.overloadedFaculty.length), deltaTone: workloadMetrics.overloadedFaculty.length > 0 ? 'negative' : 'positive'},
            {label: 'Avg Class Attendance', value: campusAttendanceRate !== undefined ? `${campusAttendanceRate.toFixed(1)}%` : '—', meta: `${pendingCorrectionsCount} corr. pending`, deltaTone: campusAttendanceRate !== undefined && campusAttendanceRate < 75 ? 'negative' : 'positive'},
            {label: 'Unassigned subjects', value: String(workloadMetrics.unassignedSubjects.length)},
          ]}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold mb-4">Weekly Teaching Hours vs Maximum Capacity</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                <Bar dataKey="hours" name="Assigned hrs" radius={[4, 4, 0, 0]}>
                  {chartData.map((d) => (
                    <Cell key={d.name} fill={d.overloaded ? '#DC2626' : theme === 'dark' ? '#60A5FA' : '#2563EB'} />
                  ))}
                </Bar>
                <Bar dataKey="max" name="Max capacity" fill={theme === 'dark' ? '#334155' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 2. ADD / EDIT FACULTY FORM (20 FIELDS) ====================
  if (path === '/faculty/new') {
    const handleSave = () => {
      const errs: Record<string, string> = {};
      if (!formState.empId.trim()) errs.empId = 'Employee ID is required.';
      if (!formState.name.trim()) errs.name = 'Full name is required.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.email.trim())) errs.email = 'Enter a valid official email.';
      if (formState.phone.replace(/\D/g, '').length < 10) errs.phone = 'Enter a valid mobile number.';
      setFormErrors(errs);
      if (Object.keys(errs).length > 0) return;

      if (editingMemberId) {
        onFacultyChange(
          faculty.map((f) =>
            f.id === editingMemberId
              ? {
                  ...f,
                  ...formState,
                  experienceYears: Number(formState.experienceYears) || 0,
                  maxHours: Number(formState.maxHours) || 18,
                  activityHistory: appendActivity(f, 'Updated faculty HR profile'),
                }
              : f,
          ),
        );
        onNotify(`Updated profile for ${formState.name}.`);
        onNavigate(`/faculty/${editingMemberId}`);
        setEditingMemberId(null);
        return;
      }

      const created: FacultyRecord = {
        id: `fac-${Date.now()}`,
        empId: formState.empId.trim(),
        name: formState.name.trim(),
        avatarUrl: formState.avatarUrl || undefined,
        email: formState.email.trim(),
        phone: formState.phone.trim(),
        dob: formState.dob,
        gender: formState.gender,
        campusId: formState.campusId,
        department: formState.department,
        designation: formState.designation,
        employmentType: formState.employmentType,
        qualification: formState.qualification,
        specialization: formState.specialization,
        experienceYears: Number(formState.experienceYears) || 0,
        joinedDate: formState.joinedDate,
        reportingManager: formState.reportingManager,
        weeklyHours: 0,
        maxHours: Number(formState.maxHours) || 18,
        status: formState.status,
        address: formState.address,
        subjects: [],
        documents: [],
        activityHistory: [
          {id: `fl-${Date.now()}`, timestamp: new Date().toISOString().slice(0, 10), actor: 'HR Office', action: `Onboarded faculty member (${formState.empId})`},
        ],
      };
      onFacultyChange([created, ...faculty]);
      onNotify(`Added ${created.name}. Now available in Attendance & Timetable modules.`);
      onNavigate(`/faculty/${created.id}`);
    };

    return (
      <div className="space-y-5 pb-10">
        <PageHeader
          breadcrumbs={[{label: 'Faculty', onClick: () => onNavigate('/faculty')}, {label: editingMemberId ? 'Edit Faculty' : 'Add Faculty'}]}
          title={editingMemberId ? 'Edit Faculty Profile' : 'Add Faculty Member'}
          description="Complete faculty onboarding record. Active faculty automatically sync with Attendance and Timetable selectors."
          secondaryActions={<Button variant="secondary" onClick={() => {setEditingMemberId(null); onNavigate('/faculty');}}>Cancel</Button>}
          primaryAction={<Button variant="primary" onClick={handleSave}>{editingMemberId ? 'Save Changes' : 'Save Faculty'}</Button>}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <FormField label="Employee ID" required error={formErrors.empId}>
              <TextInput value={formState.empId} onChange={(e) => setFormState({...formState, empId: e.target.value})} className="font-mono" />
            </FormField>
            <FormField label="Full Name" required error={formErrors.name}>
              <TextInput value={formState.name} onChange={(e) => setFormState({...formState, name: e.target.value})} placeholder="Dr. Rohan Kulkarni" />
            </FormField>
            <FormField label="Official Email" required error={formErrors.email}>
              <TextInput type="email" value={formState.email} onChange={(e) => setFormState({...formState, email: e.target.value})} />
            </FormField>
            <FormField label="Mobile Number" required error={formErrors.phone}>
              <TextInput value={formState.phone} onChange={(e) => setFormState({...formState, phone: e.target.value})} />
            </FormField>
            <FormField label="Date of Birth">
              <TextInput type="date" value={formState.dob} onChange={(e) => setFormState({...formState, dob: e.target.value})} />
            </FormField>
            <FormField label="Gender">
              <SelectField value={formState.gender} onChange={(e) => setFormState({...formState, gender: e.target.value})}>
                <option value="Female">Female</option><option value="Male">Male</option><option value="Other">Other</option>
              </SelectField>
            </FormField>
            <FormField label="Campus">
              <SelectField value={formState.campusId} onChange={(e) => setFormState({...formState, campusId: e.target.value as 'main' | 'north' | 'science'})}>
                {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Department">
              <SelectField value={formState.department} onChange={(e) => setFormState({...formState, department: e.target.value})}>
                {['Computer Science', 'Engineering', 'Business', 'Sciences', 'Design'].map((d) => <option key={d} value={d}>{d}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Designation">
              <TextInput value={formState.designation} onChange={(e) => setFormState({...formState, designation: e.target.value})} />
            </FormField>
            <FormField label="Employment Type">
              <SelectField value={formState.employmentType} onChange={(e) => setFormState({...formState, employmentType: e.target.value as NonNullable<FacultyRecord['employmentType']>})}>
                {['Full-Time', 'Part-Time', 'Visiting', 'Adjunct'].map((t) => <option key={t} value={t}>{t}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Qualification">
              <TextInput value={formState.qualification} onChange={(e) => setFormState({...formState, qualification: e.target.value})} />
            </FormField>
            <FormField label="Specialization">
              <TextInput value={formState.specialization} onChange={(e) => setFormState({...formState, specialization: e.target.value})} />
            </FormField>
            <FormField label="Experience (Years)">
              <TextInput type="number" value={formState.experienceYears} onChange={(e) => setFormState({...formState, experienceYears: e.target.value})} />
            </FormField>
            <FormField label="Joining Date">
              <TextInput type="date" value={formState.joinedDate} onChange={(e) => setFormState({...formState, joinedDate: e.target.value})} />
            </FormField>
            <FormField label="Reporting Manager">
              <TextInput value={formState.reportingManager} onChange={(e) => setFormState({...formState, reportingManager: e.target.value})} />
            </FormField>
            <FormField label="Max Weekly Workload (hrs)">
              <TextInput type="number" value={formState.maxHours} onChange={(e) => setFormState({...formState, maxHours: e.target.value})} />
            </FormField>
            <FormField label="Current Status">
              <SelectField value={formState.status} onChange={(e) => setFormState({...formState, status: e.target.value as FacultyRecord['status']})}>
                <option value="Active">Active</option><option value="On Leave">On Leave</option><option value="Inactive">Inactive</option>
              </SelectField>
            </FormField>
            <div className="md:col-span-3">
              <FormField label="Address">
                <TextArea rows={2} value={formState.address} onChange={(e) => setFormState({...formState, address: e.target.value})} />
              </FormField>
            </div>
            <div className="md:col-span-3">
              <FormField label="Photograph">
                <FileUploadDropzone
                  label="Upload faculty photograph (JPG/PNG)"
                  accept="image/*"
                  previewUrl={formState.avatarUrl || undefined}
                  previewName="Faculty Photograph"
                  onClear={() => setFormState({...formState, avatarUrl: ''})}
                  onFilesSelected={(files) => {if (files[0]?.dataUrl) setFormState({...formState, avatarUrl: files[0].dataUrl});}}
                />
              </FormField>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 3. SUBJECT ALLOCATION (CONFLICT CHECK) ====================
  if (path === '/faculty/allocations') {
    const handleAddAllocation = () => {
      const sub = subjects.find((s) => s.code === allocForm.subjectCode);
      const candidate = {
        facultyId: allocForm.facultyId,
        session: allocForm.session,
        program: allocForm.program,
        semester: allocForm.semester,
        section: allocForm.section,
        subjectCode: allocForm.subjectCode,
        subjectName: sub?.name ?? allocForm.subjectCode,
        theoryHours: Number(allocForm.theoryHours) || 0,
        practicalHours: Number(allocForm.practicalHours) || 0,
        weeklyPeriods: Number(allocForm.weeklyPeriods) || 0,
      };
      const check = checkAllocationConflict(allocations, candidate);
      if (!check.allowed) {
        onNotify(check.reason ?? 'Allocation conflict detected.', 'error');
        return;
      }
      const created: FacultyAllocationRecord = {id: `fa-${Date.now()}`, ...candidate};
      onAllocationsChange([created, ...allocations]);
      onFacultyChange(
        faculty.map((f) =>
          f.id !== candidate.facultyId
            ? f
            : {
                ...f,
                weeklyHours: f.weeklyHours + candidate.theoryHours + candidate.practicalHours,
                subjects: Array.from(new Set([...f.subjects, candidate.subjectName])),
                activityHistory: appendActivity(f, `Assigned ${candidate.subjectCode} (${candidate.semester} Sec ${candidate.section})`),
              },
        ),
      );
      onNotify(`Allocated ${candidate.subjectCode} to selected faculty.`);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Faculty', onClick: () => onNavigate('/faculty')}, {label: 'Subject Allocation'}]}
          title="Subject Allocation"
          description="Assign faculty to subjects across programs, semesters, and sections. Duplicate and conflicting assignments are automatically blocked."
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <h2 className="text-[15px] font-semibold">Assign Subject</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <FormField label="Faculty">
              <SelectField value={allocForm.facultyId} onChange={(e) => setAllocForm({...allocForm, facultyId: e.target.value})}>
                {faculty.filter((f) => f.status !== 'Inactive').map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Academic Session">
              <TextInput value={allocForm.session} onChange={(e) => setAllocForm({...allocForm, session: e.target.value})} />
            </FormField>
            <FormField label="Program">
              <SelectField value={allocForm.program} onChange={(e) => setAllocForm({...allocForm, program: e.target.value})}>
                {programs.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Semester">
              <SelectField value={allocForm.semester} onChange={(e) => setAllocForm({...allocForm, semester: e.target.value})}>
                {['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'].map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Section">
              <TextInput value={allocForm.section} onChange={(e) => setAllocForm({...allocForm, section: e.target.value})} />
            </FormField>
            <FormField label="Subject">
              <SelectField value={allocForm.subjectCode} onChange={(e) => setAllocForm({...allocForm, subjectCode: e.target.value})}>
                {subjects.map((s) => <option key={s.id} value={s.code}>{s.code} — {s.name}</option>)}
              </SelectField>
            </FormField>
            <FormField label="Theory / Practical Hrs">
              <div className="flex gap-2">
                <TextInput type="number" value={allocForm.theoryHours} onChange={(e) => setAllocForm({...allocForm, theoryHours: e.target.value})} placeholder="T" />
                <TextInput type="number" value={allocForm.practicalHours} onChange={(e) => setAllocForm({...allocForm, practicalHours: e.target.value})} placeholder="P" />
              </div>
            </FormField>
            <FormField label="Weekly Periods">
              <TextInput type="number" value={allocForm.weeklyPeriods} onChange={(e) => setAllocForm({...allocForm, weeklyPeriods: e.target.value})} />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button variant="primary" onClick={handleAddAllocation}>Assign Subject</Button>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[740px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-2.5">Faculty</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5">Program / Sem / Sec</th>
                <th className="px-4 py-2.5 text-right">T / P Hrs</th>
                <th className="px-4 py-2.5 text-right">Periods/Wk</th>
                <th className="px-4 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {allocations.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">No structured subject allocations added yet. Use the form above to assign one.</td></tr>
              ) : (
                allocations.map((a) => {
                  const f = faculty.find((x) => x.id === a.facultyId);
                  return (
                    <tr key={a.id}>
                      <td className="px-4 py-2.5 font-medium">{f?.name ?? a.facultyId}</td>
                      <td className="px-4 py-2.5"><span className="font-mono text-[12px]">{a.subjectCode}</span> · {a.subjectName}</td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">{a.program} · {a.semester} · Sec {a.section}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{a.theoryHours} / {a.practicalHours}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{a.weeklyPeriods}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />} onClick={() => onAllocationsChange(allocations.filter((x) => x.id !== a.id))} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 4. WORKLOAD MANAGEMENT ====================
  if (path === '/faculty/workload') {
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Faculty', onClick: () => onNavigate('/faculty')}, {label: 'Workload Management'}]}
          title="Workload Management"
          description="Track assigned periods, teaching hours, remaining capacity, overloaded faculty, and unassigned subjects."
        />
        <StatStrip
          items={[
            {label: 'Assigned Periods', value: String(workloadMetrics.totalAssignedPeriods)},
            {label: 'Available Periods', value: String(workloadMetrics.totalAvailablePeriods)},
            {label: 'Weekly Teaching Hrs', value: `${workloadMetrics.totalAssignedHours}h`},
            {label: 'Remaining Capacity', value: `${workloadMetrics.remainingCapacityHours}h`},
            {label: 'Overloaded / Unassigned', value: `${workloadMetrics.overloadedFaculty.length} / ${workloadMetrics.unassignedSubjects.length}`},
          ]}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                <Bar dataKey="hours" name="Assigned hrs" radius={[4, 4, 0, 0]}>
                  {chartData.map((d) => <Cell key={d.name} fill={d.overloaded ? '#DC2626' : theme === 'dark' ? '#60A5FA' : '#2563EB'} />)}
                </Bar>
                <Bar dataKey="max" name="Max capacity" fill={theme === 'dark' ? '#334155' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {scoped.map((f) => {
            const pct = Math.min(100, Math.round((f.weeklyHours / f.maxHours) * 100));
            const over = f.weeklyHours > f.maxHours;
            return (
              <div key={f.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="sm:w-56 min-w-0">
                  <p className="text-[14px] font-medium truncate">{f.name}</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{f.department} · {over ? 'Overloaded' : `${Math.max(0, f.maxHours - f.weeklyHours)}h free`}</p>
                </div>
                <div className="flex-1 flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                    <div className={`h-full ${over ? 'bg-[var(--danger)]' : pct >= 90 ? 'bg-[var(--warning)]' : 'bg-[var(--primary)]'}`} style={{width: `${pct}%`}} />
                  </div>
                  <span className="font-mono text-[12px] tabular-nums w-20 text-right">{f.weeklyHours}/{f.maxHours} hrs</span>
                </div>
              </div>
            );
          })}
        </div>
        {workloadMetrics.unassignedSubjects.length > 0 && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-2">
            <h3 className="text-[14px] font-semibold">Unassigned Subjects ({workloadMetrics.unassignedSubjects.length})</h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              {workloadMetrics.unassignedSubjects.map((s) => `${s.code} ${s.name}`).join(' · ')}
            </p>
          </div>
        )}
      </div>
    );
  }

  // ==================== 5. FACULTY TIMETABLE ====================
  if (path === '/faculty/timetable') {
    const selectedMember = ttFacultyFilter === 'all' ? null : faculty.find((f) => f.id === ttFacultyFilter);
    const filteredSlots = selectedMember
      ? timetable.filter((t) => t.instructor.toLowerCase().includes(selectedMember.name.replace(/^(Dr\.|Prof\.)\s+/, '').split(' ')[0].toLowerCase()))
      : timetable;

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Faculty', onClick: () => onNavigate('/faculty')}, {label: 'Faculty Timetable'}]}
          title="Faculty Timetable"
          description="Weekly lecture and lab schedule synchronized directly with the Master Timetable."
          secondaryActions={
            <SelectField className="!w-auto min-w-[200px]" value={ttFacultyFilter} onChange={(e) => setTtFacultyFilter(e.target.value)}>
              <option value="all">All Faculty Members</option>
              {faculty.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </SelectField>
          }
          primaryAction={
            selectedMember ? (
              <Button
                variant="primary"
                icon={<Download className="w-4 h-4" />}
                onClick={() =>
                  triggerBlobDownload(
                    buildFacultySchedulePdfBlob(selectedMember, filteredSlots, allocations.filter((a) => a.facultyId === selectedMember.id)),
                    `${selectedMember.empId}-schedule.pdf`,
                  )
                }
              >
                Download Schedule PDF
              </Button>
            ) : undefined
          }
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {filteredSlots.map((slot) => (
            <div key={slot.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
              <div>
                <p className="font-medium">{slot.courseCode} · {slot.courseTitle}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{slot.instructor} · Room {slot.room} · Sec {slot.section}</p>
              </div>
              <span className="font-mono text-[12px] text-[var(--primary)]">{slot.day} {slot.startHour}:00 ({slot.durationHours}h)</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== 6. FACULTY DETAILS (/faculty/:id — 9 TABS) ====================
  if (facultyId) {
    const member = faculty.find((f) => f.id === facultyId);
    if (!member) {
      return (
        <div className="py-16 max-w-lg mx-auto text-center space-y-4">
          <p className="text-[12px] font-mono font-semibold text-[var(--danger)]">Record Not Found</p>
          <h1 className="text-[22px] font-semibold">Faculty Member Not Found</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            No faculty record matches ID <span className="font-mono text-[var(--text-primary)]">{facultyId}</span>.
          </p>
          <Button variant="primary" onClick={() => onNavigate('/faculty')}>Back to Faculty Directory</Button>
        </div>
      );
    }
    const campusName = CAMPUSES.find((c) => c.id === member.campusId)?.name ?? 'Main Campus';
    const memberAllocs = allocations.filter((a) => a.facultyId === member.id);
    const memberSlots = timetable.filter((t) =>
      t.instructor.toLowerCase().includes(member.name.replace(/^(Dr\.|Prof\.)\s+/, '').split(' ')[0].toLowerCase()),
    );

    const tabs: Array<{id: ProfileTab; label: string}> = [
      {id: 'overview', label: 'Overview'},
      {id: 'personal', label: 'Personal Details'},
      {id: 'qualifications', label: 'Qualifications'},
      {id: 'subjects', label: 'Assigned Subjects'},
      {id: 'classes', label: 'Assigned Classes'},
      {id: 'timetable', label: 'Weekly Timetable'},
      {id: 'workload', label: 'Workload'},
      {id: 'documents', label: 'Documents'},
      {id: 'activity', label: 'Activity History'},
    ];

    const openEdit = () => {
      setEditingMemberId(member.id);
      setFormState({
        empId: member.empId,
        name: member.name,
        avatarUrl: member.avatarUrl ?? '',
        email: member.email,
        phone: member.phone,
        dob: member.dob ?? '1986-04-12',
        gender: member.gender ?? 'Female',
        campusId: member.campusId,
        department: member.department,
        designation: member.designation,
        employmentType: member.employmentType ?? 'Full-Time',
        qualification: member.qualification ?? 'Ph.D',
        specialization: member.specialization ?? member.department,
        experienceYears: String(member.experienceYears ?? 8),
        joinedDate: member.joinedDate,
        reportingManager: member.reportingManager ?? 'Dr. Anjali Rao',
        maxHours: String(member.maxHours),
        status: member.status,
        address: member.address ?? '',
      });
      onNavigate('/faculty/new');
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Faculty', onClick: () => onNavigate('/faculty')}, {label: member.name}]}
          title={member.name}
          description={`${member.designation} · ${member.department} · ${campusName} · ${member.empId}`}
          secondaryActions={
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={() => onNavigate('/faculty')}>Back</Button>
              <Button size="sm" variant="secondary" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={openEdit}>Edit</Button>
              <Button size="sm" variant="secondary" onClick={() => {setTempValue(member.department); setDeptDialogOpen(true);}}>Department</Button>
              <Button size="sm" variant="secondary" onClick={() => {setTempValue(member.classTeacherOf ?? ''); setClassTeacherDialogOpen(true);}}>Class Teacher</Button>
              <Button size="sm" variant="secondary" onClick={() => {setTempValue(String(member.maxHours)); setWorkloadDialogOpen(true);}}>Workload</Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Power className="w-3.5 h-3.5" />}
                onClick={() => {
                  const nextStatus: FacultyRecord['status'] = member.status === 'Inactive' ? 'Active' : 'Inactive';
                  onFacultyChange(faculty.map((f) => (f.id === member.id ? {...f, status: nextStatus, activityHistory: appendActivity(f, `Set status to ${nextStatus}`)} : f)));
                  onNotify(`${member.name} is now ${nextStatus}. Attendance & Timetable options updated.`);
                }}
              >
                {member.status === 'Inactive' ? 'Activate' : 'Deactivate'}
              </Button>
            </div>
          }
          primaryAction={
            <Button
              size="sm"
              variant="primary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => triggerBlobDownload(buildFacultySchedulePdfBlob(member, memberSlots, memberAllocs), `${member.empId}-schedule.pdf`)}
            >
              Schedule PDF
            </Button>
          }
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 flex items-center gap-4">
          <Avatar name={member.name} src={member.avatarUrl} size="xl" />
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-[18px] font-semibold">{member.name}</h2>
              <StatusText label={member.status} tone={member.status === 'Active' ? 'success' : member.status === 'Inactive' ? 'danger' : 'warning'} />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{member.email}</span>
              <span className="inline-flex items-center gap-1.5 font-mono"><Phone className="w-3.5 h-3.5" />{member.phone}</span>
            </div>
          </div>
        </div>

        <div className="border-b border-[var(--border-default)] overflow-x-auto gv-scroll">
          <div className="flex items-center gap-1 min-w-max">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setProfileTab(t.id)}
                className={`px-3.5 py-2.5 text-[13px] font-medium border-b-2 whitespace-nowrap ${
                  profileTab === t.id ? 'border-[var(--primary)] text-[var(--primary)]' : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {profileTab === 'overview' && (
          <StatStrip
            items={[
              {label: 'Weekly hours', value: `${member.weeklyHours} hrs`},
              {label: 'Max capacity', value: `${member.maxHours} hrs`},
              {label: 'Assigned subjects', value: String(member.subjects.length)},
              {label: 'Class teacher of', value: member.classTeacherOf || 'None'},
            ]}
          />
        )}
        {profileTab === 'personal' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 grid grid-cols-2 sm:grid-cols-3 gap-4 text-[13px]">
            <div><p className="text-[12px] text-[var(--text-muted)]">Employee ID</p><p className="font-mono mt-0.5">{member.empId}</p></div>
            <div><p className="text-[12px] text-[var(--text-muted)]">DOB / Gender</p><p className="mt-0.5">{member.dob ?? '—'} · {member.gender ?? '—'}</p></div>
            <div><p className="text-[12px] text-[var(--text-muted)]">Employment Type</p><p className="mt-0.5">{member.employmentType ?? 'Full-Time'}</p></div>
            <div><p className="text-[12px] text-[var(--text-muted)]">Reporting Manager</p><p className="mt-0.5">{member.reportingManager ?? 'Dr. Anjali Rao'}</p></div>
            <div><p className="text-[12px] text-[var(--text-muted)]">Joining Date</p><p className="font-mono mt-0.5">{member.joinedDate}</p></div>
            <div className="col-span-2 sm:col-span-3"><p className="text-[12px] text-[var(--text-muted)]">Address</p><p className="mt-0.5">{member.address || 'Not recorded'}</p></div>
          </div>
        )}
        {profileTab === 'qualifications' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
            <div><p className="text-[12px] text-[var(--text-muted)]">Highest Qualification</p><p className="font-medium mt-0.5">{member.qualification ?? 'Ph.D'}</p></div>
            <div><p className="text-[12px] text-[var(--text-muted)]">Specialization</p><p className="mt-0.5">{member.specialization ?? member.department}</p></div>
            <div><p className="text-[12px] text-[var(--text-muted)]">Teaching Experience</p><p className="font-mono mt-0.5">{member.experienceYears ?? 8} years</p></div>
          </div>
        )}
        {profileTab === 'subjects' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
            <div className="px-5 py-3 flex items-center justify-between">
              <h3 className="text-[14px] font-semibold">Assigned Subjects</h3>
              <Button size="sm" variant="secondary" onClick={() => onNavigate('/faculty/allocations')}>Assign Subject</Button>
            </div>
            {member.subjects.length === 0 ? <p className="p-5 text-[13px] text-[var(--text-muted)]">No subjects assigned yet.</p> : member.subjects.map((sub) => (
              <div key={sub} className="px-5 py-3 text-[13px]">{sub}</div>
            ))}
          </div>
        )}
        {profileTab === 'classes' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3 text-[13px]">
            <p><span className="text-[var(--text-muted)]">Class Teacher Responsibility:</span> <strong>{member.classTeacherOf || 'None assigned'}</strong></p>
            <Button size="sm" variant="secondary" onClick={() => {setTempValue(member.classTeacherOf ?? ''); setClassTeacherDialogOpen(true);}}>Update Class Teacher</Button>
          </div>
        )}
        {profileTab === 'timetable' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
            {memberSlots.length === 0 ? <p className="p-5 text-[13px] text-[var(--text-muted)]">No live timetable slots matched for {member.name}.</p> : memberSlots.map((s) => (
              <div key={s.id} className="px-5 py-3 flex items-center justify-between text-[13px]">
                <div><p className="font-medium">{s.courseCode} · {s.courseTitle}</p><p className="text-[12px] text-[var(--text-secondary)]">Room {s.room} · Sec {s.section}</p></div>
                <span className="font-mono text-[12px] text-[var(--primary)]">{s.day} {s.startHour}:00</span>
              </div>
            ))}
          </div>
        )}
        {profileTab === 'workload' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3 text-[13px]">
            <p>Assigned: <strong className="font-mono">{member.weeklyHours} hrs/wk</strong> · Max Capacity: <strong className="font-mono">{member.maxHours} hrs/wk</strong> · Remaining: <strong className="font-mono">{Math.max(0, member.maxHours - member.weeklyHours)} hrs/wk</strong></p>
            <Button size="sm" variant="secondary" onClick={() => {setTempValue(String(member.maxHours)); setWorkloadDialogOpen(true);}}>Update Max Workload</Button>
          </div>
        )}
        {profileTab === 'documents' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[var(--border-default)] text-[13px] font-medium cursor-pointer hover:bg-[var(--bg-hover)]">
              <Upload className="w-4 h-4" /> Upload Document
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const newDoc = {id: `fdoc-${Date.now()}`, name: file.name, size: `${Math.max(1, Math.round(file.size / 1024))} KB`, uploadedAt: new Date().toISOString().slice(0, 10)};
                  onFacultyChange(faculty.map((f) => (f.id === member.id ? {...f, documents: [newDoc, ...(f.documents ?? [])], activityHistory: appendActivity(f, `Uploaded document ${file.name}`)} : f)));
                  onNotify(`Uploaded ${file.name}.`);
                }}
              />
            </label>
            <div className="divide-y divide-[var(--border-subtle)]">
              {(member.documents ?? []).length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No faculty documents uploaded yet.</p> : (member.documents ?? []).map((d) => (
                <div key={d.id} className="py-2.5 flex items-center gap-2.5 text-[13px]"><FileText className="w-4 h-4 text-[var(--primary)]" /><span>{d.name}</span><span className="font-mono text-[11px] text-[var(--text-muted)]">({d.size} · {d.uploadedAt})</span></div>
              ))}
            </div>
          </div>
        )}
        {profileTab === 'activity' && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
            {(member.activityHistory ?? []).length === 0 ? <p className="text-[13px] text-[var(--text-muted)]">No recent activity logged.</p> : (member.activityHistory ?? []).map((l) => (
              <div key={l.id} className="text-[13px]"><p className="font-medium">{l.action}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{l.timestamp} · {l.actor}</p></div>
            ))}
          </div>
        )}

        {/* Action Dialogs */}
        <Dialog
          open={deptDialogOpen}
          onClose={() => setDeptDialogOpen(false)}
          title="Assign Department"
          footer={<><Button variant="secondary" onClick={() => setDeptDialogOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => {onFacultyChange(faculty.map((f) => (f.id === member.id ? {...f, department: tempValue, activityHistory: appendActivity(f, `Reassigned department to ${tempValue}`)} : f))); setDeptDialogOpen(false); onNotify(`Moved ${member.name} to ${tempValue}.`);}}>Save</Button></>}
        >
          <FormField label="Department"><SelectField value={tempValue} onChange={(e) => setTempValue(e.target.value)}>{['Computer Science', 'Engineering', 'Business', 'Sciences', 'Design'].map((d) => <option key={d} value={d}>{d}</option>)}</SelectField></FormField>
        </Dialog>

        <Dialog
          open={classTeacherDialogOpen}
          onClose={() => setClassTeacherDialogOpen(false)}
          title="Assign Class Teacher"
          footer={<><Button variant="secondary" onClick={() => setClassTeacherDialogOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => {onFacultyChange(faculty.map((f) => (f.id === member.id ? {...f, classTeacherOf: tempValue, activityHistory: appendActivity(f, `Assigned class teacher for ${tempValue}`)} : f))); setClassTeacherDialogOpen(false); onNotify(`Updated class teacher assignment.`);}}>Save</Button></>}
        >
          <FormField label="Class / Section"><TextInput placeholder="e.g. B.Tech CS Sem 5 Sec A" value={tempValue} onChange={(e) => setTempValue(e.target.value)} /></FormField>
        </Dialog>

        <Dialog
          open={workloadDialogOpen}
          onClose={() => setWorkloadDialogOpen(false)}
          title="Update Maximum Workload"
          footer={<><Button variant="secondary" onClick={() => setWorkloadDialogOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => {const cap = Math.max(4, Number(tempValue) || 18); onFacultyChange(faculty.map((f) => (f.id === member.id ? {...f, maxHours: cap, activityHistory: appendActivity(f, `Updated max weekly workload to ${cap} hrs`)} : f))); setWorkloadDialogOpen(false); onNotify(`Updated weekly capacity to ${cap} hrs.`);}}>Save</Button></>}
        >
          <FormField label="Maximum Weekly Hours"><TextInput type="number" value={tempValue} onChange={(e) => setTempValue(e.target.value)} /></FormField>
        </Dialog>
      </div>
    );
  }

  // ==================== 7. FACULTY DIRECTORY (/faculty) ====================
  const columns: DataTableColumn<FacultyRecord>[] = [
    {
      key: 'name',
      label: 'Faculty',
      sortable: true,
      sortAccessor: (r) => r.name,
      minWidth: 215,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={r.name} src={r.avatarUrl} size="sm" />
          <div><p className="font-medium text-[var(--text-primary)]">{r.name}</p><p className="text-[11px] font-mono text-[var(--text-secondary)]">{r.empId}</p></div>
        </div>
      ),
    },
    {key: 'department', label: 'Department', minWidth: 140, render: (r) => r.department},
    {key: 'designation', label: 'Designation', minWidth: 155, render: (r) => r.designation},
    {key: 'weeklyHours', label: 'Load', align: 'right', minWidth: 92, sortable: true, sortAccessor: (r) => r.weeklyHours, render: (r) => <span className={`font-mono text-[12px] ${r.weeklyHours > r.maxHours ? 'text-[var(--danger)] font-medium' : ''}`}>{r.weeklyHours}/{r.maxHours}h</span>},
    {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : r.status === 'Inactive' ? 'danger' : 'warning'} />},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Faculty'}, {label: 'Faculty Directory'}]}
        title="Faculty Directory"
        description="Search teaching staff, inspect weekly loads, export directory CSV, and manage subject allocations."
        secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/faculty/timetable')}>Faculty Timetable</Button>}
        primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => {setEditingMemberId(null); onNavigate('/faculty/new');}}>Add faculty</Button>}
      />
      <DataTable
        tableId="faculty-dir"
        data={scoped}
        columns={columns}
        searchPlaceholder="Search faculty by name, department, or ID..."
        searchAccessor={(r) => `${r.name} ${r.empId} ${r.department} ${r.email}`}
        onRowClick={(row) => onNavigate(`/faculty/${row.id}`)}
        exportFileName="faculty-directory.csv"
      />
    </div>
  );
}
