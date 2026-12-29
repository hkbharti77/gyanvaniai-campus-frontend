import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCorrectionToSessions,
  buildSessionKey,
  computeAdditionalConsecutiveClasses,
  computeClassAttendanceLiveCounts,
  computeStudentAttendanceMetrics,
  isFutureDate,
} from './attendanceLogic.ts';
import type {AttendancePolicy, AttendanceSessionRecord} from '../types/attendance.ts';

const basePolicy: AttendancePolicy = {
  thresholdPercent: 75,
  lateWeight: 0.5,
  excusedRule: 'present',
  allowFutureDemo: false,
};

function makeSession(overrides: Partial<AttendanceSessionRecord>): AttendanceSessionRecord {
  return {
    id: overrides.id ?? 's1',
    key: overrides.key ?? 'k1',
    campusId: 'main',
    department: 'Computer Science',
    program: 'B.Tech Computer Science',
    session: '2026–27',
    semester: 'Sem 5',
    section: 'A',
    subjectCode: 'CS-301',
    subjectTitle: 'Algorithms',
    facultyName: 'Dr. Kavita Rao',
    date: '2026-12-20',
    period: 'P1 (09:00)',
    status: 'Submitted',
    entries: {},
    updatedAt: '2026-12-20T09:30:00Z',
    ...overrides,
  };
}

test('buildSessionKey normalizes casing and prevents duplicate collisions', () => {
  const k1 = buildSessionKey({
    campusId: 'MAIN',
    department: 'Computer Science',
    program: 'B.Tech Computer Science',
    semester: 'Sem 5',
    section: 'A',
    subjectCode: 'CS-301',
    date: '2026-12-28',
    period: 'P1 (09:00)',
  });
  const k2 = buildSessionKey({
    campusId: 'main',
    department: 'computer science',
    program: 'b.tech computer science',
    semester: 'sem 5',
    section: 'a',
    subjectCode: 'cs-301',
    date: '2026-12-28',
    period: 'p1 (09:00)',
  });
  assert.equal(k1, k2);
});

test('isFutureDate accurately blocks future dates unless allowed', () => {
  assert.equal(isFutureDate('2026-12-29', '2026-12-28'), true);
  assert.equal(isFutureDate('2026-12-28', '2026-12-28'), false);
  assert.equal(isFutureDate('2026-12-27', '2026-12-28'), false);
});

test('computeStudentAttendanceMetrics handles zero conducted classes without NaN', () => {
  const metrics = computeStudentAttendanceMetrics('stu-none', [], basePolicy);
  assert.equal(metrics.conducted, 0);
  assert.equal(metrics.percentage, 0);
  assert.equal(Number.isNaN(metrics.percentage), false);
  assert.equal(metrics.isShort, false);
  assert.equal(metrics.additionalNeeded, 0);
});

test('computeAdditionalConsecutiveClasses calculates exact streak to reach 75%', () => {
  // 6 / 10 = 60%. Need x so (6 + x) / (10 + x) >= 0.75 -> 6 + x >= 7.5 + 0.75x -> 0.25x >= 1.5 -> x = 6
  assert.equal(computeAdditionalConsecutiveClasses(6, 10, 75), 6);
  // Already compliant: 8 / 10 = 80% >= 75%
  assert.equal(computeAdditionalConsecutiveClasses(8, 10, 75), 0);
  // Zero classes
  assert.equal(computeAdditionalConsecutiveClasses(0, 0, 75), 0);
});

test('late and excused policy rules dynamically alter attendance percentage', () => {
  const sessions = [
    makeSession({
      id: 's1',
      date: '2026-12-20',
      entries: {
        stu1: {studentId: 'stu1', status: 'P', remarks: ''},
      },
    }),
    makeSession({
      id: 's2',
      date: '2026-12-21',
      entries: {
        stu1: {studentId: 'stu1', status: 'L', remarks: 'Late 10m'},
      },
    }),
    makeSession({
      id: 's3',
      date: '2026-12-22',
      entries: {
        stu1: {studentId: 'stu1', status: 'E', remarks: 'Medical'},
      },
    }),
  ];

  // Default: Late=0.5, Excused=present -> (1 + 0.5 + 1) / 3 = 83.3%
  const def = computeStudentAttendanceMetrics('stu1', sessions, basePolicy);
  assert.equal(def.percentage, 83.3);

  // Excused excluded, Late=0 -> 1 / 2 = 50%
  const strict = computeStudentAttendanceMetrics('stu1', sessions, {
    thresholdPercent: 75,
    lateWeight: 0,
    excusedRule: 'exclude',
    allowFutureDemo: false,
  });
  assert.equal(strict.percentage, 50);
  assert.equal(strict.isShort, true);
  assert.equal(strict.additionalNeeded, 2);
});

test('applyCorrectionToSessions updates the targeted cell and keeps others intact', () => {
  const sessions = [
    makeSession({
      id: 's1',
      entries: {
        stu1: {studentId: 'stu1', status: 'A', remarks: 'Unwell'},
        stu2: {studentId: 'stu2', status: 'P', remarks: ''},
      },
    }),
  ];
  const updated = applyCorrectionToSessions(
    sessions,
    {
      id: 'cor-1',
      sessionId: 's1',
      studentId: 'stu1',
      studentName: 'Aarav',
      rollNo: 'CS-1',
      subjectCode: 'CS-301',
      subjectTitle: 'Algorithms',
      date: '2026-12-20',
      period: 'P1 (09:00)',
      fromCode: 'A',
      toCode: 'E',
      reason: 'Medical note verified',
      requestedBy: 'Faculty',
      requestedAt: '2026-12-21',
      status: 'Approved',
      auditTrail: [],
    },
    'Campus Admin',
  );
  assert.equal(updated[0].entries.stu1.status, 'E');
  assert.equal(updated[0].entries.stu2.status, 'P');
  assert.equal(updated[0].editedBy, 'Campus Admin');
});

test('computeClassAttendanceLiveCounts tracks unmarked and live rate cleanly', () => {
  const counts = computeClassAttendanceLiveCounts(
    {
      a: {studentId: 'a', status: 'P', remarks: ''},
      b: {studentId: 'b', status: 'A', remarks: ''},
      c: {studentId: 'c', status: 'L', remarks: ''},
    },
    ['a', 'b', 'c', 'd'],
    basePolicy,
  );
  assert.equal(counts.total, 4);
  assert.equal(counts.present, 1);
  assert.equal(counts.absent, 1);
  assert.equal(counts.late, 1);
  assert.equal(counts.unmarked, 1);
  assert.equal(counts.liveRate, 50); // (1 + 0 + 0.5) / 3
});
