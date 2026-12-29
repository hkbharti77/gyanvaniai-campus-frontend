import type {
  DependencyCheckResult,
  OrgBatch,
  OrgCampus,
  OrgDepartment,
  OrgInstitution,
  OrgProgram,
  OrgSection,
  OrgSemester,
  OrgSession,
  OrgSubject,
} from '../types/academicOrg';

export interface DependencyContext {
  campuses: OrgCampus[];
  departments: OrgDepartment[];
  programs: OrgProgram[];
  subjects: OrgSubject[];
  sessions: OrgSession[];
  batches: OrgBatch[];
  semesters: OrgSemester[];
  sections: OrgSection[];
  students: Array<{campusId: string; department: string; program: string; section: string; status: string}>;
  faculty: Array<{campusId: string; department: string; subjects: string[]; status: string}>;
  leads: Array<{campusId: string; programInterest: string; stage: string}>;
  transactions: Array<{campusId: string; status: string}>;
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

export function isDuplicateCode<T extends {id: string; code: string}>(
  items: T[],
  candidateCode: string,
  excludeId?: string,
): boolean {
  const norm = normalizeCode(candidateCode);
  if (!norm) return false;
  return items.some((item) => item.id !== excludeId && normalizeCode(item.code) === norm);
}

export function isValidDateRange(startDate: string, endDate: string): boolean {
  if (!startDate || !endDate) return false;
  return startDate < endDate;
}

export function validateSessionInput(
  input: {
    name: string;
    startDate: string;
    endDate: string;
    admissionStartDate: string;
    admissionEndDate: string;
    isCurrent: boolean;
    scopeCampusId: 'all' | string;
    status: OrgSession['status'];
  },
  existing: OrgSession[],
  excludeId?: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) {
    errors.name = 'Session name is required.';
  }
  if (!isValidDateRange(input.startDate, input.endDate)) {
    errors.endDate = 'End date must be strictly after start date.';
  }
  if (!isValidDateRange(input.admissionStartDate, input.admissionEndDate)) {
    errors.admissionEndDate = 'Admission end date must be after admission start date.';
  }
  if (input.admissionStartDate && input.endDate && input.admissionStartDate > input.endDate) {
    errors.admissionStartDate = 'Admission window must start before the session ends.';
  }
  if (input.status === 'Closed' && input.isCurrent) {
    errors.isCurrent = 'A closed session cannot be marked as current.';
  }
  if (input.isCurrent) {
    const conflicting = existing.find(
      (s) =>
        s.id !== excludeId &&
        s.isCurrent &&
        (s.scopeCampusId === input.scopeCampusId ||
          s.scopeCampusId === 'all' ||
          input.scopeCampusId === 'all'),
    );
    if (conflicting) {
      errors.isCurrent = `Conflicts with current session "${conflicting.name}" in overlapping scope.`;
    }
  }
  return errors;
}

export function filterDepartmentsByCampus(
  departments: OrgDepartment[],
  campusId: string,
): OrgDepartment[] {
  if (!campusId || campusId === 'all') return departments;
  return departments.filter((d) => d.campusId === campusId);
}

export function filterProgramsByDepartment(
  programs: OrgProgram[],
  departmentId: string,
): OrgProgram[] {
  if (!departmentId || departmentId === 'all') return programs;
  return programs.filter((p) => p.departmentId === departmentId);
}

export function filterSubjectsByProgramAndSemester(
  subjects: OrgSubject[],
  programId: string,
  semesterNumber?: number | 'all',
): OrgSubject[] {
  return subjects.filter((s) => {
    if (programId && programId !== 'all' && s.programId !== programId) return false;
    if (semesterNumber !== undefined && semesterNumber !== 'all' && s.semesterNumber !== semesterNumber) {
      return false;
    }
    return true;
  });
}

export function generateSemestersForBatch(
  batch: OrgBatch,
  program: OrgProgram,
  session: OrgSession,
  existingSemesters: OrgSemester[],
): OrgSemester[] {
  const existingNums = new Set(
    existingSemesters.filter((s) => s.batchId === batch.id).map((s) => s.semesterNumber),
  );
  const generated: OrgSemester[] = [];
  const start = new Date(`${session.startDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return [];

  for (let n = 1; n <= program.semesters; n += 1) {
    if (existingNums.has(n)) continue;
    const semStart = new Date(start.getTime());
    semStart.setUTCMonth(semStart.getUTCMonth() + (n - 1) * 6);
    const semEnd = new Date(semStart.getTime());
    semEnd.setUTCMonth(semEnd.getUTCMonth() + 5);
    semEnd.setUTCDate(28);

    generated.push({
      id: `sem-${batch.id}-${n}`,
      name: `Semester ${n}`,
      semesterNumber: n,
      programId: program.id,
      batchId: batch.id,
      sessionId: session.id,
      startDate: semStart.toISOString().slice(0, 10),
      endDate: semEnd.toISOString().slice(0, 10),
      status: n === 1 ? 'Active' : 'Upcoming',
    });
  }
  return generated;
}

export function duplicateSessionConfig(
  source: OrgSession,
  nextName: string,
  offsetYears = 1,
): OrgSession {
  const shift = (iso: string): string => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return `${y + offsetYears}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };
  return {
    id: `ses-${Date.now()}`,
    name: nextName.trim(),
    startDate: shift(source.startDate),
    endDate: shift(source.endDate),
    admissionStartDate: shift(source.admissionStartDate),
    admissionEndDate: shift(source.admissionEndDate),
    isCurrent: false,
    status: 'Draft',
    scopeCampusId: source.scopeCampusId,
  };
}

function buildResult(reasons: Array<{count: number; label: string}>): DependencyCheckResult {
  const active = reasons.filter((r) => r.count > 0);
  return {
    allowed: active.length === 0,
    reasons: active.map((r) => `${r.count} ${r.label}`),
    totalBlocking: active.reduce((s, r) => s + r.count, 0),
  };
}

export function checkInstitutionDeleteDependencies(
  institution: OrgInstitution,
  ctx: DependencyContext,
): DependencyCheckResult {
  const linkedCampuses = ctx.campuses.filter((c) => c.institutionId === institution.id);
  const campusIds = new Set(linkedCampuses.map((c) => c.id));
  const studentCount = ctx.students.filter((s) => campusIds.has(s.campusId)).length;
  const facultyCount = ctx.faculty.filter((f) => campusIds.has(f.campusId)).length;
  const leadCount = ctx.leads.filter((l) => campusIds.has(l.campusId)).length;
  const txnCount = ctx.transactions.filter((t) => campusIds.has(t.campusId)).length;

  return buildResult([
    {count: linkedCampuses.length, label: 'linked campus(es)'},
    {count: studentCount, label: 'active student record(s)'},
    {count: facultyCount, label: 'faculty record(s)'},
    {count: leadCount, label: 'admission lead(s)'},
    {count: txnCount, label: 'financial transaction(s)'},
  ]);
}

export function checkCampusDeleteDependencies(
  campus: OrgCampus,
  ctx: DependencyContext,
): DependencyCheckResult {
  return buildResult([
    {count: ctx.departments.filter((d) => d.campusId === campus.id).length, label: 'department(s)'},
    {count: ctx.students.filter((s) => s.campusId === campus.id).length, label: 'student record(s)'},
    {count: ctx.faculty.filter((f) => f.campusId === campus.id).length, label: 'faculty record(s)'},
    {count: ctx.leads.filter((l) => l.campusId === campus.id).length, label: 'admission lead(s)'},
    {count: ctx.transactions.filter((t) => t.campusId === campus.id).length, label: 'financial transaction(s)'},
  ]);
}

export function checkDepartmentDeleteDependencies(
  dept: OrgDepartment,
  ctx: DependencyContext,
): DependencyCheckResult {
  return buildResult([
    {count: ctx.programs.filter((p) => p.departmentId === dept.id).length, label: 'program(s)'},
    {count: ctx.students.filter((s) => s.department === dept.name).length, label: 'student record(s)'},
    {count: ctx.faculty.filter((f) => f.department === dept.name).length, label: 'faculty member(s)'},
  ]);
}

export function checkProgramDeleteDependencies(
  program: OrgProgram,
  ctx: DependencyContext,
): DependencyCheckResult {
  return buildResult([
    {count: ctx.subjects.filter((s) => s.programId === program.id).length, label: 'subject(s)'},
    {count: ctx.batches.filter((b) => b.programId === program.id).length, label: 'academic batch(es)'},
    {count: ctx.students.filter((s) => s.program === program.name).length, label: 'enrolled student(s)'},
    {count: ctx.leads.filter((l) => l.programInterest === program.name).length, label: 'admission inquiry(ies)'},
  ]);
}

export function checkSubjectDeleteDependencies(
  subject: OrgSubject,
  ctx: DependencyContext,
): DependencyCheckResult {
  const facultyRefs = ctx.faculty.filter((f) =>
    f.subjects.some((assigned) => assigned.includes(subject.code)),
  ).length;
  return buildResult([{count: facultyRefs, label: 'faculty subject allocation(s)'}]);
}

export function checkSessionDeleteDependencies(
  session: OrgSession,
  ctx: DependencyContext,
): DependencyCheckResult {
  return buildResult([
    {count: session.isCurrent ? 1 : 0, label: 'current active session flag (close or switch first)'},
    {count: ctx.batches.filter((b) => b.sessionId === session.id).length, label: 'linked batch(es)'},
    {count: ctx.semesters.filter((s) => s.sessionId === session.id).length, label: 'linked semester(s)'},
  ]);
}

export function checkBatchDeleteDependencies(
  batch: OrgBatch,
  ctx: DependencyContext,
): DependencyCheckResult {
  return buildResult([
    {count: ctx.semesters.filter((s) => s.batchId === batch.id).length, label: 'generated semester(s)'},
  ]);
}

export function checkSemesterDeleteDependencies(
  semester: OrgSemester,
  ctx: DependencyContext,
): DependencyCheckResult {
  return buildResult([
    {count: ctx.sections.filter((sec) => sec.semesterId === semester.id).length, label: 'assigned section(s)'},
  ]);
}

export function checkSectionDeleteDependencies(
  section: OrgSection,
  ctx: DependencyContext,
): DependencyCheckResult {
  const studentRefs = ctx.students.filter(
    (s) => s.campusId === section.campusId && s.section === section.name.replace(/^Section\s+/i, ''),
  ).length;
  return buildResult([
    {count: Math.max(section.enrolledCount, studentRefs), label: 'enrolled student(s)'},
  ]);
}
