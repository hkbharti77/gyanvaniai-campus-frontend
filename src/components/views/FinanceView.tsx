import React, {useEffect, useMemo, useState} from 'react';
import {Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {Plus, Printer} from 'lucide-react';
import {CAMPUSES, REVENUE_TREND} from '../../data/seedData';
import type {CampusId, PaymentMethod, StudentRecord, ThemeMode, TransactionRecord} from '../../types';
import {formatCurrency, formatPercent} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {DateInput, FormField, SearchableSelect, TextInput} from '../ui/FormControls';
import {Button, Dialog, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

export function FinanceView({
  campusId,
  session,
  theme,
  students,
  transactions,
  onRecordPayment,
  onMarkSettled,
  preselectedStudentId,
  onPreselectHandled,
  onNotify,
}: {
  campusId: CampusId;
  session: string;
  theme: ThemeMode;
  students: StudentRecord[];
  transactions: TransactionRecord[];
  onRecordPayment: (txn: TransactionRecord) => void;
  onMarkSettled: (txnId: string) => void;
  preselectedStudentId?: string | null;
  onPreselectHandled?: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [receiptTxn, setReceiptTxn] = useState<TransactionRecord | null>(null);

  const [form, setForm] = useState({
    studentId: students[0]?.id ?? '',
    category: 'Tuition' as TransactionRecord['category'],
    amount: '',
    date: '2026-12-28',
    method: 'Bank Transfer' as PaymentMethod,
    reference: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedStudentId) {
      const stu = students.find((s) => s.id === preselectedStudentId);
      const due = stu ? Math.max(0, stu.feeTotal - stu.feePaid) : 0;
      setForm((prev) => ({
        ...prev,
        studentId: preselectedStudentId,
        amount: due > 0 ? String(due) : '',
      }));
      setDrawerOpen(true);
      onPreselectHandled?.();
    }
  }, [preselectedStudentId, students, onPreselectHandled]);

  const scopedTxns = useMemo(
    () => (campusId === 'all' ? transactions : transactions.filter((t) => t.campusId === campusId)),
    [transactions, campusId],
  );
  const scopedStudents = useMemo(
    () => (campusId === 'all' ? students : students.filter((s) => s.campusId === campusId)),
    [students, campusId],
  );

  const stats = useMemo(() => {
    const settled = scopedTxns
      .filter((t) => t.status === 'Settled')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalBilled = scopedStudents.reduce((sum, s) => sum + s.feeTotal, 0);
    const totalPaid = scopedStudents.reduce((sum, s) => sum + s.feePaid, 0);
    const overdue = scopedStudents
      .filter((s) => s.feeStatus === 'Overdue')
      .reduce((sum, s) => sum + Math.max(0, s.feeTotal - s.feePaid), 0);
    const rate = totalBilled > 0 ? (totalPaid / totalBilled) * 100 : 0;
    return {settled, outstanding: Math.max(0, totalBilled - totalPaid), overdue, rate};
  }, [scopedTxns, scopedStudents]);

  const handleCreatePayment = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === form.studentId);
    const amountNum = Number(form.amount);
    if (!stu) {
      setFormError('Select a valid student.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFormError('Enter a payment amount greater than zero.');
      return;
    }
    const nextTxn: TransactionRecord = {
      id: `txn-${Date.now()}`,
      receiptNo: `RCP-2026-${Math.floor(4200 + Math.random() * 5000)}`,
      studentId: stu.id,
      studentName: stu.name,
      campusId: stu.campusId,
      category: form.category,
      amount: Math.round(amountNum),
      date: form.date,
      method: form.method,
      status: 'Settled',
      reference: form.reference.trim() || `REF-${Date.now().toString().slice(-6)}`,
      session,
    };
    onRecordPayment(nextTxn);
    setDrawerOpen(false);
    setFormError(null);
    setForm({...form, amount: '', reference: ''});
    onNotify(`Posted ${formatCurrency(nextTxn.amount)} payment for ${stu.name}.`);
  };

  const columns: DataTableColumn<TransactionRecord>[] = [
    {
      key: 'receiptNo',
      label: 'Receipt',
      minWidth: 140,
      sortable: true,
      hideable: false,
      sortAccessor: (t) => t.receiptNo,
      csvAccessor: (t) => t.receiptNo,
      render: (t) => <span className="font-mono text-[12px] text-[var(--text-primary)]">{t.receiptNo}</span>,
    },
    {
      key: 'studentName',
      label: 'Student',
      minWidth: 180,
      sortable: true,
      sortAccessor: (t) => t.studentName,
      csvAccessor: (t) => t.studentName,
      render: (t) => <span className="font-medium text-[var(--text-primary)]">{t.studentName}</span>,
    },
    {
      key: 'category',
      label: 'Category',
      minWidth: 110,
      sortable: true,
      sortAccessor: (t) => t.category,
      csvAccessor: (t) => t.category,
      render: (t) => t.category,
    },
    {
      key: 'campusId',
      label: 'Campus',
      minWidth: 120,
      sortable: true,
      sortAccessor: (t) => t.campusId,
      csvAccessor: (t) => CAMPUSES.find((c) => c.id === t.campusId)?.name ?? t.campusId,
      render: (t) => CAMPUSES.find((c) => c.id === t.campusId)?.name ?? t.campusId,
    },
    {
      key: 'method',
      label: 'Method',
      minWidth: 120,
      sortable: true,
      sortAccessor: (t) => t.method,
      csvAccessor: (t) => t.method,
      render: (t) => <span className="text-[var(--text-secondary)]">{t.method}</span>,
    },
    {
      key: 'date',
      label: 'Date',
      minWidth: 115,
      sortable: true,
      sortAccessor: (t) => t.date,
      csvAccessor: (t) => t.date,
      render: (t) => <span className="font-mono text-[12px] text-[var(--text-secondary)]">{t.date}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      minWidth: 115,
      sortable: true,
      sortAccessor: (t) => t.status,
      csvAccessor: (t) => t.status,
      render: (t) => (
        <StatusText
          label={t.status}
          tone={
            t.status === 'Settled'
              ? 'success'
              : t.status === 'Failed'
                ? 'danger'
                : t.status === 'Pending'
                  ? 'warning'
                  : 'neutral'
          }
        />
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      minWidth: 110,
      sortable: true,
      sortAccessor: (t) => t.amount,
      csvAccessor: (t) => t.amount,
      render: (t) => <span className="font-mono tabular-nums font-medium">{formatCurrency(t.amount)}</span>,
    },
  ];

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Operations'}, {label: 'Finance Ledger'}]}
        title="Finance Ledger"
        description="Institutional fee collections, settlement status, overdue balances, and auditable payment receipts."
        primaryAction={
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setFormError(null);
              setDrawerOpen(true);
            }}
          >
            Record payment
          </Button>
        }
      />

      <StatStrip
        items={[
          {label: 'Total settled', value: formatCurrency(stats.settled), deltaTone: 'positive', meta: `Session ${session}`},
          {label: 'Outstanding balance', value: formatCurrency(stats.outstanding), meta: 'Unpaid tuition & fees'},
          {label: 'Overdue accounts', value: formatCurrency(stats.overdue), deltaTone: stats.overdue > 0 ? 'negative' : 'positive'},
          {label: 'Collection rate', value: formatPercent(stats.rate), meta: 'Paid vs total billed'},
        ]}
      />

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
        <div className="mb-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Monthly collection flow</h2>
          <p className="text-[12px] text-[var(--text-secondary)]">Settled revenue vs pending fee receivables (USD)</p>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={REVENUE_TREND} margin={{top: 4, right: 8, left: -8, bottom: 0}}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
              <YAxis
                tick={{fill: tickColor, fontSize: 12}}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: theme === 'dark' ? '#1E293B' : '#FFFFFF',
                  border: `1px solid ${gridColor}`,
                  borderRadius: '6px',
                  fontSize: '12px',
                  color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
                }}
                formatter={(val: unknown) => formatCurrency(Number(val ?? 0))}
              />
              <Bar dataKey="collected" name="Collected" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
              <Bar dataKey="pending" name="Pending" fill={theme === 'dark' ? '#334155' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <DataTable
        tableId="finance-ledger"
        data={scopedTxns}
        columns={columns}
        searchPlaceholder="Search receipt, student, or reference..."
        searchAccessor={(t) => `${t.receiptNo} ${t.studentName} ${t.reference} ${t.category}`}
        exportFileName="gyanvani-ledger.csv"
        onRowClick={(t) => setReceiptTxn(t)}
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: ['Settled', 'Pending', 'Failed', 'Refunded'].map((s) => ({value: s, label: s})),
            predicate: (t, v) => t.status === v,
          },
          {
            key: 'category',
            label: 'Category',
            options: ['Tuition', 'Hostel', 'Lab Fee', 'Library', 'Exam Fee'].map((c) => ({value: c, label: c})),
            predicate: (t, v) => t.category === v,
          },
          {
            key: 'method',
            label: 'Method',
            options: ['Bank Transfer', 'Card', 'UPI', 'Scholarship', 'Cash'].map((m) => ({value: m, label: m})),
            predicate: (t, v) => t.method === v,
          },
        ]}
        rowActions={[
          {label: 'View receipt', onClick: (t) => setReceiptTxn(t)},
          {
            label: 'Mark Settled',
            onClick: (t) => {
              onMarkSettled(t.id);
              onNotify(`Receipt ${t.receiptNo} marked Settled.`);
            },
          },
        ]}
      />

      {/* Record Payment Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Record fee payment"
        subtitle="Posts directly to the ledger and updates the student balance."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="pay-form">
              Post receipt
            </Button>
          </>
        }
      >
        <form id="pay-form" onSubmit={handleCreatePayment} className="space-y-4">
          {formError && (
            <p className="text-[12px] text-[var(--danger)]" role="alert">
              {formError}
            </p>
          )}
          <FormField label="Student" htmlFor="pay-student" required>
            <SearchableSelect
              id="pay-student"
              value={form.studentId}
              onChange={(val) => {
                const stu = students.find((s) => s.id === val);
                const due = stu ? Math.max(0, stu.feeTotal - stu.feePaid) : 0;
                setForm({...form, studentId: val, amount: due > 0 ? String(due) : form.amount});
              }}
              options={students.map((s) => ({
                value: s.id,
                label: s.name,
                sublabel: `${s.rollNo} · Due ${formatCurrency(Math.max(0, s.feeTotal - s.feePaid))}`,
              }))}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Category" htmlFor="pay-cat" required>
              <select
                id="pay-cat"
                value={form.category}
                onChange={(e) => setForm({...form, category: e.target.value as TransactionRecord['category']})}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {['Tuition', 'Hostel', 'Lab Fee', 'Library', 'Exam Fee'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Amount (USD)" htmlFor="pay-amount" required>
              <TextInput
                id="pay-amount"
                type="number"
                value={form.amount}
                onChange={(e) => setForm({...form, amount: e.target.value})}
                placeholder="2500"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Payment method" htmlFor="pay-method" required>
              <select
                id="pay-method"
                value={form.method}
                onChange={(e) => setForm({...form, method: e.target.value as PaymentMethod})}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)]"
              >
                {['Bank Transfer', 'Card', 'UPI', 'Scholarship', 'Cash'].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Payment date" htmlFor="pay-date" required>
              <DateInput
                id="pay-date"
                value={form.date}
                onChange={(e) => setForm({...form, date: e.target.value})}
              />
            </FormField>
          </div>

          <FormField label="Transaction reference" htmlFor="pay-ref" hint="UTR, card auth code, or scholarship ID">
            <TextInput
              id="pay-ref"
              value={form.reference}
              onChange={(e) => setForm({...form, reference: e.target.value})}
              placeholder="e.g. UTR90812344"
            />
          </FormField>
        </form>
      </Drawer>

      {/* Receipt Preview Dialog */}
      <Dialog
        open={Boolean(receiptTxn)}
        onClose={() => setReceiptTxn(null)}
        title={`Receipt ${receiptTxn?.receiptNo ?? ''}`}
        description="Official transaction summary"
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="secondary" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
              Print
            </Button>
            <Button variant="primary" onClick={() => setReceiptTxn(null)}>
              Done
            </Button>
          </>
        }
      >
        {receiptTxn && (
          <dl className="divide-y divide-[var(--border-subtle)] text-[13px]">
            {[
              ['Student', receiptTxn.studentName],
              ['Category', receiptTxn.category],
              ['Session', receiptTxn.session],
              ['Date', receiptTxn.date],
              ['Method', receiptTxn.method],
              ['Reference', receiptTxn.reference],
              ['Status', receiptTxn.status],
              ['Amount', formatCurrency(receiptTxn.amount)],
            ].map(([label, val]) => (
              <div key={label} className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">{label}</dt>
                <dd className="font-medium font-mono tabular-nums text-[var(--text-primary)]">{val}</dd>
              </div>
            ))}
          </dl>
        )}
      </Dialog>
    </div>
  );
}
