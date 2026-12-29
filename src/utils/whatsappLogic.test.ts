import test from 'node:test';
import assert from 'node:assert/strict';
import {SEED_WA_RULES, SEED_WA_TEMPLATES} from '../data/whatsappSeed';
import {
  evaluateAutomationRules,
  extractTemplateVariables,
  filterCampaignRecipients,
  resolveTemplateVariables,
} from './whatsappLogic';

test('extractTemplateVariables and resolveTemplateVariables substitute placeholders cleanly', () => {
  const vars = extractTemplateVariables('Hello {{name}}, amount {{amount}} for {{name}}.');
  assert.deepEqual(vars, ['name', 'amount']);
  const out = resolveTemplateVariables('Hello {{name}}, pay {{amount}}.', {name: 'Aarav', amount: '₹5,000'});
  assert.equal(out, 'Hello Aarav, pay ₹5,000.');
});

test('filterCampaignRecipients excludes recipients lacking opt-in consent', () => {
  const list = [
    {id: '1', name: 'A', phone: '1', campusId: 'main' as const, program: 'B.Tech CS', attendanceRate: 65, outstandingFee: 5000, consentOptIn: true, type: 'Student' as const},
    {id: '2', name: 'B', phone: '2', campusId: 'main' as const, program: 'B.Tech CS', attendanceRate: 62, outstandingFee: 5000, consentOptIn: false, type: 'Student' as const},
    {id: '3', name: 'C', phone: '3', campusId: 'main' as const, program: 'B.Tech CS', attendanceRate: 90, outstandingFee: 0, consentOptIn: true, type: 'Student' as const},
  ];
  const res = filterCampaignRecipients(list, {
    campusFilter: 'main',
    departmentFilter: 'All',
    programFilter: 'All',
    semesterFilter: 'All',
    sectionFilter: 'All',
    admissionStageFilter: 'All',
    onlyAttendanceShortage: true,
    onlyOutstandingFees: false,
    customRecipientIds: [],
    enforceConsent: true,
  });
  assert.equal(res.matched.length, 2);
  assert.equal(res.eligible.length, 1);
  assert.equal(res.excludedNoConsent.length, 1);
  assert.equal(res.excludedNoConsent[0].id, '2');
});

test('evaluateAutomationRules triggers matching rules and skips non-consenting recipients', () => {
  const okRun = evaluateAutomationRules(SEED_WA_RULES, SEED_WA_TEMPLATES, {
    trigger: 'Payment Received',
    recipientName: 'Aarav Kulkarni',
    phone: '+91 98201 44510',
    campusId: 'main',
    consentOptIn: true,
    amountNumber: 15000,
    variables: {name: 'Aarav Kulkarni', amount: '₹15,000', method: 'UPI', receipt_no: 'RCP-999', balance: '₹2,000'},
  });
  assert.equal(okRun.logs.length, 1);
  assert.equal(okRun.logs[0].status, 'Simulated Sent');
  assert.ok(okRun.logs[0].resolvedText.includes('RCP-999'));

  const blockedRun = evaluateAutomationRules(SEED_WA_RULES, SEED_WA_TEMPLATES, {
    trigger: 'Payment Received',
    recipientName: 'OptOut User',
    phone: '+91 90000 00000',
    campusId: 'main',
    consentOptIn: false,
    amountNumber: 15000,
    variables: {name: 'OptOut User', amount: '₹15,000'},
  });
  assert.equal(blockedRun.logs[0].status, 'Skipped (No Consent)');
  assert.equal(blockedRun.history[0].skippedNoConsent, 1);
});
