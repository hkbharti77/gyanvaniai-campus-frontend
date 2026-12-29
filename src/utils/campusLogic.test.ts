import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  computeAttendanceSummary,
  computeFeeStatus,
  cycleAttendanceCode,
  detectTimetableConflict,
  escapeCsvCell,
  getDependentPrograms,
  paginateRecords,
  sortRecords,
  validateAdmissionStep,
} from './campusLogic';
import type {AdmissionDraft, TimetableSession} from '../types';

test('computeFeeStatus transitions correctly', () => {
  assert.equal(computeFeeStatus(5000, 5000), 'Paid');
  assert.equal(computeFeeStatus(5000, 2500), 'Partial');
  assert.equal(computeFeeStatus(5000, 2500, true), 'Overdue');
  assert.equal(computeFeeStatus(5000, 0), 'Pending');
  assert.equal(computeFeeStatus(5000, 0, true), 'Overdue');
});

test('sortRecords handles numbers and strings in asc/desc', () => {
  const rows = [
    {name: 'Zara', gpa: 3.4},
    {name: 'Aarav', gpa: 3.9},
    {name: 'Meera', gpa: 3.6},
  ];
  assert.deepEqual(
    sortRecords(rows, (r) => r.name, 'asc').map((r) => r.name),
    ['Aarav', 'Meera', 'Zara'],
  );
  assert.deepEqual(
    sortRecords(rows, (r) => r.gpa, 'desc').map((r) => r.gpa),
    [3.9, 3.6, 3.4],
  );
});

test('paginateRecords clamps page bounds cleanly', () => {
  const items = [1, 2, 3, 4, 5];
  const res = paginateRecords(items, 99, 2);
  assert.equal(res.currentPage, 3);
  assert.equal(res.totalPages, 3);
  assert.deepEqual(res.items, [5]);
  assert.equal(res.startIndex, 4);
  assert.equal(res.endIndex, 5);
});

test('escapeCsvCell and buildCsvContent quote special characters', () => {
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  const csv = buildCsvContent(['Name', 'Note'], [['Aarav', 'Top, honors']]);
  assert.equal(csv, 'Name,Note\nAarav,"Top, honors"');
});

test('cycleAttendanceCode and computeAttendanceSummary', () => {
  assert.equal(cycleAttendanceCode('P'), 'A');
  assert.equal(cycleAttendanceCode('A'), 'L');
  assert.equal(cycleAttendanceCode('L'), 'E');
  assert.equal(cycleAttendanceCode('E'), 'P');

  const summary = computeAttendanceSummary(
    ['s1', 's2'],
    ['2026-12-01', '2026-12-02'],
    {
      '2026-12-01::s1': 'P',
      '2026-12-01::s2': 'A',
      '2026-12-02::s1': 'L',
      '2026-12-02::s2': 'E',
    },
  );
  assert.equal(summary.present, 1);
  assert.equal(summary.absent, 1);
  assert.equal(summary.late, 1);
  assert.equal(summary.excused, 1);
  assert.equal(summary.totalCells, 4);
  assert.equal(summary.attendanceRate, 62.5);
});

test('detectTimetableConflict flags room and instructor overlaps', () => {
  const existing: TimetableSession[] = [
    {
      id: 't1',
      day: 'Mon',
      startHour: 9,
      durationHours: 2,
      courseCode: 'CS-201',
      courseTitle: 'Data Structures',
      instructor: 'Dr. Kavita Rao',
      room: 'B-204',
      campusId: 'main',
      department: 'Computer Science',
      section: 'A',
      tone: 'blue',
    },
  ];

  const roomConflict = detectTimetableConflict(
    {
      day: 'Mon',
      startHour: 10,
      durationHours: 1,
      courseCode: 'CS-305',
      courseTitle: 'Operating Systems',
      instructor: 'Prof. Arjun Mehta',
      room: 'b-204',
      campusId: 'main',
      department: 'Computer Science',
      section: 'B',
      tone: 'indigo',
    },
    existing,
  );
  assert.equal(roomConflict?.type, 'room');

  const instructorConflict = detectTimetableConflict(
    {
      day: 'Mon',
      startHour: 10,
      durationHours: 1,
      courseCode: 'CS-305',
      courseTitle: 'Operating Systems',
      instructor: 'Dr. Kavita Rao',
      room: 'C-101',
      campusId: 'main',
      department: 'Computer Science',
      section: 'B',
      tone: 'indigo',
    },
    existing,
  );
  assert.equal(instructorConflict?.type, 'instructor');

  const noConflict = detectTimetableConflict(
    {
      day: 'Mon',
      startHour: 11,
      durationHours: 1,
      courseCode: 'CS-305',
      courseTitle: 'Operating Systems',
      instructor: 'Dr. Kavita Rao',
      room: 'B-204',
      campusId: 'main',
      department: 'Computer Science',
      section: 'B',
      tone: 'indigo',
    },
    existing,
  );
  assert.equal(noConflict, null);
});

test('validateAdmissionStep catches missing required fields and invalid email', () => {
  const emptyDraft: AdmissionDraft = {
    step: 0,
    updatedAt: '',
    firstName: '',
    lastName: '',
    email: 'not-an-email',
    phone: '12',
    dob: '',
    gender: '',
    address: '',
    campusId: 'main',
    department: '',
    program: '',
    section: '',
    previousSchool: '',
    priorScore: '',
    activities: [],
    guardianName: '',
    guardianRelation: '',
    guardianPhone: '',
    guardianEmail: 'bad-mail',
    documents: [],
  };

  const s0 = validateAdmissionStep(0, emptyDraft);
  assert.ok(s0.firstName);
  assert.ok(s0.email);
  assert.ok(s0.phone);
  assert.ok(s0.dob);

  const s1 = validateAdmissionStep(1, emptyDraft);
  assert.ok(s1.department);
  assert.ok(s1.program);
  assert.ok(s1.previousSchool);

  const s2 = validateAdmissionStep(2, emptyDraft);
  assert.ok(s2.guardianName);
  assert.ok(s2.guardianEmail);

  assert.ok(getDependentPrograms('Computer Science').includes('B.Tech Computer Science'));
});
