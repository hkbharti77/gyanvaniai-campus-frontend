import test from 'node:test';
import assert from 'node:assert/strict';
import {SEED_ROLES} from '../data/rbacSeed';
import {
  createAuditEntry,
  formatDocumentSequence,
  formatSystemDate,
  hasModulePermission,
  sanitizeAuditValue,
} from './rbacLogic';

test('hasModulePermission evaluates role matrix accurately', () => {
  assert.equal(hasModulePermission(SEED_ROLES, 'Super Admin', 'admin', 'delete'), true);
  assert.equal(hasModulePermission(SEED_ROLES, 'Accountant', 'finance', 'create'), true);
  assert.equal(hasModulePermission(SEED_ROLES, 'Accountant', 'examinations', 'publish'), false);
  assert.equal(hasModulePermission(SEED_ROLES, 'Faculty', 'attendance', 'edit'), true);
  assert.equal(hasModulePermission(SEED_ROLES, 'Faculty', 'examinations', 'approve'), false);
  assert.equal(hasModulePermission(SEED_ROLES, 'Exam Controller', 'examinations', 'publish'), true);
});

test('sanitizeAuditValue redacts passwords, tokens, and secrets', () => {
  assert.equal(sanitizeAuditValue('password=secret123'), '[REDACTED]');
  assert.equal(sanitizeAuditValue('api_key: sk-demo'), '[REDACTED]');
  assert.equal(sanitizeAuditValue('Status: Draft → Published'), 'Status: Draft → Published');
  const entry = createAuditEntry({
    user: 'Admin',
    role: 'Super Admin',
    action: 'Demo Password Reset',
    module: 'Admin',
    record: 'usr-3',
    previousValue: 'old_password_hash',
    updatedValue: 'Reset link triggered',
  });
  assert.equal(entry.previousValue, '[REDACTED]');
  assert.equal(entry.updatedValue, 'Reset link triggered');
});

test('system formatters honor configured date and document numbering patterns', () => {
  assert.equal(formatSystemDate('2027-01-15', 'DD/MM/YYYY'), '15/01/2027');
  assert.equal(formatSystemDate('2027-01-15', 'MM/DD/YYYY'), '01/15/2027');
  assert.equal(formatSystemDate('2027-01-15', 'YYYY-MM-DD'), '2027-01-15');
  assert.equal(formatDocumentSequence('ADM-{YYYY}-{SEQ4}', 42, 2027), 'ADM-2027-0042');
  assert.equal(formatDocumentSequence('RCP-{YY}-{SEQ3}', 7, 2027), 'RCP-27-007');
});
