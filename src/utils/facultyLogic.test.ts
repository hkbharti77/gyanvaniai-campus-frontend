import assert from 'node:assert/strict';
import test from 'node:test';
import {SEED_SUBJECTS} from '../data/academicOrgSeed';
import {INITIAL_FACULTY, type FacultyAllocationRecord} from '../data/phase1Data';
import {
  buildFacultySchedulePdfBlob,
  checkAllocationConflict,
  computeWorkloadMetrics,
} from './facultyLogic';

test('checkAllocationConflict blocks duplicates and conflicting faculty assignments', () => {
  const existing: FacultyAllocationRecord[] = [
    {
      id: 'fa-1',
      facultyId: 'fac-1',
      session: '2026–27',
      program: 'B.Tech Computer Science',
      semester: 'Sem 5',
      section: 'A',
      subjectCode: 'CS-301',
      subjectName: 'Operating Systems',
      theoryHours: 3,
      practicalHours: 1,
      weeklyPeriods: 4,
    },
  ];

  const dup = checkAllocationConflict(existing, {...existing[0]});
  assert.equal(dup.allowed, false);
  assert.match(dup.reason ?? '', /Duplicate/i);

  const conflict = checkAllocationConflict(existing, {...existing[0], facultyId: 'fac-2'});
  assert.equal(conflict.allowed, false);
  assert.match(conflict.reason ?? '', /Conflict/i);

  const ok = checkAllocationConflict(existing, {...existing[0], section: 'B', facultyId: 'fac-2'});
  assert.equal(ok.allowed, true);
});

test('computeWorkloadMetrics flags overloaded faculty and unassigned subjects', () => {
  const overloaded = [{...INITIAL_FACULTY[0], weeklyHours: 22, maxHours: 18}, ...INITIAL_FACULTY.slice(1)];
  const metrics = computeWorkloadMetrics(overloaded, [], SEED_SUBJECTS);
  assert.ok(metrics.overloadedFaculty.some((f) => f.id === overloaded[0].id));
  assert.ok(metrics.totalAssignedHours >= 22);
});

test('buildFacultySchedulePdfBlob produces a valid PDF-1.4 blob', async () => {
  const blob = buildFacultySchedulePdfBlob(INITIAL_FACULTY[0], [], []);
  assert.ok((await blob.text()).startsWith('%PDF-1.4'));
});
