import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransitionStage,
  computeDashboardKpis,
  computeLostReasons,
  findDuplicateLeads,
  mergeDuplicateLeads,
  normalizePhone,
} from './admissionCrmLogic';
import type {AdmissionLead} from '../types/admissionCrm';

function makeLead(overrides: Partial<AdmissionLead>): AdmissionLead {
  return {
    id: 'l-1',
    fullName: 'Test Applicant',
    mobile: '+91 98450 11223',
    alternateMobile: '',
    email: 'test@example.com',
    dob: '2006-01-01',
    gender: 'Female',
    state: 'Karnataka',
    district: 'Bengaluru',
    city: 'Bengaluru',
    campusId: 'main',
    program: 'B.Tech Computer Science',
    previousQualification: 'Grade 12',
    percentage: 88,
    session: '2026–27',
    source: 'Website',
    counsellorId: 'cns-1',
    priority: 'Normal',
    stage: 'New Enquiry',
    nextFollowUpDate: '2026-12-20',
    notes: 'First note',
    communicationConsent: true,
    archived: false,
    createdAt: '2026-12-01',
    timeline: [],
    followUps: [{id: 'f1', date: '2026-12-20', time: '10:00', channel: 'Call', note: 'Call back', completed: false}],
    tasks: [],
    documents: [],
    ...overrides,
  };
}

test('normalizePhone and findDuplicateLeads detect matching normalized phone or email', () => {
  assert.equal(normalizePhone('+91 98450-11223'), '9845011223');
  const leads = [
    makeLead({id: 'a', mobile: '+91 98450 11223', email: 'a@example.com'}),
    makeLead({id: 'b', mobile: '9845011223', email: 'b@example.com'}),
    makeLead({id: 'c', mobile: '9999900000', email: 'A@EXAMPLE.COM'}),
  ];
  const groups = findDuplicateLeads(leads);
  assert.ok(groups.length >= 2);
});

test('canTransitionStage enforces approval gates and requires reason for Lost/Disqualified', () => {
  const skipConfirm = canTransitionStage('New Enquiry', 'Admission Confirmed');
  assert.equal(skipConfirm.allowed, false);
  assert.ok(skipConfirm.blockedReason);

  const skipVerify = canTransitionStage('Application Started', 'Documents Verified');
  assert.equal(skipVerify.allowed, false);

  const validVerify = canTransitionStage('Application Submitted', 'Documents Verified');
  assert.equal(validVerify.allowed, true);

  const validConfirm = canTransitionStage('Documents Verified', 'Admission Confirmed');
  assert.equal(validConfirm.allowed, true);

  const lostCheck = canTransitionStage('Interested', 'Lost');
  assert.equal(lostCheck.allowed, true);
  assert.equal(lostCheck.requiresReason, true);
});

test('computeDashboardKpis, mergeDuplicateLeads, and computeLostReasons calculate accurately', () => {
  const leads = [
    makeLead({id: '1', stage: 'New Enquiry'}),
    makeLead({id: '2', stage: 'Application Submitted'}),
    makeLead({id: '3', stage: 'Admission Confirmed', followUps: []}),
    makeLead({id: '4', stage: 'Lost', lostReason: 'Fee / affordability concern', followUps: []}),
  ];
  const kpis = computeDashboardKpis(leads, '2026-12-28');
  assert.equal(kpis.totalEnquiries, 4);
  assert.equal(kpis.newLeads, 1);
  assert.equal(kpis.applicationsSubmitted, 2);
  assert.equal(kpis.admissionsConfirmed, 1);
  assert.equal(kpis.conversionRate, 25);

  const merged = mergeDuplicateLeads(leads[0], makeLead({id: 'dup', notes: 'Second note'}), '2026-12-28');
  assert.ok(merged.notes.includes('First note'));
  assert.ok(merged.notes.includes('Second note'));

  const lostReasons = computeLostReasons(leads);
  assert.equal(lostReasons[0].reason, 'Fee / affordability concern');
  assert.equal(lostReasons[0].count, 1);
});
