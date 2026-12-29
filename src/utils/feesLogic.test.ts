import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SEED_CONCESSIONS,
  SEED_FEE_ASSIGNMENTS,
  SEED_FEE_STRUCTURES,
  SEED_LEDGER_TRANSACTIONS,
  SEED_REFUNDS,
} from '../data/feesSeed';
import type {LedgerTransaction} from '../types/fees';
import {
  amountInWordsINR,
  buildFeeReceiptPdfBlob,
  buildInstallments,
  computeFinancialDashboardKpis,
  computeLateFeePaise,
  computePercentPaise,
  computeStudentLedgerSummary,
  createAssignmentSnapshotFromStructure,
  formatINR,
  rupeesToPaise,
  sumPaise,
  validatePaymentInput,
} from './feesLogic';

test('rupeesToPaise and sumPaise avoid floating-point drift (0.1 + 0.2)', () => {
  assert.equal(rupeesToPaise('0.1'), 10);
  assert.equal(rupeesToPaise('0.2'), 20);
  assert.equal(sumPaise([rupeesToPaise('0.1'), rupeesToPaise('0.2')]), 30);
  assert.equal(rupeesToPaise('1,23,456.78'), 12345678);
  assert.equal(rupeesToPaise('₹99.995'), 10000);
  assert.equal(computePercentPaise(1000000, 12.5), 125000);
});

test('formatINR and amountInWordsINR use Indian numbering system', () => {
  assert.equal(formatINR(12345600), '₹1,23,456');
  assert.equal(formatINR(12345650), '₹1,23,456.50');
  assert.equal(
    amountInWordsINR(12500000),
    'One Lakh Twenty Five Thousand Rupees Only',
  );
  assert.equal(
    amountInWordsINR(10050),
    'One Hundred Rupees and Fifty Paise Only',
  );
});

test('buildInstallments preserves exact integer paise total with remainder on last slot', () => {
  const inst = buildInstallments(10000, 3, '2026-12-01', 3500, '2026-12-10');
  assert.equal(inst.length, 3);
  assert.equal(sumPaise(inst.map((i) => i.amountPaise)), 10000);
  assert.equal(inst[2].amountPaise, 3334);
  assert.equal(inst[0].status, 'Paid');
  assert.equal(inst[1].status, 'Partial');
});

test('pending and failed payments never reduce student balance; reversal restores balance', () => {
  const rohanAssign = SEED_FEE_ASSIGNMENTS.find((a) => a.id === 'fa-1003')!;
  const before = computeStudentLedgerSummary(rohanAssign, SEED_LEDGER_TRANSACTIONS, '2026-12-28');
  assert.equal(before.effectivePaidPaise, 0);
  assert.equal(before.pendingPaise, 4500000);
  assert.equal(before.failedPaise, 2500000);
  assert.ok(before.outstandingPaise >= before.grossPaise);

  const aaravAssign = SEED_FEE_ASSIGNMENTS.find((a) => a.id === 'fa-1001')!;
  const paidSummary = computeStudentLedgerSummary(aaravAssign, SEED_LEDGER_TRANSACTIONS, '2026-12-28');
  assert.equal(paidSummary.outstandingPaise, 0);

  const reversalTx: LedgerTransaction = {
    ...SEED_LEDGER_TRANSACTIONS[0],
    id: 'ltx-rev-1',
    receiptNo: 'REV-2026-0001',
    kind: 'Reversal',
    status: 'Successful',
    parentTransactionId: 'ltx-1041',
    idempotencyKey: 'rev-1',
  };
  const afterRev = computeStudentLedgerSummary(
    aaravAssign,
    [...SEED_LEDGER_TRANSACTIONS, reversalTx],
    '2026-12-28',
  );
  assert.equal(afterRev.effectivePaidPaise, 0);
  assert.equal(afterRev.outstandingPaise, afterRev.netPayablePaise);
});

test('validatePaymentInput blocks negative, zero, overpayment, missing ref, and duplicates', () => {
  assert.equal(
    validatePaymentInput({
      amountPaise: -100,
      outstandingPaise: 50000,
      method: 'Cash',
      transactionRef: '',
      idempotencyKey: 'k1',
      existingTransactions: [],
    }).ok,
    false,
  );
  assert.equal(
    validatePaymentInput({
      amountPaise: 60000,
      outstandingPaise: 50000,
      method: 'Cash',
      transactionRef: '',
      idempotencyKey: 'k2',
      existingTransactions: [],
    }).ok,
    false,
  );
  assert.equal(
    validatePaymentInput({
      amountPaise: 5000,
      outstandingPaise: 50000,
      method: 'UPI',
      transactionRef: '',
      idempotencyKey: 'k3',
      existingTransactions: [],
    }).ok,
    false,
  );
  assert.equal(
    validatePaymentInput({
      amountPaise: 5000,
      outstandingPaise: 50000,
      method: 'UPI',
      transactionRef: 'UPI/6349821104/OKHDFC',
      idempotencyKey: 'k4',
      existingTransactions: SEED_LEDGER_TRANSACTIONS,
    }).ok,
    false,
  );
});

test('editing a FeeStructure never mutates previously created assignment snapshots', () => {
  const structure = structuredClone(SEED_FEE_STRUCTURES[0]);
  const snapshot = createAssignmentSnapshotFromStructure(
    structure,
    {id: 'stu-test', name: 'Test Student', rollNo: 'T-01', phone: '9999999999', campusId: 'main', semester: 'Sem 5'},
    '2026-12-01',
  );
  const originalGross = snapshot.grossAmountPaise;
  structure.components[0].amountPaise = 99999999;
  assert.equal(snapshot.grossAmountPaise, originalGross);
  assert.notEqual(snapshot.components[0].amountPaise, 99999999);
});

test('computeLateFeePaise, dashboard KPIs, and watermarked receipt PDF work cleanly', async () => {
  assert.equal(
    computeLateFeePaise(100000, '2026-12-01', '2026-12-15', {
      enabled: true,
      graceDays: 5,
      mode: 'per_day',
      value: 10000,
      capPaise: 50000,
    }),
    50000, // capped
  );
  const kpis = computeFinancialDashboardKpis(
    SEED_FEE_ASSIGNMENTS,
    SEED_LEDGER_TRANSACTIONS,
    SEED_CONCESSIONS,
    SEED_REFUNDS,
    '2026-12-28',
  );
  assert.ok(kpis.totalCollectedPaise === 13300000);
  assert.ok(kpis.collectionPercent > 0 && kpis.collectionPercent <= 100);

  const blob = buildFeeReceiptPdfBlob({
    institutionName: 'GyanVaniAI Campus',
    campusName: 'Main Campus',
    campusAddress: 'Bengaluru',
    tx: SEED_LEDGER_TRANSACTIONS[0],
    remainingBalancePaise: 0,
  });
  const text = await blob.text();
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('DEMO RECEIPT'));
  assert.ok(text.includes('Authorized Signatory'));
});
