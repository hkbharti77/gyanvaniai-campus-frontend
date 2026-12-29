import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkCampusDeleteDependencies,
  checkDepartmentDeleteDependencies,
  checkSessionDeleteDependencies,
  duplicateSessionConfig,
  filterDepartmentsByCampus,
  filterProgramsByDepartment,
  filterSubjectsByProgramAndSemester,
  generateSemestersForBatch,
  isDuplicateCode,
  validateSessionInput,
  type DependencyContext,
} from './academicOrgLogic';
import type {OrgBatch, OrgProgram, OrgSession} from '../types/academicOrg';

const baseCtx: DependencyContext = {
  campuses: [
    {id: 'main', name: 'Main Campus', code: 'MC-01', institutionId: 'inst-1', director: 'Dr. A', email: 'a@x.edu', phone: '1', address: 'x', latitude: 12.9, longitude: 77.6, capacity: 1200, status: 'Active'},
  ],
  departments: [
    {id: 'dept-1', name: 'Computer Science', code: 'CSE', campusId: 'main', hod: 'Dr. B', description: '', status: 'Active'},
    {id: 'dept-2', name: 'Business', code: 'BUS', campusId: 'north', hod: 'Dr. C', description: '', status: 'Active'},
  ],
  programs: [
    {id: 'prog-1', name: 'B.Tech CS', code: 'BT-CS', departmentId: 'dept-1', level: 'UG', duration: '4 years', semesters: 4, sanctionedSeats: 120, eligibility: '12th', courseType: 'Full-Time', academicPattern: 'Semester', tuition: 6400, status: 'Active'},
  ],
  subjects: [
    {id: 'sub-1', name: 'OS', code: 'CS-301', programId: 'prog-1', semesterNumber: 1, subjectType: 'Core', theoryCredits: 3, practicalCredits: 1, totalCredits: 4, assignedFaculty: 'Dr. A', maxMarks: 100, passingMarks: 40},
    {id: 'sub-2', name: 'DBMS', code: 'CS-304', programId: 'prog-1', semesterNumber: 2, subjectType: 'Core', theoryCredits: 3, practicalCredits: 1, totalCredits: 4, assignedFaculty: 'Dr. A', maxMarks: 100, passingMarks: 40},
  ],
  sessions: [],
  batches: [],
  semesters: [],
  sections: [],
  students: [{campusId: 'main', department: 'Computer Science', program: 'B.Tech CS', section: 'A', status: 'Active'}],
  faculty: [{campusId: 'main', department: 'Computer Science', subjects: ['CS-301'], status: 'Active'}],
  leads: [{campusId: 'main', programInterest: 'B.Tech CS', stage: 'Applied'}],
  transactions: [{campusId: 'main', status: 'Settled'}],
};

test('isDuplicateCode catches case-insensitive duplicates and ignores excluded id', () => {
  assert.equal(isDuplicateCode(baseCtx.departments, 'cse'), true);
  assert.equal(isDuplicateCode(baseCtx.departments, 'cse', 'dept-1'), false);
  assert.equal(isDuplicateCode(baseCtx.departments, 'PHY'), false);
});

test('validateSessionInput blocks invalid date ranges and conflicting current sessions', () => {
  const existing: OrgSession[] = [
    {id: 's1', name: 'AY 2026-27', startDate: '2026-07-01', endDate: '2027-06-30', admissionStartDate: '2026-03-01', admissionEndDate: '2026-08-31', isCurrent: true, status: 'Active', scopeCampusId: 'all'},
  ];
  const bad = validateSessionInput(
    {name: 'Overlap', startDate: '2027-07-01', endDate: '2027-01-01', admissionStartDate: '2027-08-01', admissionEndDate: '2027-07-01', isCurrent: true, scopeCampusId: 'main', status: 'Active'},
    existing,
  );
  assert.ok(bad.endDate);
  assert.ok(bad.admissionEndDate);
  assert.ok(bad.isCurrent);
});

test('dependent filters narrow departments -> programs -> subjects accurately', () => {
  const depts = filterDepartmentsByCampus(baseCtx.departments, 'main');
  assert.equal(depts.length, 1);
  assert.equal(depts[0].code, 'CSE');

  const progs = filterProgramsByDepartment(baseCtx.programs, depts[0].id);
  assert.equal(progs.length, 1);

  const subs = filterSubjectsByProgramAndSemester(baseCtx.subjects, progs[0].id, 2);
  assert.equal(subs.length, 1);
  assert.equal(subs[0].code, 'CS-304');
});

test('generateSemestersForBatch creates non-duplicate semester sequence and duplicateSessionConfig shifts dates', () => {
  const batch: OrgBatch = {id: 'b1', name: 'CS-26', code: 'CS26', programId: 'prog-1', sessionId: 's1', startYear: 2026, endYear: 2028, status: 'Active'};
  const prog: OrgProgram = baseCtx.programs[0];
  const ses: OrgSession = {id: 's1', name: 'AY 2026-27', startDate: '2026-07-15', endDate: '2027-06-15', admissionStartDate: '2026-03-01', admissionEndDate: '2026-08-01', isCurrent: true, status: 'Active', scopeCampusId: 'all'};

  const generated = generateSemestersForBatch(batch, prog, ses, []);
  assert.equal(generated.length, 4);
  assert.equal(generated[0].status, 'Active');
  assert.equal(generated[1].status, 'Upcoming');

  const dup = duplicateSessionConfig(ses, 'AY 2027-28', 1);
  assert.equal(dup.startDate, '2027-07-15');
  assert.equal(dup.isCurrent, false);
  assert.equal(dup.status, 'Draft');
});

test('dependency checks block deletion when referenced by active students, faculty, leads, or transactions', () => {
  const campusDep = checkCampusDeleteDependencies(baseCtx.campuses[0], baseCtx);
  assert.equal(campusDep.allowed, false);
  assert.ok(campusDep.reasons.some((r) => r.includes('student')));
  assert.ok(campusDep.reasons.some((r) => r.includes('financial')));

  const deptDep = checkDepartmentDeleteDependencies(baseCtx.departments[0], baseCtx);
  assert.equal(deptDep.allowed, false);

  const sesDep = checkSessionDeleteDependencies(
    {id: 's1', name: 'AY 2026-27', startDate: '2026-07-01', endDate: '2027-06-30', admissionStartDate: '2026-03-01', admissionEndDate: '2026-08-01', isCurrent: true, status: 'Active', scopeCampusId: 'all'},
    baseCtx,
  );
  assert.equal(sesDep.allowed, false);
});
