import {useMemo, useState} from 'react';
import {Check, Edit3, Plus, Trash2} from 'lucide-react';
import type {
  CurriculumEntry,
  OrgCampus,
  OrgDepartment,
  OrgProgram,
  OrgSubject,
} from '../../types/academicOrg';
import {
  checkDepartmentDeleteDependencies,
  checkProgramDeleteDependencies,
  checkSubjectDeleteDependencies,
  filterDepartmentsByCampus,
  filterProgramsByDepartment,
  filterSubjectsByProgramAndSemester,
  isDuplicateCode,
  normalizeCode,
  type DependencyContext,
} from '../../utils/academicOrgLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';
import {BlockedDialog} from './InstitutionCampusModule';

interface DepartmentCourseModuleProps {
  path: string;
  campuses: OrgCampus[];
  departments: OrgDepartment[];
  onDepartmentsChange: (next: OrgDepartment[]) => void;
  programs: OrgProgram[];
  onProgramsChange: (next: OrgProgram[]) => void;
  subjects: OrgSubject[];
  onSubjectsChange: (next: OrgSubject[]) => void;
  curriculum: CurriculumEntry[];
  onCurriculumChange: (next: CurriculumEntry[]) => void;
  facultyNames: string[];
  depCtx: DependencyContext;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function DepartmentCourseModule({
  path,
  campuses,
  departments,
  onDepartmentsChange,
  programs,
  onProgramsChange,
  subjects,
  onSubjectsChange,
  curriculum,
  onCurriculumChange,
  facultyNames,
  depCtx,
  onNavigate,
  onNotify,
}: DepartmentCourseModuleProps) {
  // Dependent cascading filter state shared across Module 02
  const [filterCampusId, setFilterCampusId] = useState<string>('all');
  const [filterDeptId, setFilterDeptId] = useState<string>('all');
  const [filterProgramId, setFilterProgramId] = useState<string>(programs[0]?.id ?? 'all');
  const [filterSemester, setFilterSemester] = useState<number>(5);

  const [blockedDialog, setBlockedDialog] = useState<{title: string; entityName: string; reasons: string[]} | null>(null);

  // Department Drawer
  const [deptDrawer, setDeptDrawer] = useState(false);
  const [editDeptId, setEditDeptId] = useState<string | null>(null);
  const [deptForm, setDeptForm] = useState<Omit<OrgDepartment, 'id'>>({
    name: '',
    code: '',
    campusId: campuses[0]?.id ?? 'main',
    hod: facultyNames[0] ?? '',
    description: '',
    status: 'Active',
  });
  const [deptErr, setDeptErr] = useState<Record<string, string>>({});

  // Program Drawer
  const [progDrawer, setProgDrawer] = useState(false);
  const [editProgId, setEditProgId] = useState<string | null>(null);
  const [progForm, setProgForm] = useState<Omit<OrgProgram, 'id'>>({
    name: '',
    code: '',
    departmentId: departments[0]?.id ?? 'dept-1',
    level: 'UG',
    duration: '4 years',
    semesters: 8,
    sanctionedSeats: 60,
    eligibility: 'Grade 12 (70%+)',
    courseType: 'Full-Time',
    academicPattern: 'Semester',
    tuition: 6400,
    status: 'Active',
  });
  const [progErr, setProgErr] = useState<Record<string, string>>({});

  // Subject Drawer
  const [subDrawer, setSubDrawer] = useState(false);
  const [editSubId, setEditSubId] = useState<string | null>(null);
  const [subForm, setSubForm] = useState<Omit<OrgSubject, 'id' | 'totalCredits'>>({
    name: '',
    code: '',
    programId: programs[0]?.id ?? 'prog-1',
    semesterNumber: 1,
    subjectType: 'Core',
    theoryCredits: 3,
    practicalCredits: 1,
    assignedFaculty: facultyNames[0] ?? '',
    maxMarks: 100,
    passingMarks: 40,
  });
  const [subErr, setSubErr] = useState<Record<string, string>>({});

  const visibleDepartments = useMemo(
    () => filterDepartmentsByCampus(departments, filterCampusId),
    [departments, filterCampusId],
  );

  const visiblePrograms = useMemo(() => {
    const allowedDeptIds = new Set(visibleDepartments.map((d) => d.id));
    return filterProgramsByDepartment(programs, filterDeptId).filter((p) =>
      filterCampusId === 'all' ? true : allowedDeptIds.has(p.departmentId),
    );
  }, [programs, visibleDepartments, filterDeptId, filterCampusId]);

  const handleCampusFilterChange = (nextCampus: string) => {
    setFilterCampusId(nextCampus);
    setFilterDeptId('all');
    const nextDepts = filterDepartmentsByCampus(departments, nextCampus);
    const nextProg = programs.find((p) => nextDepts.some((d) => d.id === p.departmentId));
    if (nextProg) setFilterProgramId(nextProg.id);
  };

  const handleDeptFilterChange = (nextDept: string) => {
    setFilterDeptId(nextDept);
    const nextProgs = filterProgramsByDepartment(programs, nextDept);
    if (nextProgs[0]) setFilterProgramId(nextProgs[0].id);
  };

  // ==================== /departments ====================
  if (path === '/departments') {
    const saveDept = () => {
      const errs: Record<string, string> = {};
      if (!deptForm.name.trim()) errs.name = 'Department name is required.';
      if (!deptForm.code.trim()) errs.code = 'Department code is required.';
      else if (isDuplicateCode(departments, deptForm.code, editDeptId ?? undefined)) {
        errs.code = `Code "${normalizeCode(deptForm.code)}" already exists.`;
      }
      setDeptErr(errs);
      if (Object.keys(errs).length > 0) return;

      const payload: OrgDepartment = {...deptForm, id: editDeptId ?? `dept-${Date.now()}`, name: deptForm.name.trim(), code: normalizeCode(deptForm.code)};
      if (editDeptId) {
        onDepartmentsChange(departments.map((d) => (d.id === editDeptId ? payload : d)));
        onNotify(`Updated department ${payload.name}.`);
      } else {
        onDepartmentsChange([...departments, payload]);
        onNotify(`Created department ${payload.name}.`);
      }
      setDeptDrawer(false);
    };

    const columns: DataTableColumn<OrgDepartment>[] = [
      {key: 'code', label: 'Code', minWidth: 90, render: (r) => <span className="font-mono text-[12px] font-medium">{r.code}</span>},
      {
        key: 'name',
        label: 'Department',
        minWidth: 220,
        sortable: true,
        sortAccessor: (r) => r.name,
        render: (r) => (
          <div>
            <p className="font-medium text-[var(--text-primary)]">{r.name}</p>
            <p className="text-[12px] text-[var(--text-secondary)] truncate max-w-[260px]">{r.description}</p>
          </div>
        ),
      },
      {key: 'campus', label: 'Campus', minWidth: 130, render: (r) => campuses.find((c) => c.id === r.campusId)?.name ?? r.campusId},
      {key: 'hod', label: 'Head of Dept', minWidth: 160, render: (r) => r.hod},
      {key: 'programs', label: 'Programs', align: 'right', minWidth: 90, render: (r) => programs.filter((p) => p.departmentId === r.id).length},
      {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : 'neutral'} />},
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Institution', onClick: () => onNavigate('/institutions')}, {label: 'Departments'}]}
          title="Department Directory"
          description="Academic units linked to campuses, leadership heads, and offered programs."
          primaryAction={
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditDeptId(null);
                setDeptForm({name: '', code: '', campusId: campuses[0]?.id ?? 'main', hod: facultyNames[0] ?? '', description: '', status: 'Active'});
                setDeptErr({});
                setDeptDrawer(true);
              }}
            >
              Add department
            </Button>
          }
        />
        <StatStrip
          items={[
            {label: 'Total departments', value: String(departments.length)},
            {label: 'Active', value: String(departments.filter((d) => d.status === 'Active').length)},
            {label: 'Linked programs', value: String(programs.length)},
            {label: 'Campuses covered', value: String(new Set(departments.map((d) => d.campusId)).size)},
          ]}
        />
        <DataTable
          tableId="mod2-departments"
          data={visibleDepartments}
          columns={columns}
          searchPlaceholder="Search departments, codes, or HODs..."
          searchAccessor={(r) => `${r.name} ${r.code} ${r.hod} ${r.description}`}
          filters={[
            {
              key: 'campus',
              label: 'Campus',
              options: campuses.map((c) => ({value: c.id, label: c.name})),
              predicate: (r, v) => r.campusId === v,
            },
          ]}
          rowActions={[
            {
              label: 'Edit',
              icon: <Edit3 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                setEditDeptId(r.id);
                const {id: _id, ...rest} = r;
                setDeptForm(rest);
                setDeptErr({});
                setDeptDrawer(true);
              },
            },
            {
              label: 'Delete',
              danger: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                const check = checkDepartmentDeleteDependencies(r, depCtx);
                if (!check.allowed) {
                  setBlockedDialog({title: 'Cannot delete department', entityName: r.name, reasons: check.reasons});
                  return;
                }
                onDepartmentsChange(departments.filter((d) => d.id !== r.id));
                onNotify(`Deleted department ${r.name}.`, 'info');
              },
            },
          ]}
          exportFileName="departments.csv"
        />

        <Drawer
          open={deptDrawer}
          onClose={() => setDeptDrawer(false)}
          title={editDeptId ? 'Edit department' : 'Create department'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeptDrawer(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveDept}>Save department</Button>
            </>
          }
        >
          <div className="space-y-4">
            <FormField label="Department Name" required error={deptErr.name}><TextInput value={deptForm.name} onChange={(e) => setDeptForm((f) => ({...f, name: e.target.value}))} error={!!deptErr.name} /></FormField>
            <FormField label="Department Code" required error={deptErr.code}><TextInput value={deptForm.code} onChange={(e) => setDeptForm((f) => ({...f, code: e.target.value}))} className="font-mono uppercase" error={!!deptErr.code} /></FormField>
            <FormField label="Campus">
              <select value={deptForm.campusId} onChange={(e) => setDeptForm((f) => ({...f, campusId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </FormField>
            <FormField label="Head of Department"><TextInput value={deptForm.hod} onChange={(e) => setDeptForm((f) => ({...f, hod: e.target.value}))} /></FormField>
            <FormField label="Description"><TextArea rows={3} value={deptForm.description} onChange={(e) => setDeptForm((f) => ({...f, description: e.target.value}))} /></FormField>
            <FormField label="Status">
              <select value={deptForm.status} onChange={(e) => setDeptForm((f) => ({...f, status: e.target.value as OrgDepartment['status']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option value="Active">Active</option>
                <option value="Archived">Archived</option>
              </select>
            </FormField>
          </div>
        </Drawer>
        <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
      </div>
    );
  }

  // ==================== /programs ====================
  if (path === '/programs') {
    const saveProg = () => {
      const errs: Record<string, string> = {};
      if (!progForm.name.trim()) errs.name = 'Program name is required.';
      if (!progForm.code.trim()) errs.code = 'Program code is required.';
      else if (isDuplicateCode(programs, progForm.code, editProgId ?? undefined)) {
        errs.code = `Code "${normalizeCode(progForm.code)}" already exists.`;
      }
      setProgErr(errs);
      if (Object.keys(errs).length > 0) return;

      const payload: OrgProgram = {
        ...progForm,
        id: editProgId ?? `prog-${Date.now()}`,
        name: progForm.name.trim(),
        code: normalizeCode(progForm.code),
        semesters: Math.max(1, Number(progForm.semesters) || 4),
        sanctionedSeats: Math.max(1, Number(progForm.sanctionedSeats) || 60),
      };
      if (editProgId) {
        onProgramsChange(programs.map((p) => (p.id === editProgId ? payload : p)));
        onNotify(`Updated program ${payload.name}.`);
      } else {
        onProgramsChange([...programs, payload]);
        onNotify(`Created program ${payload.name}.`);
      }
      setProgDrawer(false);
    };

    const columns: DataTableColumn<OrgProgram>[] = [
      {key: 'code', label: 'Code', minWidth: 105, render: (r) => <span className="font-mono text-[12px] font-medium">{r.code}</span>},
      {key: 'name', label: 'Program', minWidth: 220, sortable: true, sortAccessor: (r) => r.name, render: (r) => (<div><p className="font-medium">{r.name}</p><p className="text-[11px] text-[var(--text-secondary)]">{r.courseType} · {r.academicPattern}</p></div>)},
      {key: 'dept', label: 'Department', minWidth: 150, render: (r) => departments.find((d) => d.id === r.departmentId)?.name ?? '—'},
      {key: 'level', label: 'Level', minWidth: 70, render: (r) => r.level},
      {key: 'semesters', label: 'Semesters', align: 'right', minWidth: 90, render: (r) => r.semesters},
      {key: 'sanctionedSeats', label: 'Seats', align: 'right', minWidth: 80, sortable: true, sortAccessor: (r) => r.sanctionedSeats, render: (r) => r.sanctionedSeats},
      {key: 'eligibility', label: 'Eligibility', minWidth: 150, render: (r) => <span className="text-[12px] text-[var(--text-secondary)]">{r.eligibility}</span>},
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Institution', onClick: () => onNavigate('/institutions')}, {label: 'Programs and Courses'}]}
          title="Program Management"
          description="Filter by campus and department to manage degree patterns, eligibility, and sanctioned intake."
          primaryAction={
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditProgId(null);
                setProgForm({name: '', code: '', departmentId: visibleDepartments[0]?.id ?? departments[0]?.id ?? '', level: 'UG', duration: '4 years', semesters: 8, sanctionedSeats: 60, eligibility: 'Grade 12 (70%+)', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 6400, status: 'Active'});
                setProgErr({});
                setProgDrawer(true);
              }}
            >
              Add program
            </Button>
          }
        />

        {/* Cascading Campus -> Department selector bar */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[180px]">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Campus</label>
            <select value={filterCampusId} onChange={(e) => handleCampusFilterChange(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option value="all">All Campuses</option>
              {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="min-w-[200px]">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Department</label>
            <select value={filterDeptId} onChange={(e) => handleDeptFilterChange(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option value="all">All Departments ({visibleDepartments.length})</option>
              {visibleDepartments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <span className="text-[12px] text-[var(--text-muted)] pb-2">Showing {visiblePrograms.length} program(s)</span>
        </div>

        <DataTable
          tableId="mod2-programs"
          data={visiblePrograms}
          columns={columns}
          searchPlaceholder="Search programs, codes, or eligibility..."
          searchAccessor={(r) => `${r.name} ${r.code} ${r.eligibility} ${r.level}`}
          rowActions={[
            {
              label: 'Edit',
              icon: <Edit3 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                setEditProgId(r.id);
                const {id: _id, ...rest} = r;
                setProgForm(rest);
                setProgErr({});
                setProgDrawer(true);
              },
            },
            {
              label: 'Delete',
              danger: true,
              icon: <Trash2 className="w-3.5 h-3.5" />,
              onClick: (r) => {
                const check = checkProgramDeleteDependencies(r, depCtx);
                if (!check.allowed) {
                  setBlockedDialog({title: 'Cannot delete program', entityName: r.name, reasons: check.reasons});
                  return;
                }
                onProgramsChange(programs.filter((p) => p.id !== r.id));
                onNotify(`Deleted program ${r.name}.`, 'info');
              },
            },
          ]}
          exportFileName="programs.csv"
        />

        <Drawer
          open={progDrawer}
          onClose={() => setProgDrawer(false)}
          title={editProgId ? 'Edit program' : 'Create program'}
          widthClass="sm:max-w-[580px]"
          footer={
            <>
              <Button variant="secondary" onClick={() => setProgDrawer(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveProg}>Save program</Button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Program Name" required error={progErr.name}><TextInput value={progForm.name} onChange={(e) => setProgForm((f) => ({...f, name: e.target.value}))} error={!!progErr.name} /></FormField>
            <FormField label="Program Code" required error={progErr.code}><TextInput value={progForm.code} onChange={(e) => setProgForm((f) => ({...f, code: e.target.value}))} className="font-mono uppercase" error={!!progErr.code} /></FormField>
            <FormField label="Department">
              <select value={progForm.departmentId} onChange={(e) => setProgForm((f) => ({...f, departmentId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </FormField>
            <FormField label="Program Level">
              <select value={progForm.level} onChange={(e) => setProgForm((f) => ({...f, level: e.target.value as OrgProgram['level']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option>UG</option><option>PG</option><option>Diploma</option><option>PhD</option>
              </select>
            </FormField>
            <FormField label="Duration"><TextInput value={progForm.duration} onChange={(e) => setProgForm((f) => ({...f, duration: e.target.value}))} /></FormField>
            <FormField label="Number of Semesters"><TextInput type="number" value={progForm.semesters} onChange={(e) => setProgForm((f) => ({...f, semesters: Number(e.target.value)}))} /></FormField>
            <FormField label="Sanctioned Seats"><TextInput type="number" value={progForm.sanctionedSeats} onChange={(e) => setProgForm((f) => ({...f, sanctionedSeats: Number(e.target.value)}))} /></FormField>
            <FormField label="Course Type">
              <select value={progForm.courseType} onChange={(e) => setProgForm((f) => ({...f, courseType: e.target.value as OrgProgram['courseType']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option>Full-Time</option><option>Part-Time</option><option>Hybrid</option>
              </select>
            </FormField>
            <FormField label="Academic Pattern">
              <select value={progForm.academicPattern} onChange={(e) => setProgForm((f) => ({...f, academicPattern: e.target.value as OrgProgram['academicPattern']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option>Semester</option><option>Trimester</option><option>Annual</option>
              </select>
            </FormField>
            <FormField label="Annual Tuition ($)"><TextInput type="number" value={progForm.tuition} onChange={(e) => setProgForm((f) => ({...f, tuition: Number(e.target.value)}))} /></FormField>
            <div className="sm:col-span-2">
              <FormField label="Eligibility"><TextInput value={progForm.eligibility} onChange={(e) => setProgForm((f) => ({...f, eligibility: e.target.value}))} /></FormField>
            </div>
          </div>
        </Drawer>
        <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
      </div>
    );
  }

  // ==================== /curriculum ====================
  if (path === '/curriculum') {
    const selectedProg = programs.find((p) => p.id === filterProgramId) ?? programs[0];
    const semCount = selectedProg?.semesters ?? 4;
    const activeSem = Math.min(semCount, Math.max(1, filterSemester));
    const currentMapping = curriculum.find((c) => c.programId === selectedProg?.id && c.semesterNumber === activeSem);
    const assignedIds = new Set(currentMapping?.subjectIds ?? []);
    const programSubjects = selectedProg ? subjects.filter((s) => s.programId === selectedProg.id) : subjects;
    const totalCredits = programSubjects.filter((s) => assignedIds.has(s.id)).reduce((sum, s) => sum + s.totalCredits, 0);

    const toggleSubjectAssignment = (subjectId: string) => {
      if (!selectedProg) return;
      const exists = curriculum.find((c) => c.programId === selectedProg.id && c.semesterNumber === activeSem);
      const nextIds = exists
        ? exists.subjectIds.includes(subjectId)
          ? exists.subjectIds.filter((id) => id !== subjectId)
          : [...exists.subjectIds, subjectId]
        : [subjectId];
      const entry: CurriculumEntry = {
        id: exists?.id ?? `cur-${Date.now()}`,
        programId: selectedProg.id,
        semesterNumber: activeSem,
        subjectIds: nextIds,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      onCurriculumChange(exists ? curriculum.map((c) => (c.id === exists.id ? entry : c)) : [...curriculum, entry]);
      onNotify(`Updated curriculum mapping for ${selectedProg.code} Sem ${activeSem}.`, 'info');
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Institution', onClick: () => onNavigate('/institutions')}, {label: 'Curriculum Configuration'}]}
          title="Curriculum Configuration"
          description="Map subjects to each program semester with live credit totals using cascading filters."
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/subjects')}>Manage subjects</Button>}
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[170px]">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Campus</label>
            <select value={filterCampusId} onChange={(e) => handleCampusFilterChange(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option value="all">All Campuses</option>
              {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="min-w-[180px]">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Department</label>
            <select value={filterDeptId} onChange={(e) => handleDeptFilterChange(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option value="all">All Departments</option>
              {visibleDepartments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div className="min-w-[220px]">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Program</label>
            <select value={selectedProg?.id ?? ''} onChange={(e) => {setFilterProgramId(e.target.value); setFilterSemester(1);}} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {visiblePrograms.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
            </select>
          </div>
          <div className="min-w-[140px]">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Semester</label>
            <select value={activeSem} onChange={(e) => setFilterSemester(Number(e.target.value))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {Array.from({length: semCount}, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>Semester {n}</option>
              ))}
            </select>
          </div>
        </div>

        <StatStrip
          items={[
            {label: 'Selected program', value: selectedProg?.code ?? '—'},
            {label: 'Target semester', value: `Sem ${activeSem}`},
            {label: 'Mapped subjects', value: String(assignedIds.size)},
            {label: 'Total credits', value: `${totalCredits} cr`},
          ]}
        />

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          <div className="px-5 py-3 bg-[var(--bg-elevated)] text-[12px] font-medium text-[var(--text-secondary)]">
            Toggle subjects assigned to {selectedProg?.name} · Semester {activeSem}
          </div>
          {programSubjects.length === 0 ? (
            <p className="p-6 text-[13px] text-[var(--text-secondary)]">No subjects created for this program yet.</p>
          ) : (
            programSubjects.map((sub) => {
              const checked = assignedIds.has(sub.id);
              return (
                <div key={sub.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-medium text-[var(--text-primary)]">{sub.code} · {sub.name}</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      {sub.subjectType} · Theory {sub.theoryCredits} + Practical {sub.practicalCredits} = {sub.totalCredits} cr · {sub.assignedFaculty}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={checked ? 'primary' : 'secondary'}
                    icon={checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    onClick={() => toggleSubjectAssignment(sub.id)}
                  >
                    {checked ? 'Assigned' : 'Assign'}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // ==================== /subjects ====================
  const activeProgForSub = programs.find((p) => p.id === filterProgramId);
  const filteredSubjects = filterSubjectsByProgramAndSemester(subjects, filterProgramId === 'all' ? 'all' : filterProgramId, 'all');

  const saveSubject = () => {
    const errs: Record<string, string> = {};
    if (!subForm.name.trim()) errs.name = 'Subject name is required.';
    if (!subForm.code.trim()) errs.code = 'Subject code is required.';
    else if (isDuplicateCode(subjects, subForm.code, editSubId ?? undefined)) {
      errs.code = `Code "${normalizeCode(subForm.code)}" already exists.`;
    }
    if (subForm.passingMarks > subForm.maxMarks) errs.passingMarks = 'Passing marks cannot exceed max marks.';
    setSubErr(errs);
    if (Object.keys(errs).length > 0) return;

    const totalCredits = Number(subForm.theoryCredits) + Number(subForm.practicalCredits);
    const payload: OrgSubject = {
      ...subForm,
      id: editSubId ?? `sub-${Date.now()}`,
      name: subForm.name.trim(),
      code: normalizeCode(subForm.code),
      totalCredits,
    };
    if (editSubId) {
      onSubjectsChange(subjects.map((s) => (s.id === editSubId ? payload : s)));
      onNotify(`Updated subject ${payload.code}.`);
    } else {
      onSubjectsChange([...subjects, payload]);
      onNotify(`Created subject ${payload.code}.`);
    }
    setSubDrawer(false);
  };

  const subColumns: DataTableColumn<OrgSubject>[] = [
    {key: 'code', label: 'Code', minWidth: 100, render: (r) => <span className="font-mono text-[12px] font-medium">{r.code}</span>},
    {key: 'name', label: 'Subject', minWidth: 210, sortable: true, sortAccessor: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span>},
    {key: 'program', label: 'Program', minWidth: 170, render: (r) => programs.find((p) => p.id === r.programId)?.code ?? '—'},
    {key: 'semesterNumber', label: 'Sem', align: 'center', minWidth: 64, render: (r) => `S${r.semesterNumber}`},
    {key: 'subjectType', label: 'Type', minWidth: 90, render: (r) => r.subjectType},
    {key: 'credits', label: 'Credits (T+P)', align: 'right', minWidth: 110, render: (r) => <span className="font-mono text-[12px]">{r.theoryCredits}+{r.practicalCredits}={r.totalCredits}</span>},
    {key: 'marks', label: 'Marks (Pass/Max)', align: 'right', minWidth: 120, render: (r) => <span className="font-mono text-[12px]">{r.passingMarks}/{r.maxMarks}</span>},
    {key: 'assignedFaculty', label: 'Faculty', minWidth: 150, render: (r) => r.assignedFaculty},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Institution', onClick: () => onNavigate('/institutions')}, {label: 'Subjects'}]}
        title="Subject Management"
        description="Manage theory/practical credits, passing thresholds, and assigned faculty per program."
        secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/curriculum')}>Curriculum mapping</Button>}
        primaryAction={
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setEditSubId(null);
              setSubForm({name: '', code: '', programId: activeProgForSub?.id ?? programs[0]?.id ?? '', semesterNumber: 1, subjectType: 'Core', theoryCredits: 3, practicalCredits: 1, assignedFaculty: facultyNames[0] ?? '', maxMarks: 100, passingMarks: 40});
              setSubErr({});
              setSubDrawer(true);
            }}
          >
            Add subject
          </Button>
        }
      />

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[170px]">
          <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Campus</label>
          <select value={filterCampusId} onChange={(e) => handleCampusFilterChange(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
            <option value="all">All Campuses</option>
            {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="min-w-[180px]">
          <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Department</label>
          <select value={filterDeptId} onChange={(e) => handleDeptFilterChange(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
            <option value="all">All Departments</option>
            {visibleDepartments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div className="min-w-[220px]">
          <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Program</label>
          <select value={filterProgramId} onChange={(e) => setFilterProgramId(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
            <option value="all">All Programs</option>
            {visiblePrograms.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>

      <DataTable
        tableId="mod2-subjects"
        data={filteredSubjects}
        columns={subColumns}
        searchPlaceholder="Search subjects, codes, or faculty..."
        searchAccessor={(r) => `${r.name} ${r.code} ${r.assignedFaculty}`}
        rowActions={[
          {
            label: 'Edit',
            icon: <Edit3 className="w-3.5 h-3.5" />,
            onClick: (r) => {
              setEditSubId(r.id);
              const {id: _id, totalCredits: _tc, ...rest} = r;
              setSubForm(rest);
              setSubErr({});
              setSubDrawer(true);
            },
          },
          {
            label: 'Delete',
            danger: true,
            icon: <Trash2 className="w-3.5 h-3.5" />,
            onClick: (r) => {
              const check = checkSubjectDeleteDependencies(r, depCtx);
              if (!check.allowed) {
                setBlockedDialog({title: 'Cannot delete subject', entityName: `${r.code} ${r.name}`, reasons: check.reasons});
                return;
              }
              onSubjectsChange(subjects.filter((s) => s.id !== r.id));
              onNotify(`Deleted subject ${r.code}.`, 'info');
            },
          },
        ]}
        exportFileName="subjects.csv"
      />

      <Drawer
        open={subDrawer}
        onClose={() => setSubDrawer(false)}
        title={editSubId ? 'Edit subject' : 'Create subject'}
        widthClass="sm:max-w-[560px]"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSubDrawer(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveSubject}>Save subject</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Subject Name" required error={subErr.name}><TextInput value={subForm.name} onChange={(e) => setSubForm((f) => ({...f, name: e.target.value}))} error={!!subErr.name} /></FormField>
          <FormField label="Subject Code" required error={subErr.code}><TextInput value={subForm.code} onChange={(e) => setSubForm((f) => ({...f, code: e.target.value}))} className="font-mono uppercase" error={!!subErr.code} /></FormField>
          <FormField label="Program">
            <select value={subForm.programId} onChange={(e) => setSubForm((f) => ({...f, programId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
            </select>
          </FormField>
          <FormField label="Semester">
            <TextInput type="number" min={1} max={12} value={subForm.semesterNumber} onChange={(e) => setSubForm((f) => ({...f, semesterNumber: Number(e.target.value)}))} />
          </FormField>
          <FormField label="Subject Type">
            <select value={subForm.subjectType} onChange={(e) => setSubForm((f) => ({...f, subjectType: e.target.value as OrgSubject['subjectType']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              <option>Core</option><option>Elective</option><option>Lab</option><option>Project</option>
            </select>
          </FormField>
          <FormField label="Assigned Faculty">
            <select value={subForm.assignedFaculty} onChange={(e) => setSubForm((f) => ({...f, assignedFaculty: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {facultyNames.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
            </select>
          </FormField>
          <FormField label="Theory Credits"><TextInput type="number" min={0} value={subForm.theoryCredits} onChange={(e) => setSubForm((f) => ({...f, theoryCredits: Number(e.target.value)}))} /></FormField>
          <FormField label="Practical Credits"><TextInput type="number" min={0} value={subForm.practicalCredits} onChange={(e) => setSubForm((f) => ({...f, practicalCredits: Number(e.target.value)}))} /></FormField>
          <FormField label="Maximum Marks"><TextInput type="number" min={1} value={subForm.maxMarks} onChange={(e) => setSubForm((f) => ({...f, maxMarks: Number(e.target.value)}))} /></FormField>
          <FormField label="Passing Marks" error={subErr.passingMarks}><TextInput type="number" min={0} value={subForm.passingMarks} onChange={(e) => setSubForm((f) => ({...f, passingMarks: Number(e.target.value)}))} error={!!subErr.passingMarks} /></FormField>
          <div className="sm:col-span-2 p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[13px] flex justify-between">
            <span>Calculated Total Credits</span>
            <span className="font-mono font-semibold">{Number(subForm.theoryCredits) + Number(subForm.practicalCredits)} credits</span>
          </div>
        </div>
      </Drawer>
      <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
    </div>
  );
}
