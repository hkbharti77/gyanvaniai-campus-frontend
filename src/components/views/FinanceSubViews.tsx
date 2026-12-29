import {useMemo, useState} from 'react';
import {Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {CheckCircle2, CreditCard, Receipt} from 'lucide-react';
import {
  INITIAL_FEE_STRUCTURES,
  type ConcessionRecord,
  type RefundRecord,
} from '../../data/phase1Data';
import type {PaymentMethod, StudentRecord, ThemeMode, TransactionRecord} from '../../types';
import {formatCurrency} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, TextInput} from '../ui/FormControls';
import {Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface FinanceSubViewsProps {
  path: string;
  theme: ThemeMode;
  students: StudentRecord[];
  transactions: TransactionRecord[];
  concessions: ConcessionRecord[];
  onConcessionsChange: (next: ConcessionRecord[]) => void;
  refunds: RefundRecord[];
  onRefundsChange: (next: RefundRecord[]) => void;
  onRecordPayment: (txn: TransactionRecord) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const FEE_CATEGORIES = [
  {id: 'fc-1', name: 'Tuition Fee', code: 'TUI', frequency: 'Semester', taxRate: '0%', mandatory: 'Yes'},
  {id: 'fc-2', name: 'Laboratory Fee', code: 'LAB', frequency: 'Semester', taxRate: '0%', mandatory: 'Yes'},
  {id: 'fc-3', name: 'Library & Digital Access', code: 'LIB', frequency: 'Annual', taxRate: '0%', mandatory: 'Yes'},
  {id: 'fc-4', name: 'Examination Fee', code: 'EXM', frequency: 'Semester', taxRate: '0%', mandatory: 'Yes'},
  {id: 'fc-5', name: 'Hostel & Dining', code: 'HST', frequency: 'Semester', taxRate: '5%', mandatory: 'Optional'},
];

export function FinanceSubViews({
  path,
  theme,
  students,
  transactions,
  concessions,
  onConcessionsChange,
  refunds,
  onRefundsChange,
  onRecordPayment,
  onNavigate,
  onNotify,
}: FinanceSubViewsProps) {
  const [deskStudentId, setDeskStudentId] = useState(students[0]?.id ?? '');
  const [deskAmount, setDeskAmount] = useState('1500');
  const [deskMethod, setDeskMethod] = useState<PaymentMethod>('UPI');
  const [deskCategory, setDeskCategory] = useState<TransactionRecord['category']>('Tuition');

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const totals = useMemo(() => {
    const billed = students.reduce((s, a) => s + a.feeTotal, 0);
    const collected = students.reduce((s, a) => s + a.feePaid, 0);
    const overdue = students.filter((s) => s.feeStatus === 'Overdue').length;
    return {billed, collected, outstanding: Math.max(0, billed - collected), overdue};
  }, [students]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    transactions.filter((t) => t.status === 'Settled').forEach((t) => {
      map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
    });
    return Array.from(map.entries()).map(([category, amount]) => ({category, amount}));
  }, [transactions]);

  if (path === '/finance/dashboard' || path === '/finance/reports') {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Finance'}, {label: path === '/finance/reports' ? 'Financial Reports' : 'Finance Dashboard'}]}
          title={path === '/finance/reports' ? 'Financial Reports' : 'Finance Dashboard'}
          description="Monitor tuition billed, collections realized, overdue balances, and fee category distribution."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/finance/dues')}>View dues ({totals.overdue})</Button>}
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/finance/collection')}>Collect payment</Button>}
        />
        <StatStrip
          items={[
            {label: 'Total billed', value: formatCurrency(totals.billed)},
            {label: 'Total collected', value: formatCurrency(totals.collected), deltaTone: 'positive'},
            {label: 'Outstanding balance', value: formatCurrency(totals.outstanding), deltaTone: totals.outstanding > 0 ? 'negative' : 'neutral'},
            {label: 'Overdue accounts', value: String(totals.overdue)},
          ]}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-4">Settled Revenue by Fee Category</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis dataKey="category" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                <Bar dataKey="amount" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (path === '/finance/categories') {
    const columns: DataTableColumn<(typeof FEE_CATEGORIES)[number]>[] = [
      {key: 'code', label: 'Code', minWidth: 90, render: (r) => <span className="font-mono text-[12px]">{r.code}</span>},
      {key: 'name', label: 'Category', minWidth: 200, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'frequency', label: 'Billing Cycle', minWidth: 120, render: (r) => r.frequency},
      {key: 'taxRate', label: 'Tax', minWidth: 90, render: (r) => r.taxRate},
      {key: 'mandatory', label: 'Mandatory', minWidth: 100, render: (r) => r.mandatory},
    ];
    return (
      <div className="space-y-5">
        <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Categories'}]} title="Fee Categories" description="Standard ledger heads attached to program fee structures." />
        <DataTable tableId="fin-categories" data={FEE_CATEGORIES} columns={columns} searchPlaceholder="Search categories..." searchAccessor={(r) => `${r.code} ${r.name}`} exportFileName="fee-categories.csv" />
      </div>
    );
  }

  if (path === '/finance/structures') {
    const columns: DataTableColumn<(typeof INITIAL_FEE_STRUCTURES)[number]>[] = [
      {key: 'program', label: 'Program', minWidth: 210, render: (r) => <span className="font-medium">{r.program}</span>},
      {key: 'session', label: 'Session', minWidth: 100, render: (r) => r.session},
      {key: 'tuition', label: 'Tuition', align: 'right', minWidth: 100, render: (r) => formatCurrency(r.tuition)},
      {key: 'labFee', label: 'Lab', align: 'right', minWidth: 90, render: (r) => formatCurrency(r.labFee)},
      {key: 'libraryFee', label: 'Library', align: 'right', minWidth: 90, render: (r) => formatCurrency(r.libraryFee)},
      {key: 'total', label: 'Total', align: 'right', minWidth: 110, render: (r) => <span className="font-semibold">{formatCurrency(r.tuition + r.labFee + r.libraryFee + r.examFee)}</span>},
      {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone="success" />},
    ];
    return (
      <div className="space-y-5">
        <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Structures'}]} title="Fee Structures" description="Annual and semester tuition schedules configured per degree program." />
        <DataTable tableId="fin-structures" data={INITIAL_FEE_STRUCTURES} columns={columns} searchPlaceholder="Search program structures..." searchAccessor={(r) => r.program} exportFileName="fee-structures.csv" />
      </div>
    );
  }

  if (path === '/finance/assignments') {
    const columns: DataTableColumn<StudentRecord>[] = [
      {key: 'name', label: 'Student', minWidth: 180, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'program', label: 'Assigned Structure', minWidth: 190, render: (r) => r.program},
      {key: 'feeTotal', label: 'Total Due', align: 'right', minWidth: 110, render: (r) => formatCurrency(r.feeTotal)},
      {key: 'feePaid', label: 'Paid', align: 'right', minWidth: 110, render: (r) => formatCurrency(r.feePaid)},
      {key: 'feeStatus', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.feeStatus} tone={r.feeStatus === 'Paid' ? 'success' : r.feeStatus === 'Overdue' ? 'danger' : 'warning'} />},
    ];
    return (
      <div className="space-y-5">
        <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Assignment'}]} title="Fee Assignment" description="Verify which fee structure is currently billed to each enrolled student." />
        <DataTable tableId="fin-assignments" data={students} columns={columns} searchPlaceholder="Search students..." searchAccessor={(r) => `${r.name} ${r.program} ${r.rollNo}`} exportFileName="fee-assignments.csv" />
      </div>
    );
  }

  if (path === '/finance/collection') {
    const student = students.find((s) => s.id === deskStudentId) ?? students[0];
    const handleCollect = () => {
      const amount = Number(deskAmount);
      if (!student || !amount || amount <= 0) return;
      const txn: TransactionRecord = {
        id: `txn-${Date.now()}`,
        receiptNo: `RCP-2026-${Math.floor(4200 + Math.random() * 500)}`,
        studentId: student.id,
        studentName: student.name,
        campusId: student.campusId,
        category: deskCategory,
        amount,
        date: new Date().toISOString().slice(0, 10),
        method: deskMethod,
        status: 'Settled',
        reference: `${deskMethod.toUpperCase().slice(0, 4)}-${Date.now().toString().slice(-6)}`,
        session: '2026–27',
      };
      onRecordPayment(txn);
      onNotify(`Posted receipt ${txn.receiptNo} (${formatCurrency(amount)}) for ${student.name}.`);
    };

    return (
      <div className="space-y-5 max-w-2xl">
        <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Collection'}]} title="Fee Collection Desk" description="Accept counter or digital payments and immediately update student balances." />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-4">
          <FormField label="Select student">
            <select value={deskStudentId} onChange={(e) => setDeskStudentId(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.rollNo}) — Due {formatCurrency(Math.max(0, s.feeTotal - s.feePaid))}
                </option>
              ))}
            </select>
          </FormField>
          {student && (
            <div className="p-3.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between text-[13px]">
              <span>Outstanding balance for <strong>{student.name}</strong></span>
              <span className="font-mono font-semibold">{formatCurrency(Math.max(0, student.feeTotal - student.feePaid))}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Amount ($)"><TextInput type="number" value={deskAmount} onChange={(e) => setDeskAmount(e.target.value)} /></FormField>
            <FormField label="Category">
              <select value={deskCategory} onChange={(e) => setDeskCategory(e.target.value as TransactionRecord['category'])} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option>Tuition</option>
                <option>Lab Fee</option>
                <option>Hostel</option>
                <option>Library</option>
                <option>Exam Fee</option>
              </select>
            </FormField>
            <FormField label="Payment method">
              <select value={deskMethod} onChange={(e) => setDeskMethod(e.target.value as PaymentMethod)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option>UPI</option>
                <option>Card</option>
                <option>Bank Transfer</option>
                <option>Cash</option>
                <option>Scholarship</option>
              </select>
            </FormField>
          </div>
          <div className="pt-4 border-t border-[var(--border-subtle)] flex justify-end gap-2">
            <Button variant="secondary" onClick={() => onNavigate('/finance/transactions')}>View ledger</Button>
            <Button variant="primary" icon={<CreditCard className="w-4 h-4" />} onClick={handleCollect}>Record & issue receipt</Button>
          </div>
        </div>
      </div>
    );
  }

  if (path === '/finance/dues') {
    const dueStudents = students.filter((s) => s.feeTotal > s.feePaid);
    const columns: DataTableColumn<StudentRecord>[] = [
      {key: 'name', label: 'Student', minWidth: 180, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'program', label: 'Program', minWidth: 180, render: (r) => r.program},
      {key: 'balance', label: 'Balance Due', align: 'right', minWidth: 120, sortable: true, sortAccessor: (r) => r.feeTotal - r.feePaid, render: (r) => <span className="font-mono font-semibold text-[var(--danger)]">{formatCurrency(r.feeTotal - r.feePaid)}</span>},
      {key: 'feeStatus', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.feeStatus} tone={r.feeStatus === 'Overdue' ? 'danger' : 'warning'} />},
      {key: 'pay', label: 'Action', minWidth: 110, render: (r) => <Button size="sm" variant="secondary" onClick={() => {setDeskStudentId(r.id); onNavigate('/finance/collection');}}>Collect</Button>},
    ];
    return (
      <div className="space-y-5">
        <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Outstanding Fees'}]} title="Outstanding Fees" description="Accounts with pending or overdue fee installments." />
        <DataTable tableId="fin-dues" data={dueStudents} columns={columns} searchPlaceholder="Search overdue students..." searchAccessor={(r) => `${r.name} ${r.program} ${r.rollNo}`} exportFileName="outstanding-dues.csv" />
      </div>
    );
  }

  if (path === '/finance/concessions') {
    const columns: DataTableColumn<ConcessionRecord>[] = [
      {key: 'studentName', label: 'Student', minWidth: 170, render: (r) => <span className="font-medium">{r.studentName}</span>},
      {key: 'type', label: 'Concession Type', minWidth: 170, render: (r) => r.type},
      {key: 'percent', label: 'Waiver %', align: 'right', minWidth: 90, render: (r) => `${r.percent}%`},
      {key: 'amount', label: 'Amount', align: 'right', minWidth: 110, render: (r) => formatCurrency(r.amount)},
      {key: 'status', label: 'Status', minWidth: 130, render: (r) => <StatusText label={r.status} tone={r.status === 'Approved' ? 'success' : 'warning'} />},
      {
        key: 'act',
        label: 'Review',
        minWidth: 120,
        render: (r) =>
          r.status === 'Pending Review' ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />}
              onClick={() => {
                onConcessionsChange(concessions.map((c) => (c.id === r.id ? {...c, status: 'Approved'} : c)));
                onNotify(`Approved ${r.type} for ${r.studentName}.`);
              }}
            >
              Approve
            </Button>
          ) : (
            <span className="text-[12px] text-[var(--text-muted)]">Applied</span>
          ),
      },
    ];
    return (
      <div className="space-y-5">
        <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Concessions'}]} title="Concessions & Scholarships" description="Manage merit waivers, sibling discounts, and need-based financial aid." />
        <DataTable tableId="fin-concessions" data={concessions} columns={columns} searchPlaceholder="Search concessions..." searchAccessor={(r) => `${r.studentName} ${r.type}`} exportFileName="concessions.csv" />
      </div>
    );
  }

  if (path === '/finance/receipts') {
    return (
      <div className="space-y-5">
        <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Receipts'}]} title="Receipts" description="Issued payment vouchers ready for download or printing." />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {transactions.map((t) => (
            <div key={t.id} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[var(--primary)]" />
                  <span className="font-mono text-[12px] font-semibold">{t.receiptNo}</span>
                </div>
                <StatusText label={t.status} tone={t.status === 'Settled' ? 'success' : 'warning'} showIcon={false} />
              </div>
              <div>
                <p className="text-[14px] font-medium text-[var(--text-primary)]">{t.studentName}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{t.category} · {t.method} · {t.date}</p>
              </div>
              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                <span className="font-mono text-[15px] font-semibold tabular-nums">{formatCurrency(t.amount)}</span>
                <Button size="sm" variant="ghost" onClick={() => onNotify(`Downloaded ${t.receiptNo}.pdf`, 'info')}>Download</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // /finance/refunds
  const columns: DataTableColumn<RefundRecord>[] = [
    {key: 'receiptNo', label: 'Receipt', minWidth: 130, render: (r) => <span className="font-mono text-[12px]">{r.receiptNo}</span>},
    {key: 'studentName', label: 'Student', minWidth: 160, render: (r) => <span className="font-medium">{r.studentName}</span>},
    {key: 'amount', label: 'Amount', align: 'right', minWidth: 100, render: (r) => formatCurrency(r.amount)},
    {key: 'reason', label: 'Reason', minWidth: 220, render: (r) => r.reason},
    {key: 'status', label: 'Status', minWidth: 110, render: (r) => <StatusText label={r.status} tone={r.status === 'Processed' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'} />},
    {
      key: 'act',
      label: 'Action',
      minWidth: 130,
      render: (r) =>
        r.status === 'Pending' ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onRefundsChange(refunds.map((x) => (x.id === r.id ? {...x, status: 'Processed'} : x)));
              onNotify(`Processed refund of ${formatCurrency(r.amount)}.`);
            }}
          >
            Process
          </Button>
        ) : (
          <span className="text-[12px] text-[var(--text-muted)]">Closed</span>
        ),
    },
  ];
  return (
    <div className="space-y-5">
      <PageHeader breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Refunds'}]} title="Refunds" description="Approve deposit adjustments and cancelled add-on refund requests." />
      <DataTable tableId="fin-refunds" data={refunds} columns={columns} searchPlaceholder="Search refunds..." searchAccessor={(r) => `${r.studentName} ${r.receiptNo} ${r.reason}`} exportFileName="refunds.csv" />
    </div>
  );
}
