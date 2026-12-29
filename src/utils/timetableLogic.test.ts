import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertPeriodToLegacySession,
  detectPeriodConflicts,
  getAvailableFacultyForSlot,
  getAvailableRoomsForSlot,
  timesOverlap,
} from './timetableLogic.ts';
import type {FacultyRecord} from '../data/phase1Data.ts';
import type {ManagedRoom, TimetableBreak, TimetablePeriod} from '../types/timetable.ts';

const breaks: TimetableBreak[] = [
  {id: 'br-tea', label: 'Tea Break', startTime: '11:00', endTime: '11:15', kind: 'tea'},
  {id: 'br-lunch', label: 'Lunch Break', startTime: '13:00', endTime: '14:00', kind: 'lunch'},
];

const rooms: ManagedRoom[] = [
  {
    id: 'r1',
    roomNumber: 'B-204',
    building: 'Block B',
    floor: '2nd',
    roomType: 'Lecture Hall',
    capacity: 60,
    facilities: ['Projector'],
    status: 'Available',
    campusId: 'main',
  },
  {
    id: 'r2',
    roomNumber: 'LAB-1',
    building: 'Tech Block',
    floor: '1st',
    roomType: 'Computer Lab',
    capacity: 30,
    facilities: ['PCs'],
    status: 'Maintenance',
    campusId: 'main',
  },
];

const faculty: FacultyRecord[] = [
  {
    id: 'f1',
    empId: 'E1',
    name: 'Dr. Kavita Rao',
    email: 'k@x.edu',
    phone: '9999999999',
    department: 'Computer Science',
    designation: 'Professor',
    campusId: 'main',
    weeklyHours: 2,
    maxHours: 2,
    subjects: ['CS-301'],
    status: 'Active',
    joinedDate: '2020-01-01',
  },
  {
    id: 'f2',
    empId: 'E2',
    name: 'Prof. On Leave',
    email: 'l@x.edu',
    phone: '8888888888',
    department: 'Computer Science',
    designation: 'Assistant Prof',
    campusId: 'main',
    weeklyHours: 0,
    maxHours: 16,
    subjects: [],
    status: 'On Leave',
    joinedDate: '2022-01-01',
  },
];

const basePeriod: TimetablePeriod = {
  id: 'tp-1',
  academicSession: '2026–27',
  campusId: 'main',
  department: 'Computer Science',
  program: 'B.Tech Computer Science',
  semester: 'Sem 5',
  section: 'A',
  subjectCode: 'CS-301',
  subjectTitle: 'Algorithms',
  facultyName: 'Dr. Kavita Rao',
  roomCode: 'B-204',
  day: 'Mon',
  startTime: '09:00',
  endTime: '10:00',
  sessionType: 'Lecture',
  effectiveDate: '2026-12-28',
  expectedStudents: 50,
  tone: 'blue',
};

test('timesOverlap checks half-open intervals accurately', () => {
  assert.equal(timesOverlap('09:00', '10:00', '10:00', '11:00'), false);
  assert.equal(timesOverlap('09:00', '10:30', '10:00', '11:00'), true);
});

test('detectPeriodConflicts blocks invalid time range and break overlaps', () => {
  const invalid = detectPeriodConflicts({
    candidate: {...basePeriod, id: undefined, startTime: '11:00', endTime: '10:00'},
    existingPeriods: [],
    breaks,
    rooms,
    faculty,
  });
  assert.equal(invalid.some((c) => c.code === 'INVALID_TIME'), true);

  const lunch = detectPeriodConflicts({
    candidate: {...basePeriod, id: undefined, startTime: '12:30', endTime: '13:30'},
    existingPeriods: [],
    breaks,
    rooms,
    faculty,
  });
  assert.equal(lunch.some((c) => c.code === 'BREAK_OVERLAP'), true);
});

test('detectPeriodConflicts catches faculty, room, section overlap, capacity, maintenance, unavailability, and workload', () => {
  const conflicts = detectPeriodConflicts({
    candidate: {
      ...basePeriod,
      id: undefined,
      startTime: '09:30',
      endTime: '10:30',
      expectedStudents: 80,
    },
    existingPeriods: [basePeriod],
    breaks,
    rooms,
    faculty,
  });
  const codes = new Set(conflicts.map((c) => c.code));
  assert.equal(codes.has('FACULTY_OVERLAP'), true);
  assert.equal(codes.has('ROOM_OVERLAP'), true);
  assert.equal(codes.has('SECTION_OVERLAP'), true);
  assert.equal(codes.has('ROOM_CAPACITY'), true);

  const maintAndLeave = detectPeriodConflicts({
    candidate: {
      ...basePeriod,
      id: undefined,
      day: 'Tue',
      roomCode: 'LAB-1',
      facultyName: 'Prof. On Leave',
    },
    existingPeriods: [],
    breaks,
    rooms,
    faculty,
  });
  const mCodes = new Set(maintAndLeave.map((c) => c.code));
  assert.equal(mCodes.has('ROOM_MAINTENANCE'), true);
  assert.equal(mCodes.has('FACULTY_UNAVAILABLE'), true);

  const workload = detectPeriodConflicts({
    candidate: {
      ...basePeriod,
      id: undefined,
      day: 'Wed',
      startTime: '14:00',
      endTime: '16:00',
    },
    existingPeriods: [basePeriod], // 1h + 2h = 3h > 2h maxHours
    breaks,
    rooms,
    faculty,
  });
  assert.equal(workload.some((c) => c.code === 'FACULTY_WORKLOAD'), true);
});

test('availability helpers filter out busy, on-leave, and maintenance resources', () => {
  const availFac = getAvailableFacultyForSlot('Mon', '09:00', '10:00', faculty, [basePeriod]);
  assert.equal(availFac.length, 0);

  const availRooms = getAvailableRoomsForSlot('Mon', '09:00', '10:00', rooms, [basePeriod]);
  assert.equal(availRooms.length, 0);

  const legacy = convertPeriodToLegacySession(basePeriod);
  assert.equal(legacy.startHour, 9);
  assert.equal(legacy.courseCode, 'CS-301');
});
