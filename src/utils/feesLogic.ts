import * as XLSX from 'xlsx';
import type {CampusId} from '../types';
import type {
  ConcessionScholarshipItem,
  FeeAssignmentSnapshot,
  FeeStructureItem,
  InstallmentItem,
  LateFeeRule,
  LedgerTransaction,
  PaymentMethodType,
  RefundWorkflowItem,
  StudentLedgerSummary,
} from '../types/fees';

/**
 * Converts a rupee string/number into exact integer paise WITHOUT floating-point drift.
 * Example: "1234.56" -> 123456, "19.99" -> 1999, "100" -> 10000
 */
export function rupeesToPaise(input: string | number): number {
  const raw = String(input ?? '').replace(/[₹,\s]/g, '').trim();
  if (!raw) return 0;
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) return NaN;
  const [wholeStr, fracStr = ''] = unsigned.split('.');
  const paddedFrac = (fracStr + '00').slice(0, 2);
  const thirdDigit = fracStr.length > 2 ? Number(fracStr[2]) : 0;
  let total = Number(wholeStr) * 100 + Number(paddedFrac);
  if (thirdDigit >= 5) total += 1;
  return negative ? -total : total;
}

/**
 * Safe integer sum of paise values.
 */
export function sumPaise(values: number[]): number {
  let total = 0;
  for (const v of values) {
    total += Math.trunc(v || 0);
  }
  return total;
}

/**
 * Integer-safe percentage calculation: pct is e.g. 10 for 10%, 12.5 for 12.5%.
 */
export function computePercentPaise(basePaise: number, pct: number): number {
  const bps = Math.round(pct * 100); // 10% -> 1000 bps
  return Math.round((Math.trunc(basePaise) * bps) / 10000);
}

/**
 * Indian numbering format (lakhs/crores), e.g., ₹1,23,456 or ₹1,23,456.50.
 */
export function formatINR(paise: number, opts?: {showPaise?: boolean}): string {
  const safe = Math.trunc(Number.isFinite(paise) ? paise : 0);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const formattedWhole = rupees.toLocaleString('en-IN');
  const showDecimals = opts?.showPaise || rem !== 0;
  const out = showDecimals
    ? `₹${formattedWhole}.${String(rem).padStart(2, '0')}`
    : `₹${formattedWhole}`;
  return neg ? `-${out}` : out;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function threeDigitWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h && rem) return `${ONES[h]} Hundred ${twoDigitWords(rem)}`;
  if (h) return `${ONES[h]} Hundred`;
  return twoDigitWords(rem);
}

function intToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const rest = num % 1000;
  const parts: string[] = [];
  if (crore) parts.push(`${intToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (rest) parts.push(threeDigitWords(rest));
  return parts.join(' ').trim();
}

export function amountInWordsINR(paise: number): string {
  const abs = Math.abs(Math.trunc(paise || 0));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const rupeeWords = `${intToIndianWords(rupees)} ${rupees === 1 ? 'Rupee' : 'Rupees'}`;
  if (rem === 0) return `${rupeeWords} Only`;
  return `${rupeeWords} and ${twoDigitWords(rem)} Paise Only`;
}

function diffDaysISO(laterISO: string, earlierISO: string): number {
  const a = Date.parse(laterISO.slice(0, 10) + 'T00:00:00Z');
  const b = Date.parse(earlierISO.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.floor((a - b) / 86400000);
}

function addMonthsISO(baseISO: string, monthsToAdd: number): string {
  const [y, m, d] = baseISO.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(y || 2026, (m || 1) - 1 + monthsToAdd, d || 1));
  return date.toISOString().slice(0, 10);
}

/**
 * Computes late fee in integer paise after graceDays have elapsed.
 */
export function computeLateFeePaise(
  overdueBasePaise: number,
  earliestDueDate: string,
  todayISO: string,
  rule: LateFeeRule,
): number {
  if (!rule.enabled || overdueBasePaise <= 0) return 0;
  const daysPast = diffDaysISO(todayISO, earliestDueDate);
  if (daysPast <= rule.graceDays) return 0;
  const chargeableDays = daysPast - rule.graceDays;
  let computed = 0;
  if (rule.mode === 'fixed') {
    computed = Math.trunc(rule.value);
  } else if (rule.mode === 'per_day') {
    computed = chargeableDays * Math.trunc(rule.value);
  } else {
    // rule.value is basis points (e.g., 200 = 2%)
    computed = Math.round((Math.trunc(overdueBasePaise) * Math.trunc(rule.value)) / 10000);
  }
  if (rule.capPaise > 0) {
    computed = Math.min(computed, Math.trunc(rule.capPaise));
  }
  return Math.max(0, computed);
}

/**
 * Splits netPayablePaise into `count` exact integer-paise installments.
 * Any remainder paise go cleanly into the final installment so the sum ALWAYS matches netPayablePaise.
 */
export function buildInstallments(
  netPayablePaise: number,
  count: number,
  firstDueDate: string,
  effectivePaidPaise: number,
  todayISO: string,
): InstallmentItem[] {
  const n = Math.max(1, Math.min(12, Math.trunc(count)));
  const total = Math.max(0, Math.trunc(netPayablePaise));
  const base = Math.floor(total / n);
  const remainder = total - base * n;
  let remainingPaid = Math.max(0, Math.trunc(effectivePaidPaise));
  const spacingMonths = n === 1 ? 0 : Math.max(1, Math.floor(6 / n));
  const out: InstallmentItem[] = [];

  for (let i = 0; i < n; i += 1) {
    const amt = i === n - 1 ? base + remainder : base;
    const paidHere = Math.min(amt, remainingPaid);
    remainingPaid -= paidHere;
    const dueDate = addMonthsISO(firstDueDate, i * spacingMonths);
    let status: InstallmentItem['status'] = 'Due';
    if (paidHere >= amt && amt > 0) status = 'Paid';
    else if (paidHere > 0) status = 'Partial';
    else if (diffDaysISO(todayISO, dueDate) > 0) status = 'Overdue';
    out.push({
      number: i + 1,
      label: n === 1 ? 'Full Payment' : `Installment ${i + 1}`,
      dueDate,
      amountPaise: amt,
      paidPaise: paidHere,
      status,
    });
  }
  return out;
}

/**
 * Core single-source-of-truth balance calculation in integer paise.
 * Rules enforced:
 * - Only Successful payments reduce balance.
 * - Pending and Failed transactions NEVER reduce balance.
 * - Reversals and Refunds cleanly restore balance.
 */
export function computeStudentLedgerSummary(
  assignment: FeeAssignmentSnapshot,
  transactions: LedgerTransaction[],
  todayISO: string,
): StudentLedgerSummary {
  const related = transactions.filter((t) => t.assignmentId === assignment.id);
  const grossPaise = sumPaise(assignment.components.map((c) => c.amountPaise));
  const concessionPaise = Math.max(0, Math.trunc(assignment.concessionPaise));
  const scholarshipPaise = Math.max(0, Math.trunc(assignment.scholarshipPaise));

  let paidPaise = 0;
  let refundedPaise = 0;
  let reversedPaise = 0;
  let pendingPaise = 0;
  let failedPaise = 0;

  for (const tx of related) {
    if (tx.kind === 'Payment') {
      if (tx.status === 'Successful' || tx.status === 'Refunded') paidPaise += tx.amountPaise;
      else if (tx.status === 'Pending') pendingPaise += tx.amountPaise;
      else if (tx.status === 'Failed') failedPaise += tx.amountPaise;
      else if (tx.status === 'Reversed') {
        paidPaise += tx.amountPaise;
        reversedPaise += tx.amountPaise;
      }
    } else if (tx.kind === 'Refund' && tx.status === 'Successful') {
      refundedPaise += tx.amountPaise;
    } else if (tx.kind === 'Reversal' && tx.status === 'Successful') {
      // Avoid double-counting if parent payment was also marked Reversed
      const parentMarked = related.some(
        (p) => p.id === tx.parentTransactionId && p.status === 'Reversed',
      );
      if (!parentMarked) reversedPaise += tx.amountPaise;
    }
  }

  const effectivePaidPaise = Math.max(0, paidPaise - refundedPaise - reversedPaise);
  const baseNetPaise = Math.max(0, grossPaise - concessionPaise - scholarshipPaise);
  const firstDue =
    assignment.components.map((c) => c.dueDate).sort()[0] ?? assignment.assignedDate;
  const prelimInstallments = buildInstallments(
    baseNetPaise,
    assignment.installmentCount,
    firstDue,
    effectivePaidPaise,
    todayISO,
  );
  const overdueBase = sumPaise(
    prelimInstallments
      .filter((inst) => inst.status === 'Overdue')
      .map((inst) => inst.amountPaise - inst.paidPaise),
  );
  const earliestOverdueDue =
    prelimInstallments.find((inst) => inst.status === 'Overdue')?.dueDate ?? firstDue;
  const lateFeePaise = computeLateFeePaise(
    overdueBase,
    earliestOverdueDue,
    todayISO,
    assignment.lateFeeRule,
  );

  const netPayablePaise = baseNetPaise + lateFeePaise;
  const outstandingPaise = Math.max(0, netPayablePaise - effectivePaidPaise);
  const overduePaise = overdueBase + lateFeePaise;

  return {
    grossPaise,
    concessionPaise,
    scholarshipPaise,
    lateFeePaise,
    netPayablePaise,
    paidPaise,
    refundedPaise,
    reversedPaise,
    effectivePaidPaise,
    pendingPaise,
    failedPaise,
    outstandingPaise,
    overduePaise,
    installments: prelimInstallments,
  };
}

export interface PaymentValidationResult {
  ok: boolean;
  error?: string;
}

export function validatePaymentInput(opts: {
  amountPaise: number;
  outstandingPaise: number;
  method: PaymentMethodType;
  transactionRef: string;
  idempotencyKey: string;
  existingTransactions: LedgerTransaction[];
  allowOverpaymentCredit?: boolean;
}): PaymentValidationResult {
  const {amountPaise, outstandingPaise, method, transactionRef, idempotencyKey, existingTransactions} = opts;
  if (!Number.isFinite(amountPaise) || Number.isNaN(amountPaise)) {
    return {ok: false, error: 'Enter a valid numeric payment amount.'};
  }
  if (amountPaise <= 0) {
    return {ok: false, error: 'Negative or zero payment amounts are not permitted.'};
  }
  if (!opts.allowOverpaymentCredit && amountPaise > outstandingPaise) {
    return {
      ok: false,
      error: `Overpayment blocked: maximum payable balance is ${formatINR(outstandingPaise)}.`,
    };
  }
  if (method !== 'Cash' && !transactionRef.trim()) {
    return {ok: false, error: `Transaction / instrument reference is required for ${method}.`};
  }
  if (
    idempotencyKey &&
    existingTransactions.some((t) => t.idempotencyKey === idempotencyKey && t.status !== 'Failed')
  ) {
    return {ok: false, error: 'Duplicate payment submission blocked for this request.'};
  }
  if (
    method !== 'Cash' &&
    transactionRef.trim() &&
    existingTransactions.some(
      (t) =>
        t.kind === 'Payment' &&
        t.status !== 'Failed' &&
        t.transactionRef.trim().toLowerCase() === transactionRef.trim().toLowerCase(),
    )
  ) {
    return {
      ok: false,
      error: `Duplicate reference blocked: "${transactionRef.trim()}" already exists in the ledger.`,
    };
  }
  return {ok: true};
}

export function createAssignmentSnapshotFromStructure(
  structure: FeeStructureItem,
  student: {id: string; name: string; admissionNo?: string; rollNo: string; phone: string; campusId: Exclude<CampusId, 'all'>; batch?: string; semester: string},
  assignedDate: string,
): FeeAssignmentSnapshot {
  const clonedComponents = structure.components.map((c) => ({...c}));
  return {
    id: `fa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    studentId: student.id,
    studentName: student.name,
    admissionNo: student.admissionNo ?? `ADM-${student.rollNo}`,
    rollNo: student.rollNo,
    mobile: student.phone,
    program: structure.program,
    campusId: student.campusId,
    batch: student.batch ?? structure.batch,
    semester: student.semester || structure.semester,
    academicSession: structure.academicSession,
    structureId: structure.id,
    structureName: structure.name,
    structureVersion: structure.version,
    assignedDate,
    components: clonedComponents,
    installmentCount: structure.installmentCount,
    lateFeeRule: {...structure.lateFeeRule},
    grossAmountPaise: sumPaise(clonedComponents.map((c) => c.amountPaise)),
    concessionPaise: 0,
    scholarshipPaise: 0,
    demandGenerated: false,
  };
}

export function generateReceiptNumber(existingTransactions: LedgerTransaction[], prefix = 'RCP'): string {
  const maxNum = existingTransactions.reduce((max, t) => {
    const match = t.receiptNo.match(/(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1040);
  return `${prefix}-2026-${String(maxNum + 1).padStart(4, '0')}`;
}

export interface FinancialDashboardKpis {
  totalAssessedPaise: number;
  totalCollectedPaise: number;
  outstandingPaise: number;
  overduePaise: number;
  todayCollectionPaise: number;
  totalConcessionsPaise: number;
  totalRefundsPaise: number;
  collectionPercent: number;
}

export function computeFinancialDashboardKpis(
  assignments: FeeAssignmentSnapshot[],
  transactions: LedgerTransaction[],
  concessions: ConcessionScholarshipItem[],
  refunds: RefundWorkflowItem[],
  todayISO: string,
): FinancialDashboardKpis {
  let totalAssessedPaise = 0;
  let totalCollectedPaise = 0;
  let outstandingPaise = 0;
  let overduePaise = 0;

  for (const a of assignments) {
    const s = computeStudentLedgerSummary(a, transactions, todayISO);
    totalAssessedPaise += s.netPayablePaise;
    totalCollectedPaise += s.effectivePaidPaise;
    outstandingPaise += s.outstandingPaise;
    overduePaise += s.overduePaise;
  }

  const todayCollectionPaise = sumPaise(
    transactions
      .filter((t) => t.kind === 'Payment' && t.status === 'Successful' && t.paymentDate === todayISO)
      .map((t) => t.amountPaise),
  );

  const totalConcessionsPaise = sumPaise(
    concessions.filter((c) => c.status === 'Approved').map((c) => c.amountPaise),
  );

  const totalRefundsPaise = sumPaise(
    refunds.filter((r) => r.status === 'Approved').map((r) => r.amountPaise),
  );

  const collectionPercent =
    totalAssessedPaise > 0
      ? Math.round((totalCollectedPaise * 1000) / totalAssessedPaise) / 10
      : 0;

  return {
    totalAssessedPaise,
    totalCollectedPaise,
    outstandingPaise,
    overduePaise,
    todayCollectionPaise,
    totalConcessionsPaise,
    totalRefundsPaise,
    collectionPercent,
  };
}

function pdfEsc(input: string): string {
  return String(input ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .slice(0, 105);
}

function wrapPdfBlob(commands: string[]): Blob {
  const stream = commands.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /MediaBox [0 0 612 792] /Contents 6 0 R >>\nendobj',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj',
    `6 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], {type: 'application/pdf'});
}

/**
 * Generates a real downloadable & printable PDF receipt with Institution Logo,
 * full fee breakdown, amount in words, signature block, and prominent DEMO watermark.
 */
export function buildFeeReceiptPdfBlob(opts: {
  institutionName: string;
  campusName: string;
  campusAddress: string;
  tx: LedgerTransaction;
  remainingBalancePaise: number;
}): Blob {
  const {institutionName, campusName, campusAddress, tx, remainingBalancePaise} = opts;
  const c: string[] = [];

  // Watermark diagonally across page (simulated soft grey)
  c.push('0.91 0.93 0.96 rg');
  c.push('q 0.766 0.643 -0.643 0.766 110 260 cm BT /F2 44 Tf 0 0 Td (DEMO RECEIPT - SIMULATED) Tj ET Q');

  // Header band
  c.push('0.145 0.388 0.922 rg');
  c.push('36 726 540 60 re f');
  // Logo badge
  c.push('1 1 1 rg');
  c.push('48 740 34 34 re f');
  c.push('0.145 0.388 0.922 rg');
  c.push('BT /F2 14 Tf 55 752 Td (GV) Tj ET');

  // Institution & campus info
  c.push('1 1 1 rg');
  c.push(`BT /F2 15 Tf 94 761 Td (${pdfEsc(institutionName)}) Tj ET`);
  c.push(`BT /F1 9 Tf 94 747 Td (${pdfEsc(campusName + ' | ' + campusAddress)}) Tj ET`);
  c.push(`BT /F2 10 Tf 450 760 Td (FEE RECEIPT) Tj ET`);
  c.push(`BT /F1 8 Tf 450 747 Td (${pdfEsc(tx.receiptNo)}) Tj ET`);

  // Demo watermark strip
  c.push('0.996 0.953 0.780 rg');
  c.push('36 700 540 20 re f');
  c.push('0.706 0.325 0.035 rg');
  c.push('BT /F2 8 Tf 128 707 Td (WATERMARK: DEMO RECEIPT - SIMULATED PAYMENT (NO REAL MONEY TRANSFERRED)) Tj ET');

  let y = 674;
  const row = (label: string, value: string) => {
    c.push('0.392 0.455 0.545 rg');
    c.push(`BT /F2 9 Tf 44 ${y} Td (${pdfEsc(label)}) Tj ET`);
    c.push('0.059 0.090 0.165 rg');
    c.push(`BT /F1 9 Tf 180 ${y} Td (${pdfEsc(value)}) Tj ET`);
    c.push('0.886 0.910 0.941 RG 0.5 w');
    c.push(`36 ${y - 6} m 576 ${y - 6} l S`);
    y -= 18;
  };

  row('Receipt Number', tx.receiptNo);
  row('Payment Date', tx.paymentDate);
  row('Status / Kind', `${tx.status} (${tx.kind})`);
  row('Student Name', tx.studentName);
  row('Admission / Roll No', `${tx.admissionNo} | ${tx.rollNo}`);
  row('Program', tx.program);
  row('Payment Method', tx.method);
  row('Transaction Reference', tx.transactionRef || 'Counter Cash');
  row('Collected By', tx.collectedBy);

  // Breakdown header
  y -= 8;
  c.push('0.941 0.961 0.996 rg');
  c.push(`36 ${y - 6} 540 22 re f`);
  c.push('0.145 0.388 0.922 rg');
  c.push(`BT /F2 9 Tf 44 ${y} Td (FEE COMPONENT BREAKDOWN) Tj ET`);
  c.push(`BT /F2 9 Tf 470 ${y} Td (AMOUNT) Tj ET`);
  y -= 22;

  for (const alloc of tx.componentAllocations) {
    c.push('0.059 0.090 0.165 rg');
    c.push(`BT /F1 9 Tf 44 ${y} Td (${pdfEsc(alloc.categoryName)}) Tj ET`);
    c.push(`BT /F1 9 Tf 470 ${y} Td (${pdfEsc(formatINR(alloc.amountPaise, {showPaise: true}))}) Tj ET`);
    c.push('0.886 0.910 0.941 RG 0.5 w');
    c.push(`36 ${y - 6} m 576 ${y - 6} l S`);
    y -= 18;
  }

  // Totals box
  y -= 8;
  c.push('0.973 0.980 0.988 rg');
  c.push(`36 ${y - 36} 540 50 re f`);
  c.push('0.059 0.090 0.165 rg');
  c.push(`BT /F2 11 Tf 44 ${y} Td (Total Amount ${tx.kind === 'Payment' ? 'Paid' : tx.kind}: ${pdfEsc(formatINR(tx.amountPaise, {showPaise: true}))}) Tj ET`);
  c.push(`BT /F1 9 Tf 44 ${y - 16} Td (In Words: ${pdfEsc(amountInWordsINR(tx.amountPaise))}) Tj ET`);
  c.push(`BT /F2 9 Tf 44 ${y - 30} Td (Remaining Student Balance: ${pdfEsc(formatINR(remainingBalancePaise, {showPaise: true}))}) Tj ET`);

  if (tx.remarks) {
    y -= 58;
    c.push('0.392 0.455 0.545 rg');
    c.push(`BT /F1 8 Tf 44 ${y} Td (Remarks: ${pdfEsc(tx.remarks)}) Tj ET`);
  }

  // Authorized Signature area
  c.push('0.392 0.455 0.545 RG 0.7 w');
  c.push('400 112 m 560 112 l S');
  c.push('0.059 0.090 0.165 rg');
  c.push('BT /F2 9 Tf 422 98 Td (Authorized Signatory) Tj ET');
  c.push('0.392 0.455 0.545 rg');
  c.push('BT /F1 8 Tf 418 86 Td (Accounts & Finance Office) Tj ET');

  // Footer
  c.push('BT /F1 7 Tf 36 40 Td (This is a computer-generated DEMO receipt produced by GyanVaniAI Campus. Completed transactions are never deleted; corrections use reversal records.) Tj ET');

  return wrapPdfBlob(c);
}

export function buildFeeDemandPdfBlob(opts: {
  institutionName: string;
  campusName: string;
  assignment: FeeAssignmentSnapshot;
  summary: StudentLedgerSummary;
}): Blob {
  const {institutionName, campusName, assignment, summary} = opts;
  const c: string[] = [];
  c.push('0.145 0.388 0.922 rg');
  c.push('36 730 540 54 re f');
  c.push('1 1 1 rg');
  c.push(`BT /F2 15 Tf 46 760 Td (${pdfEsc(institutionName + ' - Fee Demand Notice')}) Tj ET`);
  c.push(`BT /F1 9 Tf 46 744 Td (${pdfEsc(campusName + ' | Demand: ' + (assignment.demandNumber ?? 'PREVIEW'))}) Tj ET`);

  let y = 700;
  const line = (label: string, value: string) => {
    c.push('0.392 0.455 0.545 rg');
    c.push(`BT /F2 9 Tf 46 ${y} Td (${pdfEsc(label)}) Tj ET`);
    c.push('0.059 0.090 0.165 rg');
    c.push(`BT /F1 9 Tf 190 ${y} Td (${pdfEsc(value)}) Tj ET`);
    c.push('0.886 0.910 0.941 RG 0.5 w');
    c.push(`36 ${y - 6} m 576 ${y - 6} l S`);
    y -= 18;
  };
  line('Student Name', assignment.studentName);
  line('Admission / Roll No', `${assignment.admissionNo} | ${assignment.rollNo}`);
  line('Program / Batch', `${assignment.program} | ${assignment.batch} (${assignment.semester})`);
  line('Fee Structure', `${assignment.structureName} (v${assignment.structureVersion})`);
  line('Gross Fee', formatINR(summary.grossPaise, {showPaise: true}));
  line('Concession + Scholarship', formatINR(summary.concessionPaise + summary.scholarshipPaise, {showPaise: true}));
  line('Late Fee', formatINR(summary.lateFeePaise, {showPaise: true}));
  line('Net Payable', formatINR(summary.netPayablePaise, {showPaise: true}));
  line('Paid To Date', formatINR(summary.effectivePaidPaise, {showPaise: true}));
  line('Outstanding Balance', formatINR(summary.outstandingPaise, {showPaise: true}));
  line('Balance in Words', amountInWordsINR(summary.outstandingPaise));
  return wrapPdfBlob(c);
}

export function buildFinanceExcelBlob(
  sheets: Array<{name: string; rows: Array<Record<string, string | number>>}>,
): Blob {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows);
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  const out = XLSX.write(wb, {type: 'array', bookType: 'xlsx'});
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
