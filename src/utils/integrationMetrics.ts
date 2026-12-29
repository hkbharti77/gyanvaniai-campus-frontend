import type {OrgCampus} from '../types/academicOrg';
import type {AdmissionLead} from '../types/admissionCrm';
import type {ProcessedStudentResult} from '../types/exams';
import type {LedgerTransaction} from '../types/fees';
import type {OnlineApplication} from '../types/onlineAdmission';
import type {StudentRecord} from '../types';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthLabel(isoDate: string): string {
  const m = Number((isoDate || '').slice(5, 7));
  if (!Number.isFinite(m) || m < 1 || m > 12) return 'Other';
  return MONTH_NAMES[m - 1];
}

function monthKey(isoDate: string): string {
  const ym = (isoDate || '').slice(0, 7);
  return /^\d{4}-\d{2}$/.test(ym) ? ym : '9999-99';
}

export function buildAdmissionTrends(
  leads: AdmissionLead[],
  apps: OnlineApplication[],
): Array<{month: string; inquiries: number; applications: number; confirmed: number}> {
  const buckets = new Map<string, {label: string; inquiries: number; applications: number; confirmed: number}>();
  const ensure = (iso: string) => {
    const k = monthKey(iso);
    if (!buckets.has(k)) buckets.set(k, {label: monthLabel(iso), inquiries: 0, applications: 0, confirmed: 0});
    return buckets.get(k)!;
  };
  for (const l of leads) {
    const b = ensure(l.createdAt);
    b.inquiries += 1;
    if (l.stage === 'Admission Confirmed') b.confirmed += 1;
  }
  for (const a of apps) {
    const b = ensure(a.createdAt || a.submittedAt || '');
    b.applications += 1;
    if (a.status === 'Enrolled') b.confirmed += 1;
  }
  if (buckets.size === 0) return [{month: 'No Data', inquiries: 0, applications: 0, confirmed: 0}];
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => ({month: v.label, inquiries: v.inquiries, applications: v.applications, confirmed: v.confirmed}));
}

export function buildMonthlyFeeSeries(
  ledger: LedgerTransaction[],
  students: StudentRecord[],
): Array<{month: string; collected: number; pending: number}> {
  const buckets = new Map<string, {label: string; collectedPaise: number; pendingPaise: number}>();
  const ensure = (iso: string) => {
    const k = monthKey(iso);
    if (!buckets.has(k)) buckets.set(k, {label: monthLabel(iso), collectedPaise: 0, pendingPaise: 0});
    return buckets.get(k)!;
  };
  for (const tx of ledger) {
    const b = ensure(tx.paymentDate);
    if (tx.kind === 'Payment' && tx.status === 'Successful') {
      b.collectedPaise += tx.amountPaise;
    } else if (tx.kind === 'Payment' && tx.status === 'Pending') {
      b.pendingPaise += tx.amountPaise;
    } else if ((tx.kind === 'Reversal' || tx.kind === 'Refund') && tx.status === 'Successful') {
      b.collectedPaise = Math.max(0, b.collectedPaise - tx.amountPaise);
    }
  }
  const totalOutstanding = students.reduce((s, st) => s + Math.max(0, st.feeTotal - st.feePaid), 0);
  if (buckets.size === 0) {
    return [{month: 'Current', collected: 0, pending: totalOutstanding}];
  }
  const sorted = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => ({
      month: v.label,
      collected: Math.round(v.collectedPaise / 100),
      pending: Math.round(v.pendingPaise / 100),
    }));
  // Surface live student receivables on the latest month so pending reflects real dues
  sorted[sorted.length - 1].pending = Math.max(sorted[sorted.length - 1].pending, totalOutstanding);
  return sorted;
}

export function buildLiveConversionFunnel(
  leads: AdmissionLead[],
  apps: OnlineApplication[],
): Array<{stage: string; count: number}> {
  return [
    {stage: 'Total Leads', count: leads.length},
    {stage: 'Contacted+', count: leads.filter((l) => l.stage !== 'New Enquiry').length},
    {
      stage: 'Applied',
      count: Math.max(
        apps.length,
        leads.filter((l) => l.stage === 'Application Started' || l.stage === 'Application Submitted' || l.stage === 'Documents Verified' || l.stage === 'Admission Confirmed').length,
      ),
    },
    {
      stage: 'Confirmed',
      count: Math.max(
        apps.filter((a) => a.status === 'Enrolled').length,
        leads.filter((l) => l.stage === 'Admission Confirmed').length,
      ),
    },
  ];
}

export function buildCampusComparison(
  campuses: OrgCampus[],
  students: StudentRecord[],
): Array<{campus: string; students: number; attendance: number}> {
  return campuses.map((c) => {
    const code = c.code.toLowerCase();
    const matched = students.filter(
      (s) =>
        s.campusId === code ||
        (c.id.includes('main') && s.campusId === 'main') ||
        (c.id.includes('north') && s.campusId === 'north') ||
        (c.id.includes('science') && s.campusId === 'science'),
    );
    const avgAtt =
      matched.length === 0
        ? 0
        : Number((matched.reduce((acc, s) => acc + s.attendanceRate, 0) / matched.length).toFixed(1));
    return {
      campus: c.name.replace(/\s+Campus$/i, ''),
      students: matched.length,
      attendance: avgAtt,
    };
  });
}

export function buildDepartmentBenchmarks(
  students: StudentRecord[],
): Array<{department: string; students: number; attendance: number; avgGpa: number}> {
  const map = new Map<string, {count: number; attSum: number; gpaSum: number}>();
  for (const s of students) {
    const dept = s.department || 'General';
    const cur = map.get(dept) ?? {count: 0, attSum: 0, gpaSum: 0};
    cur.count += 1;
    cur.attSum += s.attendanceRate;
    cur.gpaSum += s.gpa;
    map.set(dept, cur);
  }
  return Array.from(map.entries())
    .map(([department, v]) => ({
      department,
      students: v.count,
      attendance: Number((v.attSum / v.count).toFixed(1)),
      avgGpa: Number((v.gpaSum / v.count).toFixed(2)),
    }))
    .sort((a, b) => b.students - a.students);
}

export function buildLiveGradeDistribution(
  examResults: ProcessedStudentResult[],
): Array<{grade: string; count: number}> {
  const counts = new Map<string, number>();
  for (const r of examResults) {
    for (const sub of r.subjects) {
      const g = sub.grade || '—';
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
  }
  const order = ['A+', 'A', 'B+', 'B', 'C', 'D', 'F', 'I', '—'];
  return order.filter((g) => (counts.get(g) ?? 0) > 0).map((grade) => ({grade, count: counts.get(grade) ?? 0}));
}
