import test from 'node:test';
import assert from 'node:assert/strict';
import {SEED_EXAM_SCHEDULES, SEED_GRADING_CONFIG, SEED_MARK_ENTRIES} from '../data/examsSeed';
import {
  buildA4MarksheetPdfBlob,
  canTransitionResultStage,
  computeExamReports,
  detectExamScheduleOverlap,
  evaluateSubjectMark,
  lookupGradeBand,
  processStudentSemesterResult,
  validateMarkComponent,
} from './examsLogic';
import type {ExamScheduleItem, StudentMarkEntry} from '../types/exams';

test('detectExamScheduleOverlap blocks room, invigilator, section, invalid time, and passing > max', () => {
  const base = SEED_EXAM_SCHEDULES[0];
  const overlappingRoom: ExamScheduleItem = {
    ...base,
    id: 'esch-new-room',
    subjectCode: 'CS-999',
    invigilator: 'Prof. Unrelated',
    section: 'Z',
  };
  const roomConflicts = detectExamScheduleOverlap(overlappingRoom, SEED_EXAM_SCHEDULES);
  assert.ok(roomConflicts.some((c) => c.kind === 'room'));

  const overlappingInv: ExamScheduleItem = {
    ...base,
    id: 'esch-new-inv',
    subjectCode: 'CS-998',
    room: 'Z-999',
    section: 'Z',
  };
  assert.ok(detectExamScheduleOverlap(overlappingInv, SEED_EXAM_SCHEDULES).some((c) => c.kind === 'invigilator'));

  const overlappingSec: ExamScheduleItem = {
    ...base,
    id: 'esch-new-sec',
    subjectCode: 'CS-997',
    room: 'Z-999',
    invigilator: 'Prof. Unrelated',
  };
  assert.ok(detectExamScheduleOverlap(overlappingSec, SEED_EXAM_SCHEDULES).some((c) => c.kind === 'section'));

  const badTime: ExamScheduleItem = {...overlappingSec, room: 'Z-999', startTime: '14:00', endTime: '13:00', passingMarks: 120};
  const badConflicts = detectExamScheduleOverlap(badTime, SEED_EXAM_SCHEDULES);
  assert.ok(badConflicts.some((c) => c.kind === 'time'));
  assert.ok(badConflicts.some((c) => c.kind === 'marks'));
});

test('validateMarkComponent allows null (missing) and blocks negative/overflow', () => {
  assert.equal(validateMarkComponent(null, 50).ok, true);
  assert.equal(validateMarkComponent(45, 50).ok, true);
  assert.equal(validateMarkComponent(-1, 50).ok, false);
  assert.equal(validateMarkComponent(51, 50).ok, false);
});

test('evaluateSubjectMark preserves missing marks as Missing (never 0) and enforces component rules', () => {
  const cs312 = SEED_EXAM_SCHEDULES[2];
  const rohanMissing = SEED_MARK_ENTRIES.find((e) => e.id === 'me-9')!;
  const resMissing = evaluateSubjectMark(rohanMissing, cs312, SEED_GRADING_CONFIG);
  assert.equal(resMissing.status, 'Missing');
  assert.equal(resMissing.totalObtained, null);
  assert.equal(resMissing.grade, '—');

  const cs301 = SEED_EXAM_SCHEDULES[0];
  const rohanCompFail = SEED_MARK_ENTRIES.find((e) => e.id === 'me-3')!;
  const resFail = evaluateSubjectMark(rohanCompFail, cs301, SEED_GRADING_CONFIG);
  assert.equal(resFail.status, 'Fail');
  assert.equal(resFail.passed, false);
  assert.match(resFail.reason ?? '', /External below/);

  const absentEntry: StudentMarkEntry = {...rohanCompFail, flag: 'Absent'};
  assert.equal(evaluateSubjectMark(absentEntry, cs301, SEED_GRADING_CONFIG).status, 'Absent');

  const withheldEntry: StudentMarkEntry = {...rohanCompFail, flag: 'Withheld'};
  assert.equal(evaluateSubjectMark(withheldEntry, cs301, SEED_GRADING_CONFIG).status, 'Withheld');
});

test('lookupGradeBand and processStudentSemesterResult compute credit-weighted SGPA/CGPA accurately', () => {
  assert.equal(lookupGradeBand(94, SEED_GRADING_CONFIG).grade, 'O');
  assert.equal(lookupGradeBand(85, SEED_GRADING_CONFIG).grade, 'A+');
  assert.equal(lookupGradeBand(35, SEED_GRADING_CONFIG).passing, false);

  const aarav = processStudentSemesterResult({
    studentId: 'stu-1001',
    rollNo: 'GV-26-0104',
    admissionNo: 'ADM-2026-0104',
    studentName: 'Aarav Kulkarni',
    program: 'B.Tech Computer Science',
    campusId: 'main',
    semester: 'Sem 5',
    section: 'A',
    academicSession: '2026–27',
    examName: 'End Semester · Dec 2026',
    schedules: SEED_EXAM_SCHEDULES,
    entries: SEED_MARK_ENTRIES,
    config: SEED_GRADING_CONFIG,
    priorCgpa: 8.6,
    priorCredits: 80,
  });

  // CS-301: 89% (4cr * 9 = 36), CS-304: 85% (4cr * 9 = 36), CS-312: 88% (3cr * 9 = 27) => 99/11 = 9.00
  assert.equal(aarav.sgpa, 9);
  assert.equal(aarav.earnedCredits, 11);
  assert.equal(aarav.totalCredits, 11);
  assert.equal(aarav.overallStatus, 'Pass');
  assert.equal(aarav.backlogs.length, 0);
  // CGPA = (8.6*80 + 9*11)/91 = 787/91 = 8.65
  assert.equal(aarav.cgpa, 8.65);

  const rohan = processStudentSemesterResult({
    studentId: 'stu-1003',
    rollNo: 'GV-26-0142',
    admissionNo: 'ADM-2026-0142',
    studentName: 'Rohan Malhotra',
    program: 'B.Tech Computer Science',
    campusId: 'main',
    semester: 'Sem 5',
    section: 'A',
    academicSession: '2026–27',
    examName: 'End Semester · Dec 2026',
    schedules: SEED_EXAM_SCHEDULES,
    entries: SEED_MARK_ENTRIES,
    config: SEED_GRADING_CONFIG,
  });
  assert.equal(rohan.overallStatus, 'Incomplete');
  assert.ok(rohan.backlogs.includes('CS-301'));

  const reports = computeExamReports([aarav, rohan]);
  assert.equal(reports.passPercent, 50);
  assert.equal(reports.topPerformers[0].studentId, 'stu-1001');
});

test('canTransitionResultStage enforces sequential order and admin-only approve/publish', () => {
  assert.equal(canTransitionResultStage('Draft', 'Submitted', 'Faculty').ok, true);
  assert.equal(canTransitionResultStage('Draft', 'Approved', 'Super Admin').ok, false);
  assert.equal(canTransitionResultStage('Verified', 'Approved', 'Faculty').ok, false);
  assert.equal(canTransitionResultStage('Verified', 'Approved', 'Campus Admin').ok, true);
  assert.equal(canTransitionResultStage('Approved', 'Published', 'Faculty').ok, false);
  assert.equal(canTransitionResultStage('Approved', 'Published', 'Super Admin').ok, true);
});

test('buildA4MarksheetPdfBlob emits valid A4 PDF containing DEMO MARKSHEET watermark', async () => {
  const aarav = processStudentSemesterResult({
    studentId: 'stu-1001',
    rollNo: 'GV-26-0104',
    admissionNo: 'ADM-2026-0104',
    studentName: 'Aarav Kulkarni',
    program: 'B.Tech Computer Science',
    campusId: 'main',
    semester: 'Sem 5',
    section: 'A',
    academicSession: '2026–27',
    examName: 'End Semester · Dec 2026',
    schedules: SEED_EXAM_SCHEDULES,
    entries: SEED_MARK_ENTRIES,
    config: SEED_GRADING_CONFIG,
  });
  const blob = buildA4MarksheetPdfBlob({
    institutionName: 'GyanVaniAI Campus',
    campusName: 'Main Campus',
    result: aarav,
  });
  assert.equal(blob.type, 'application/pdf');
  const text = await blob.text();
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('/MediaBox [0 0 595 842]'));
  assert.ok(text.includes('DEMO MARKSHEET'));
  assert.ok(text.includes('Aarav Kulkarni'));
});
