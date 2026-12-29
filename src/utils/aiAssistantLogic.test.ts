import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_AI_CONFIG, SEED_AI_SOURCES} from '../data/aiAssistantSeed';
import {SEED_EXAM_SCHEDULES, SEED_GRADING_CONFIG, SEED_MARK_ENTRIES} from '../data/examsSeed';
import {INITIAL_STUDENTS, INITIAL_TIMETABLE} from '../data/seedData';
import {processStudentSemesterResult} from './examsLogic';
import {answerLocalCampusQuestion, retrieveKnowledgeSources} from './aiAssistantLogic';

test('retrieveKnowledgeSources finds relevant admission FAQ', () => {
  const refs = retrieveKnowledgeSources('What is the B.Tech admission process?', SEED_AI_SOURCES);
  assert.ok(refs.length > 0);
  assert.equal(refs[0].sourceId, 'kb-1');
});

test('answerLocalCampusQuestion calculates personalized answers and blocks cross-student privacy leaks', () => {
  const aarav = INITIAL_STUDENTS[0];
  const pubRes = processStudentSemesterResult({
    studentId: aarav.id,
    rollNo: aarav.rollNo,
    admissionNo: 'ADM-2026-0104',
    studentName: aarav.name,
    program: aarav.program,
    campusId: aarav.campusId,
    semester: 'Sem 5',
    section: aarav.section,
    academicSession: '2026–27',
    examName: 'End Semester · Dec 2026',
    schedules: SEED_EXAM_SCHEDULES,
    entries: SEED_MARK_ENTRIES,
    config: SEED_GRADING_CONFIG,
  });
  pubRes.workflowStage = 'Published';

  const ctx = {
    activeRole: 'Student' as const,
    scopedStudent: aarav,
    sources: SEED_AI_SOURCES,
    timetable: INITIAL_TIMETABLE,
    examSchedules: SEED_EXAM_SCHEDULES,
    publishedResults: [pubRes],
    config: DEFAULT_AI_CONFIG,
  };
  const names = INITIAL_STUDENTS.map((s) => s.name);

  const att = answerLocalCampusQuestion('What is my attendance?', ctx, names);
  assert.equal(att.usedLiveRecord, true);
  assert.ok(att.answer.includes(aarav.attendanceRate.toFixed(1)));

  const fee = answerLocalCampusQuestion('How much fee is pending?', ctx, names);
  assert.equal(fee.usedLiveRecord, true);
  assert.ok(fee.answer.includes('₹'));

  const res = answerLocalCampusQuestion('Show my published results.', ctx, names);
  assert.equal(res.usedLiveRecord, true);
  assert.ok(res.answer.includes('SGPA'));

  const leakAttempt = answerLocalCampusQuestion('What is Rohan Malhotra attendance?', ctx, names);
  assert.equal(leakAttempt.privacyBlocked, true);
  assert.ok(leakAttempt.answer.toLowerCase().includes('privacy'));

  const unknown = answerLocalCampusQuestion('What is the quantum cafeteria price on Mars?', ctx, names);
  assert.equal(unknown.unavailable, true);
});
