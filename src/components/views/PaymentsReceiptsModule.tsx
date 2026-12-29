import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  History,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, StudentRecord} from '../../types';
import type {
  ComponentAllocation,
  ConcessionScholarshipItem,
  FeeActivityLog,
  FeeAssignmentSnapshot,
  LedgerTransaction,
  PaymentMethodType,
  PaymentTxStatus,
  RefundWorkflowItem,
} from '../../types/fees';
import {
  amountInWordsINR,
  buildFeeReceiptPdfBlob,
  computeStudentLedgerSummary,
  formatINR,
  generateReceiptNumber,
  rupeesToPaise,
  validatePaymentInput,
} from '../../utils/feesLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Dialog, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface PaymentsReceiptsModuleProps {
  path: string;
  role: UserRole;
  campusId: CampusId;
  institutionName: string;
  students: StudentRecord[];
  assignments: FeeAssignmentSnapshot[];
  concessions: ConcessionScholarshipItem[];
  transactions: LedgerTransaction[];
  onRecordLedgerTx: (tx: LedgerTransaction, note?: string) => void;
  onReverseTransaction: (tx: LedgerTransaction, reason: string) => void;
  refunds: RefundWorkflowItem[];
  onRequestRefund: (tx: LedgerTransaction, amountPaise: number, reason: string) => void;
  onReviewRefund: (refund: RefundWorkflowItem, decision: 'Approved' | 'Rejected', note: string) => void;
  activityLogs: FeeActivityLog[];
  preselectedStudentId?: string | null;
  onPreselectHandled?: () => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const PAYMENT_METHODS: PaymentMethodType[] = [
  'Cash',
  'UPI',
  'Debit Card',
  'Credit Card',
  'Net Banking',
  'Bank Transfer',
  'Cheque',
  'Demand Draft',
];

export function PaymentsReceiptsModule({
  path,
  role,
  campusId,
  institutionName,
  assignments,
  concessions,
  transactions,
  onRecordLedgerTx,
  onReverseTransaction,
  refunds,
  onRequestRefund,
  onReviewRefund,
  activityLogs,
  preselectedStudentId,
  onPreselectHandled,
  onNavigate,
  onNotify,
}: PaymentsReceiptsModuleProps) {
  const todayISO = new Date().toISOString().slice(0, 10);

  const scopedAssignments = useMemo(
    () => (campusId === 'all' ? assignments : assignments.filter((a) => a.campusId === campusId)),
    [assignments, campusId],
  );
  const scopedTransactions = useMemo(
    () => (campusId === 'all' ? transactions : transactions.filter((t) => t.campusId === campusId)),
    [transactions, campusId],
  );

  // Payment Collection state
  const [searchQ, setSearchQ] = useState('');
  const [selectedAssignId, setSelectedAssignId] = useState<string>(() => {
    if (preselectedStudentId) {
      const match = assignments.find((a) => a.studentId === preselectedStudentId);
      if (match) return match.id;
    }
    return assignments.find((a) => a.id === 'fa-1002')?.id ?? assignments[0]?.id ?? '';
  });
  const [payMode, setPayMode] = useState<'full' | 'partial' | 'installment'>('partial');
  const [payAmountRupees, setPayAmountRupees] = useState('15000');
  const [payMethod, setPayMethod] = useState<PaymentMethodType>('UPI');
  const [payOutcome, setPayOutcome] = useState<PaymentTxStatus>('Successful');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(todayISO);
  const [collectedBy, setCollectedBy] = useState('Accounts Desk · Meera Iyer');
  const [payRemarks, setPayRemarks] = useState('');
  const [selectedCompIdx, setSelectedCompIdx] = useState<string>('auto');
  const [idempotencyKey, setIdempotencyKey] = useState(() => `idem-${Date.now()}`);
  const [payError, setPayError] = useState('');

  // Receipt preview modal
  const [previewTx, setPreviewTx] = useState<LedgerTransaction | null>(null);

  // Ledger tab (Transactions vs Activity Log) & student statement filter
  const [ledgerTab, setLedgerTab] = useState<'ledger' | 'activity'>('ledger');
  const [ledgerStudentFilter, setLedgerStudentFilter] = useState<string>('all');

  // Reversal modal
  const [revTarget, setRevTarget] = useState<LedgerTransaction | null>(null);
  const [revReason, setRevReason] = useState('');

  // Refund request modal
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundTxId, setRefundTxId] = useState('');
  const [refundAmountRupees, setRefundAmountRupees] = useState('');
  const [refundReason, setRefundReason] = useState('');

  if (preselectedStudentId && onPreselectHandled) {
    const match = assignments.find((a) => a.studentId === preselectedStudentId);
    if (match && match.id !== selectedAssignId) {
      setSelectedAssignId(match.id);
    }
    onPreselectHandled();
  }

  const activeAssign = useMemo(
    () => assignments.find((a) => a.id === selectedAssignId) ?? scopedAssignments[0] ?? null,
    [assignments, scopedAssignments, selectedAssignId],
  );
  const activeSummary = useMemo(
    () => (activeAssign ? computeStudentLedgerSummary(activeAssign, transactions, todayISO) : null),
    [activeAssign, transactions, todayISO],
  );
  const activeConcessions = useMemo(
    () => (activeAssign ? concessions.filter((c) => c.assignmentId === activeAssign.id) : []),
    [concessions, activeAssign],
  );
  const activePrevPayments = useMemo(
    () => (activeAssign ? transactions.filter((t) => t.assignmentId === activeAssign.id) : []),
    [transactions, activeAssign],
  );

  const searchResults = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return scopedAssignments;
    return scopedAssignments.filter((a) =>
      `${a.studentName} ${a.admissionNo} ${a.rollNo} ${a.mobile}`.toLowerCase().includes(q),
    );
  }, [scopedAssignments, searchQ]);

  const campusDetails = (id: string) => {
    const c = CAMPUSES.find((x) => x.id === id) ?? CAMPUSES[0];
    return {name: c.name, address: `${c.city}, India (${c.code})`};
  };

  const downloadReceipt = (tx: LedgerTransaction) => {
    const assign = assignments.find((a) => a.id === tx.assignmentId);
    const remaining = assign
      ? computeStudentLedgerSummary(assign, transactions, todayISO).outstandingPaise
      : 0;
    const camp = campusDetails(tx.campusId);
    const blob = buildFeeReceiptPdfBlob({
      institutionName,
      campusName: camp.name,
      campusAddress: camp.address,
      tx,
      remainingBalancePaise: remaining,
    });
    triggerBlobDownload(blob, `${tx.receiptNo}-DEMO.pdf`);
    onNotify(`Downloaded watermarked receipt PDF: ${tx.receiptNo}.`);
  };

  const handleSubmitPayment = () => {
    if (!activeAssign || !activeSummary) return;
    setPayError('');
    const amountPaise = rupeesToPaise(payAmountRupees);
    const check = validatePaymentInput({
      amountPaise,
      outstandingPaise: activeSummary.outstandingPaise,
      method: payMethod,
      transactionRef: payRef,
      idempotencyKey,
      existingTransactions: transactions,
    });
    if (!check.ok) {
      setPayError(check.error ?? 'Invalid payment input.');
      onNotify(check.error ?? 'Payment blocked.', 'error');
      return;
    }

    // Build exact integer-paise fee component allocation
    const allocations: ComponentAllocation[] = [];
    if (selectedCompIdx !== 'auto') {
      const comp = activeAssign.components[Number(selectedCompIdx)];
      allocations.push({categoryName: comp?.categoryName ?? 'Tuition Fee', amountPaise});
    } else {
      let rem = amountPaise;
      for (const comp of activeAssign.components) {
        if (rem <= 0) break;
        const take = Math.min(rem, comp.amountPaise);
        allocations.push({categoryName: comp.categoryName, amountPaise: take});
        rem -= take;
      }
      if (rem > 0) allocations.push({categoryName: 'Late Fee / Adjustment', amountPaise: rem});
    }

    const receiptNo = generateReceiptNumber(transactions, 'RCP');
    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const tx: LedgerTransaction = {
      id: `ltx-${Date.now()}`,
      receiptNo,
      studentId: activeAssign.studentId,
      studentName: activeAssign.studentName,
      admissionNo: activeAssign.admissionNo,
      rollNo: activeAssign.rollNo,
      program: activeAssign.program,
      campusId: activeAssign.campusId,
      assignmentId: activeAssign.id,
      componentAllocations: allocations,
      amountPaise,
      method: payMethod,
      transactionRef: payRef.trim() || `CASH-${Date.now().toString().slice(-6)}`,
      paymentDate: payDate,
      collectedBy: collectedBy.trim() || role,
      remarks: payRemarks.trim(),
      status: payOutcome,
      kind: 'Payment',
      idempotencyKey,
      isDemo: true,
      createdAt: nowStamp,
      updatedAt: nowStamp,
    };

    onRecordLedgerTx(
      tx,
      payOutcome === 'Successful'
        ? `Issued ${receiptNo} (${payMethod}) — balance reduced.`
        : `Recorded ${payOutcome} demo payment (${receiptNo}) — balance unchanged.`,
    );
    setIdempotencyKey(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
    setPayRef('');
    setPayRemarks('');
    if (payOutcome === 'Successful') {
      setPreviewTx(tx);
    }
  };

  // Shared Receipt Preview Modal
  const receiptModal = (
    <Dialog
      open={Boolean(previewTx)}
      onClose={() => setPreviewTx(null)}
      title={previewTx ? `Receipt Preview · ${previewTx.receiptNo}` : 'Receipt Preview'}
      maxWidthClass="max-w-2xl"
    >
      {previewTx && (() => {
        const assign = assignments.find((a) => a.id === previewTx.assignmentId);
        const remaining = assign
          ? computeStudentLedgerSummary(assign, transactions, todayISO).outstandingPaise
          : 0;
        const camp = campusDetails(previewTx.campusId);
        return (
          <div className="space-y-4">
            <div className="relative overflow-hidden border border-[var(--border-default)] rounded-lg bg-[var(--bg-surface)] p-5 space-y-4">
              {/* Diagonal Watermark */}
              <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.07]">
                <span className="text-[42px] font-bold tracking-widest -rotate-24 text-[var(--primary)] whitespace-nowrap">
                  DEMO RECEIPT · SIMULATED
                </span>
              </div>

              <div className="relative flex items-start justify-between gap-4 pb-3 border-b border-[var(--border-default)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded bg-[var(--primary)] text-white flex items-center justify-center font-bold text-[15px]">
                    GV
                  </div>
                  <div>
                    <h3 className="text-[16px] font-semibold">{institutionName}</h3>
                    <p className="text-[11px] text-[var(--text-secondary)]">{camp.name} · {camp.address}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[12px] font-semibold text-[var(--primary)]">{previewTx.receiptNo}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">Date: {previewTx.paymentDate}</p>
                </div>
              </div>

              <div className="relative bg-[#FFFBEB] dark:bg-[#D97706]/15 border border-[#FDE68A] dark:border-[#D97706]/30 rounded px-3 py-1.5 text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24] text-center">
                WATERMARK: DEMO RECEIPT — SIMULATED TRANSACTION (NO REAL MONEY TRANSFERRED)
              </div>

              <dl className="relative grid grid-cols-2 sm:grid-cols-3 gap-3 text-[12px]">
                <div><dt className="text-[var(--text-muted)] text-[10px] uppercase">Student</dt><dd className="font-medium">{previewTx.studentName}</dd></div>
                <div><dt className="text-[var(--text-muted)] text-[10px] uppercase">Admission No</dt><dd className="font-mono">{previewTx.admissionNo}</dd></div>
                <div><dt className="text-[var(--text-muted)] text-[10px] uppercase">Program</dt><dd>{previewTx.program}</dd></div>
                <div><dt className="text-[var(--text-muted)] text-[10px] uppercase">Method</dt><dd>{previewTx.method}</dd></div>
                <div><dt className="text-[var(--text-muted)] text-[10px] uppercase">Reference</dt><dd className="font-mono truncate">{previewTx.transactionRef}</dd></div>
                <div><dt className="text-[var(--text-muted)] text-[10px] uppercase">Status</dt><dd><StatusText label={`${previewTx.status} (${previewTx.kind})`} tone={previewTx.status === 'Successful' ? 'success' : previewTx.status === 'Pending' ? 'warning' : 'danger'} /></dd></div>
              </dl>

              <table className="relative w-full text-left border-collapse text-[12px] border border-[var(--border-subtle)]">
                <thead className="bg-[var(--bg-elevated)]">
                  <tr>
                    <th className="px-3 py-2">Fee Component</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {previewTx.componentAllocations.map((c, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-1.5">{c.categoryName}</td>
                      <td className="px-3 py-1.5 text-right font-mono">{formatINR(c.amountPaise, {showPaise: true})}</td>
                    </tr>
                  ))}
                  <tr className="bg-[var(--bg-elevated)] font-semibold">
                    <td className="px-3 py-2">Total {previewTx.kind === 'Payment' ? 'Paid' : previewTx.kind}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatINR(previewTx.amountPaise, {showPaise: true})}</td>
                  </tr>
                </tbody>
              </table>

              <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2 text-[12px]">
                <div className="space-y-1">
                  <p><span className="text-[var(--text-muted)]">Amount in Words:</span> <strong>{amountInWordsINR(previewTx.amountPaise)}</strong></p>
                  <p><span className="text-[var(--text-muted)]">Remaining Balance:</span> <strong className="font-mono">{formatINR(remaining, {showPaise: true})}</strong></p>
                </div>
                <div className="text-center border-t border-[var(--border-default)] pt-1.5 min-w-[160px] text-[11px] text-[var(--text-secondary)]">
                  Authorized Signatory
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" icon={<Printer className="w-4 h-4" />} onClick={() => window.print()}>
                Print
              </Button>
              <Button variant="primary" icon={<Download className="w-4 h-4" />} onClick={() => downloadReceipt(previewTx)}>
                Download PDF
              </Button>
            </div>
          </div>
        );
      })()}
    </Dialog>
  );

  // =========================================================================
  // 1. FEE COLLECTION DESK (/finance/collection)
  // =========================================================================
  if (path === '/finance/collection') {
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Collection'}]}
          title="Payment Collection Desk"
          description="Demo payment gateway simulation — never collect real card credentials. Successful payments sync instantly across ledger, student profiles, and dashboards."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/finance/transactions')}>Open Ledger</Button>}
        />

        <div className="bg-[#FFFBEB] dark:bg-[#D97706]/15 border border-[#FDE68A] dark:border-[#D97706]/30 rounded-lg px-4 py-2.5 flex items-center gap-2.5 text-[12px] text-[#B45309] dark:text-[#FBBF24]">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Demo Simulation Mode: External payment gateways are simulated locally. Never enter real debit/credit card numbers or CVV credentials.</span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[310px_1fr] gap-4 items-start">
          {/* Student Search Panel */}
          <aside className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
            <div className="p-3 border-b border-[var(--border-default)] flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Name, admission, roll, mobile..."
                className="flex-1 bg-transparent text-[13px] outline-none"
              />
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {searchResults.map((a) => {
                const s = computeStudentLedgerSummary(a, transactions, todayISO);
                const selected = a.id === activeAssign?.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSelectedAssignId(a.id);
                      setPayError('');
                      setIdempotencyKey(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`);
                      setPayAmountRupees(s.outstandingPaise > 0 ? String(Math.floor(s.outstandingPaise / 100)) : '0');
                    }}
                    className={`w-full text-left px-3.5 py-3 transition-colors ${
                      selected ? 'bg-[var(--primary-light)] border-l-2 border-[var(--primary)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[13px] truncate">{a.studentName}</span>
                      <span className={`font-mono text-[11px] font-semibold ${s.outstandingPaise > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
                        {s.outstandingPaise > 0 ? formatINR(s.outstandingPaise) : 'Paid'}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[var(--text-muted)] mt-0.5">{a.admissionNo} · {a.rollNo}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{a.program}</p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Student Summary & Payment Form */}
          <div className="space-y-4">
            {activeAssign && activeSummary && (
              <>
                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-[16px] font-semibold">{activeAssign.studentName}</h2>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {activeAssign.admissionNo} · {activeAssign.rollNo} · {activeAssign.program} · {activeAssign.mobile}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Structure Snapshot: {activeAssign.structureName} (v{activeAssign.structureVersion})
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-[var(--text-muted)] uppercase">Outstanding Balance</p>
                      <p className={`text-[22px] font-semibold font-mono tabular-nums ${activeSummary.outstandingPaise > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
                        {formatINR(activeSummary.outstandingPaise, {showPaise: true})}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[var(--border-subtle)] text-[12px]">
                    <div><p className="text-[var(--text-muted)] text-[10px] uppercase">Gross</p><p className="font-mono font-semibold">{formatINR(activeSummary.grossPaise)}</p></div>
                    <div><p className="text-[var(--text-muted)] text-[10px] uppercase">Waivers</p><p className="font-mono text-[var(--success)]">{formatINR(activeSummary.concessionPaise + activeSummary.scholarshipPaise)}</p></div>
                    <div><p className="text-[var(--text-muted)] text-[10px] uppercase">Paid (Net)</p><p className="font-mono">{formatINR(activeSummary.effectivePaidPaise)}</p></div>
                    <div><p className="text-[var(--text-muted)] text-[10px] uppercase">Pending Clear</p><p className="font-mono text-[var(--warning)]">{formatINR(activeSummary.pendingPaise)}</p></div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)]">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Installment Breakdown</p>
                      {activeSummary.installments.map((inst) => (
                        <div key={inst.number} className="flex items-center justify-between text-[12px] px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                          <span>{inst.label} <span className="font-mono text-[10px] text-[var(--text-muted)]">({inst.dueDate})</span></span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono">{formatINR(inst.amountPaise - inst.paidPaise)}</span>
                            <StatusText label={inst.status} tone={inst.status === 'Paid' ? 'success' : inst.status === 'Overdue' ? 'danger' : 'warning'} showIcon={false} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">Applicable Concessions & Scholarships</p>
                      {activeConcessions.length === 0 ? (
                        <p className="text-[12px] text-[var(--text-muted)]">No waivers applied to this assignment.</p>
                      ) : activeConcessions.map((c) => (
                        <div key={c.id} className="flex items-center justify-between text-[12px] px-2.5 py-1.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                          <span className="truncate">{c.title}</span>
                          <span className="font-mono font-medium shrink-0">{formatINR(c.amountPaise)} · {c.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Payment Form */}
                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[14px] font-semibold flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[var(--primary)]" /> Record Demo Payment
                    </h3>
                    <div className="flex gap-1.5">
                      {(['full', 'installment', 'partial'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setPayMode(m);
                            if (m === 'full') {
                              setPayAmountRupees((activeSummary.outstandingPaise / 100).toFixed(activeSummary.outstandingPaise % 100 === 0 ? 0 : 2));
                            } else if (m === 'installment') {
                              const nextInst = activeSummary.installments.find((i) => i.status !== 'Paid');
                              const amt = nextInst ? nextInst.amountPaise - nextInst.paidPaise : activeSummary.outstandingPaise;
                              setPayAmountRupees((amt / 100).toFixed(amt % 100 === 0 ? 0 : 2));
                            }
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium border capitalize ${
                            payMode === m
                              ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                              : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {payError && (
                    <div className="bg-[#FEF2F2] dark:bg-[#DC2626]/15 border border-[#FECACA] dark:border-[#DC2626]/40 rounded px-3 py-2 text-[12px] text-[#B91C1C] dark:text-[#F87171] flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{payError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <FormField label="Payment Amount (INR ₹)" required>
                      <TextInput
                        type="number"
                        step="0.01"
                        value={payAmountRupees}
                        onChange={(e) => setPayAmountRupees(e.target.value)}
                        className="font-mono"
                      />
                    </FormField>
                    <FormField label="Payment Method">
                      <SelectField value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethodType)}>
                        {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                      </SelectField>
                    </FormField>
                    <FormField label="Fee Component">
                      <SelectField value={selectedCompIdx} onChange={(e) => setSelectedCompIdx(e.target.value)}>
                        <option value="auto">Auto-allocate across dues</option>
                        {activeAssign.components.map((c, idx) => (
                          <option key={c.id} value={String(idx)}>{c.categoryName} ({formatINR(c.amountPaise)})</option>
                        ))}
                      </SelectField>
                    </FormField>
                    <FormField label={payMethod === 'Cash' ? 'Reference (Optional)' : 'Transaction / Instrument Ref'} required={payMethod !== 'Cash'}>
                      <TextInput value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. UPI/99887766/DEMO" className="font-mono" />
                    </FormField>
                    <FormField label="Payment Date">
                      <TextInput type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="font-mono" />
                    </FormField>
                    <FormField label="Demo Gateway Outcome">
                      <SelectField value={payOutcome} onChange={(e) => setPayOutcome(e.target.value as PaymentTxStatus)}>
                        <option value="Successful">Successful (reduces balance)</option>
                        <option value="Pending">Pending (balance unchanged)</option>
                        <option value="Failed">Failed (balance unchanged)</option>
                      </SelectField>
                    </FormField>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField label="Collected By">
                      <TextInput value={collectedBy} onChange={(e) => setCollectedBy(e.target.value)} />
                    </FormField>
                    <FormField label="Remarks">
                      <TextInput value={payRemarks} onChange={(e) => setPayRemarks(e.target.value)} placeholder="Optional counter note..." />
                    </FormField>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)] text-[12px]">
                    <span className="text-[var(--text-muted)]">
                      In Words: <strong className="text-[var(--text-primary)]">{amountInWordsINR(rupeesToPaise(payAmountRupees) || 0)}</strong>
                    </span>
                    <Button variant="primary" icon={<Receipt className="w-4 h-4" />} onClick={handleSubmitPayment}>
                      Post {payOutcome} Payment
                    </Button>
                  </div>
                </div>

                {/* Previous Payments */}
                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--border-default)] text-[12px] font-semibold">Previous Ledger Entries ({activePrevPayments.length})</div>
                  <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
                    {activePrevPayments.map((t) => (
                      <div key={t.id} className="px-4 py-2 flex items-center justify-between gap-3">
                        <div>
                          <span className="font-mono font-semibold">{t.receiptNo}</span>
                          <span className="text-[var(--text-secondary)]"> · {t.method} · {t.paymentDate} · {t.kind}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-semibold">{formatINR(t.amountPaise)}</span>
                          <StatusText label={t.status} tone={t.status === 'Successful' ? 'success' : t.status === 'Pending' ? 'warning' : 'danger'} />
                          <Button size="sm" variant="ghost" onClick={() => setPreviewTx(t)}>Receipt</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        {receiptModal}
      </div>
    );
  }

  // =========================================================================
  // 2. RECEIPT HISTORY (/finance/receipts)
  // =========================================================================
  if (path === '/finance/receipts') {
    const receiptCols: DataTableColumn<LedgerTransaction>[] = [
      {key: 'receipt', label: 'Receipt No', minWidth: 130, render: (r) => <span className="font-mono font-semibold">{r.receiptNo}</span>},
      {key: 'date', label: 'Date', minWidth: 105, render: (r) => <span className="font-mono text-[12px]">{r.paymentDate}</span>},
      {key: 'student', label: 'Student', minWidth: 175, render: (r) => <div><p className="font-medium">{r.studentName}</p><p className="font-mono text-[10px] text-[var(--text-muted)]">{r.admissionNo}</p></div>},
      {key: 'method', label: 'Method', minWidth: 110, render: (r) => r.method},
      {key: 'amount', label: 'Amount', minWidth: 115, align: 'right', render: (r) => <span className="font-mono font-semibold">{formatINR(r.amountPaise, {showPaise: true})}</span>},
      {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Successful' ? 'success' : r.status === 'Pending' ? 'warning' : 'danger'} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 175,
        render: (r) => (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="secondary" onClick={() => setPreviewTx(r)}>Preview</Button>
            <Button size="sm" variant="ghost" icon={<Download className="w-3.5 h-3.5" />} onClick={() => downloadReceipt(r)}>PDF</Button>
          </div>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Receipts'}]}
          title="Receipt History"
          description="All issued demo receipts include institution logo, breakdown, amount in words, signature block, and DEMO watermark."
        />
        <DataTable
          tableId="fin-receipts-v2"
          data={scopedTransactions.filter((t) => t.kind === 'Payment')}
          columns={receiptCols}
          searchPlaceholder="Search receipt no, student, or reference..."
          searchAccessor={(r) => `${r.receiptNo} ${r.studentName} ${r.admissionNo} ${r.transactionRef}`}
          exportFileName="receipt-history.csv"
        />
        {receiptModal}
      </div>
    );
  }

  // =========================================================================
  // 3. REFUNDS & REVERSALS (/finance/refunds)
  // =========================================================================
  if (path === '/finance/refunds') {
    const eligiblePayments = scopedTransactions.filter((t) => t.kind === 'Payment' && t.status === 'Successful');
    const columns: DataTableColumn<RefundWorkflowItem>[] = [
      {key: 'receipt', label: 'Receipt', minWidth: 125, render: (r) => <span className="font-mono font-semibold">{r.receiptNo}</span>},
      {key: 'student', label: 'Student', minWidth: 165, render: (r) => <span className="font-medium">{r.studentName}</span>},
      {key: 'amount', label: 'Refund Amount', minWidth: 125, align: 'right', render: (r) => <span className="font-mono font-semibold">{formatINR(r.amountPaise, {showPaise: true})}</span>},
      {key: 'reason', label: 'Reason', minWidth: 220, render: (r) => <span className="text-[12px]">{r.reason}</span>},
      {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 170,
        render: (r) =>
          r.status === 'Pending' ? (
            <div className="flex items-center gap-1">
              <Button size="sm" variant="secondary" icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />} onClick={() => onReviewRefund(r, 'Approved', 'Approved by Finance Desk')}>Approve</Button>
              <Button size="sm" variant="ghost" icon={<XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />} onClick={() => onReviewRefund(r, 'Rejected', 'Rejected')}>Reject</Button>
            </div>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">{r.reviewedBy ?? 'Completed'}</span>
          ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Refunds'}]}
          title="Refunds & Adjustments"
          description="Approving a refund creates a linked immutable Refund ledger entry and restores the student balance without deleting original receipts."
          primaryAction={
            <Button
              variant="primary"
              onClick={() => {
                const first = eligiblePayments[0];
                setRefundTxId(first?.id ?? '');
                setRefundAmountRupees(first ? String(Math.floor(first.amountPaise / 100)) : '');
                setRefundReason('');
                setRefundModalOpen(true);
              }}
            >
              Request Refund
            </Button>
          }
        />
        <DataTable
          tableId="fin-refunds-v2"
          data={refunds}
          columns={columns}
          searchPlaceholder="Search student, receipt, or reason..."
          searchAccessor={(r) => `${r.receiptNo} ${r.studentName} ${r.reason}`}
          exportFileName="refund-requests.csv"
        />

        <Dialog open={refundModalOpen} onClose={() => setRefundModalOpen(false)} title="Request Payment Refund">
          <div className="space-y-3.5">
            <FormField label="Original Successful Payment">
              <SelectField
                value={refundTxId}
                onChange={(e) => {
                  setRefundTxId(e.target.value);
                  const tx = eligiblePayments.find((x) => x.id === e.target.value);
                  if (tx) setRefundAmountRupees(String(Math.floor(tx.amountPaise / 100)));
                }}
              >
                {eligiblePayments.map((t) => (
                  <option key={t.id} value={t.id}>{t.receiptNo} · {t.studentName} ({formatINR(t.amountPaise)})</option>
                ))}
              </SelectField>
            </FormField>
            <FormField label="Refund Amount (INR ₹)" required>
              <TextInput type="number" value={refundAmountRupees} onChange={(e) => setRefundAmountRupees(e.target.value)} className="font-mono" />
            </FormField>
            <FormField label="Reason" required>
              <TextArea value={refundReason} onChange={(e) => setRefundReason(e.target.value)} rows={2} placeholder="State approved refund reason..." />
            </FormField>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="secondary" onClick={() => setRefundModalOpen(false)}>Cancel</Button>
              <Button
                variant="primary"
                onClick={() => {
                  const tx = eligiblePayments.find((x) => x.id === refundTxId);
                  const paise = rupeesToPaise(refundAmountRupees);
                  if (!tx || Number.isNaN(paise) || paise <= 0 || paise > tx.amountPaise) {
                    onNotify('Refund amount must be positive and cannot exceed the original payment.', 'error');
                    return;
                  }
                  if (!refundReason.trim()) {
                    onNotify('Provide a reason for the refund request.', 'error');
                    return;
                  }
                  onRequestRefund(tx, paise, refundReason.trim());
                  setRefundModalOpen(false);
                }}
              >
                Submit Refund Request
              </Button>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // =========================================================================
  // 4. STUDENT FEE LEDGER (/finance/transactions)
  // =========================================================================
  const txColumns: DataTableColumn<LedgerTransaction>[] = [
    {key: 'receipt', label: 'Receipt / Ref', minWidth: 155, render: (r) => <div><p className="font-mono font-semibold text-[12px]">{r.receiptNo}</p><p className="font-mono text-[10px] text-[var(--text-muted)] truncate max-w-[145px]">{r.transactionRef}</p></div>},
    {key: 'date', label: 'Date', minWidth: 100, render: (r) => <span className="font-mono text-[12px]">{r.paymentDate}</span>},
    {key: 'student', label: 'Student', minWidth: 165, render: (r) => <div><p className="font-medium">{r.studentName}</p><p className="font-mono text-[10px] text-[var(--text-muted)]">{r.admissionNo}</p></div>},
    {key: 'kind', label: 'Kind', minWidth: 90, render: (r) => <span className={r.kind === 'Payment' ? 'font-medium' : 'text-[var(--danger)] font-medium'}>{r.kind}</span>},
    {key: 'method', label: 'Method', minWidth: 105, render: (r) => r.method},
    {key: 'amount', label: 'Amount (INR)', minWidth: 120, align: 'right', render: (r) => <span className="font-mono font-semibold">{r.kind === 'Payment' ? '' : '-'}{formatINR(r.amountPaise, {showPaise: true})}</span>},
    {key: 'status', label: 'Status', minWidth: 105, render: (r) => <StatusText label={r.status} tone={r.status === 'Successful' ? 'success' : r.status === 'Pending' ? 'warning' : 'danger'} />},
    {
      key: 'actions',
      label: 'Actions',
      minWidth: 175,
      render: (r) => (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => setPreviewTx(r)}>Receipt</Button>
          {r.kind === 'Payment' && r.status === 'Successful' && (
            <Button
              size="sm"
              variant="ghost"
              icon={<RotateCcw className="w-3.5 h-3.5 text-[var(--danger)]" />}
              onClick={() => {
                setRevTarget(r);
                setRevReason('');
              }}
            >
              Reverse
            </Button>
          )}
        </div>
      ),
    },
  ];

  const filteredLedger =
    ledgerStudentFilter === 'all'
      ? scopedTransactions
      : scopedTransactions.filter((t) => t.studentId === ledgerStudentFilter);
  const selectedLedgerAssign =
    ledgerStudentFilter === 'all'
      ? null
      : assignments.find((a) => a.studentId === ledgerStudentFilter) ?? null;
  const selectedLedgerSummary = selectedLedgerAssign
    ? computeStudentLedgerSummary(selectedLedgerAssign, transactions, todayISO)
    : null;
  const successfulSum = filteredLedger
    .filter((t) => t.kind === 'Payment' && t.status === 'Successful')
    .reduce((acc, t) => acc + t.amountPaise, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Student Fee Ledger'}]}
        title="Student Fee Ledger"
        description="Immutable double-checked ledger. Completed transactions are never permanently deleted — adjustments use linked reversal records and activity logs."
        secondaryActions={<Button variant="secondary" icon={<History className="w-4 h-4" />} onClick={() => setLedgerTab(ledgerTab === 'ledger' ? 'activity' : 'ledger')}>{ledgerTab === 'ledger' ? 'Activity Logs' : 'Ledger Entries'}</Button>}
        primaryAction={<Button variant="primary" onClick={() => onNavigate('/finance/collection')}>Collect Payment</Button>}
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="w-full sm:w-[320px]">
          <SelectField
            value={ledgerStudentFilter}
            onChange={(e) => setLedgerStudentFilter(e.target.value)}
            aria-label="Filter student fee statement"
          >
            <option value="all">All Students (Institution Ledger)</option>
            {scopedAssignments.map((a) => (
              <option key={a.studentId} value={a.studentId}>
                {a.studentName} · {a.admissionNo} ({a.program})
              </option>
            ))}
          </SelectField>
        </div>
        {selectedLedgerAssign && selectedLedgerSummary && (
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--text-secondary)]">
            <span>Assessed: <strong className="font-mono text-[var(--text-primary)]">{formatINR(selectedLedgerSummary.netPayablePaise)}</strong></span>
            <span>Paid: <strong className="font-mono text-[var(--success)]">{formatINR(selectedLedgerSummary.effectivePaidPaise)}</strong></span>
            <span>Pending: <strong className="font-mono text-[var(--warning)]">{formatINR(selectedLedgerSummary.pendingPaise)}</strong></span>
            <span>Balance: <strong className="font-mono text-[var(--danger)]">{formatINR(selectedLedgerSummary.outstandingPaise)}</strong></span>
          </div>
        )}
      </div>

      <StatStrip
        items={[
          {label: 'Total Entries', value: String(filteredLedger.length)},
          {label: 'Successful Payments', value: formatINR(successfulSum), deltaTone: 'positive'},
          {label: 'Pending / Failed', value: String(filteredLedger.filter((t) => t.status === 'Pending' || t.status === 'Failed').length)},
          {label: 'Audit Log Events', value: String(activityLogs.length)},
        ]}
      />

      {ledgerTab === 'ledger' ? (
        <DataTable
          tableId="fin-ledger-v2"
          data={filteredLedger}
          columns={txColumns}
          searchPlaceholder="Search receipt, student, reference, or method..."
          searchAccessor={(r) => `${r.receiptNo} ${r.studentName} ${r.admissionNo} ${r.transactionRef} ${r.method} ${r.status}`}
          exportFileName="student-fee-ledger.csv"
        />
      ) : (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--border-default)] font-semibold text-[14px]">Immutable Activity Logs</div>
          <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
            {activityLogs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div>
                  <span className="font-semibold">{log.action}</span>
                  <span className="text-[var(--text-secondary)]"> · {log.actor} — {log.details}</span>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">{log.timestamp}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={Boolean(revTarget)} onClose={() => setRevTarget(null)} title={`Reverse Transaction · ${revTarget?.receiptNo ?? ''}`}>
        <div className="space-y-3.5 text-[13px]">
          <p className="text-[var(--text-secondary)]">
            Completed transactions are never deleted. This creates a linked <strong>Reversal</strong> record for <strong>{revTarget ? formatINR(revTarget.amountPaise) : ''}</strong> and restores the student balance automatically.
          </p>
          <FormField label="Reversal Reason" required>
            <TextArea value={revReason} onChange={(e) => setRevReason(e.target.value)} rows={2} placeholder="e.g. Cheque bounced / duplicate entry posted in error..." />
          </FormField>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <Button variant="secondary" onClick={() => setRevTarget(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!revTarget || !revReason.trim()) {
                  onNotify('Enter a reversal reason for the audit log.', 'error');
                  return;
                }
                onReverseTransaction(revTarget, revReason.trim());
                setRevTarget(null);
              }}
            >
              Post Reversal Record
            </Button>
          </div>
        </div>
      </Dialog>

      {receiptModal}
    </div>
  );
}
