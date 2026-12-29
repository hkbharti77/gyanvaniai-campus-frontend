import {useMemo, useState} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  Search,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import type {UserRole} from '../../config/routes';
import {CAMPUSES} from '../../data/seedData';
import type {CampusId, StudentRecord, ThemeMode} from '../../types';
import type {
  ConcessionScholarshipItem,
  FeeActivityLog,
  FeeAssignmentSnapshot,
  FeeBillingCycle,
  FeeCategoryItem,
  FeeComponentItem,
  FeeStructureItem,
  LateFeeMode,
  LedgerTransaction,
  RefundWorkflowItem,
} from '../../types/fees';
import {
  buildFeeDemandPdfBlob,
  buildFinanceExcelBlob,
  computeFinancialDashboardKpis,
  computePercentPaise,
  computeStudentLedgerSummary,
  createAssignmentSnapshotFromStructure,
  formatINR,
  rupeesToPaise,
  sumPaise,
} from '../../utils/feesLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Dialog, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface FeeManagementModuleProps {
  path: string;
  theme: ThemeMode;
  role: UserRole;
  campusId: CampusId;
  institutionName: string;
  students: StudentRecord[];
  categories: FeeCategoryItem[];
  onCategoriesChange: (next: FeeCategoryItem[]) => void;
  structures: FeeStructureItem[];
  onStructuresChange: (next: FeeStructureItem[]) => void;
  assignments: FeeAssignmentSnapshot[];
  onAssignmentsChange: (next: FeeAssignmentSnapshot[]) => void;
  concessions: ConcessionScholarshipItem[];
  onConcessionsChange: (next: ConcessionScholarshipItem[]) => void;
  transactions: LedgerTransaction[];
  refunds: RefundWorkflowItem[];
  activityLogs: FeeActivityLog[];
  onLogActivity: (entry: Omit<FeeActivityLog, 'id' | 'timestamp'>) => void;
  onStartCollection: (studentId: string) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const CHART_COLORS = ['#2563EB', '#4F46E5', '#16A34A', '#D97706', '#0891B2', '#7C3AED'];

export function FeeManagementModule({
  path,
  theme,
  role,
  campusId,
  institutionName,
  students,
  categories,
  onCategoriesChange,
  structures,
  onStructuresChange,
  assignments,
  onAssignmentsChange,
  concessions,
  onConcessionsChange,
  transactions,
  refunds,
  activityLogs,
  onLogActivity,
  onStartCollection,
  onNavigate,
  onNotify,
}: FeeManagementModuleProps) {
  const todayISO = new Date().toISOString().slice(0, 10);
  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    background: theme === 'dark' ? '#1E293B' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: 6,
    fontSize: 12,
  };

  // Campus-scoped views
  const scopedAssignments = useMemo(
    () => (campusId === 'all' ? assignments : assignments.filter((a) => a.campusId === campusId)),
    [assignments, campusId],
  );
  const scopedTransactions = useMemo(
    () => (campusId === 'all' ? transactions : transactions.filter((t) => t.campusId === campusId)),
    [transactions, campusId],
  );
  const scopedConcessions = useMemo(() => {
    const ids = new Set(scopedAssignments.map((a) => a.id));
    return campusId === 'all' ? concessions : concessions.filter((c) => ids.has(c.assignmentId));
  }, [concessions, scopedAssignments, campusId]);
  const scopedRefunds = useMemo(
    () => (campusId === 'all' ? refunds : refunds.filter((r) => r.campusId === campusId)),
    [refunds, campusId],
  );

  const kpis = useMemo(
    () =>
      computeFinancialDashboardKpis(
        scopedAssignments,
        scopedTransactions,
        scopedConcessions,
        scopedRefunds,
        todayISO,
      ),
    [scopedAssignments, scopedTransactions, scopedConcessions, scopedRefunds, todayISO],
  );

  const summaryMap = useMemo(() => {
    const m = new Map<string, ReturnType<typeof computeStudentLedgerSummary>>();
    for (const a of assignments) {
      m.set(a.id, computeStudentLedgerSummary(a, transactions, todayISO));
    }
    return m;
  }, [assignments, transactions, todayISO]);

  // --- Category modal state ---
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catCycle, setCatCycle] = useState<FeeBillingCycle>('Semester');
  const [catDesc, setCatDesc] = useState('');
  const [catRefundable, setCatRefundable] = useState(false);
  const [catMandatory, setCatMandatory] = useState(true);

  // --- Structure modal state ---
  const [strOpen, setStrOpen] = useState(false);
  const [editingStrId, setEditingStrId] = useState<string | null>(null);
  const [strName, setStrName] = useState('');
  const [strCode, setStrCode] = useState('');
  const [strCampus, setStrCampus] = useState<'main' | 'north' | 'science'>('main');
  const [strProgram, setStrProgram] = useState('B.Tech Computer Science');
  const [strSession, setStrSession] = useState('2026–27');
  const [strSemester, setStrSemester] = useState('Sem 5');
  const [strBatch, setStrBatch] = useState('2024–28 Batch');
  const [strInstallments, setStrInstallments] = useState('2');
  const [strEffective, setStrEffective] = useState(todayISO);
  const [strRefundable, setStrRefundable] = useState(false);
  const [strLateEnabled, setStrLateEnabled] = useState(true);
  const [strLateGrace, setStrLateGrace] = useState('7');
  const [strLateMode, setStrLateMode] = useState<LateFeeMode>('per_day');
  const [strLateValue, setStrLateValue] = useState('100');
  const [strLateCap, setStrLateCap] = useState('2500');
  const [strComponents, setStrComponents] = useState<
    Array<{id: string; categoryId: string; amountRupees: string; dueDate: string; refundable: boolean}>
  >([]);

  // --- Assignment modal state ---
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<'individual' | 'batch' | 'selected'>('individual');
  const [assignStructId, setAssignStructId] = useState(structures[0]?.id ?? '');
  const [assignStudentId, setAssignStudentId] = useState(students[0]?.id ?? '');
  const [assignBatchFilter, setAssignBatchFilter] = useState('All');
  const [assignSelectedIds, setAssignSelectedIds] = useState<string[]>([]);

  // --- Concession modal state ---
  const [conOpen, setConOpen] = useState(false);
  const [conAssignId, setConAssignId] = useState(assignments[0]?.id ?? '');
  const [conKind, setConKind] = useState<'Concession' | 'Scholarship'>('Scholarship');
  const [conTitle, setConTitle] = useState('');
  const [conMode, setConMode] = useState<'fixed' | 'percent'>('fixed');
  const [conValue, setConValue] = useState('5000');
  const [conReason, setConReason] = useState('');

  // --- Configure Installments / Late Fee modal ---
  const [cfgAssign, setCfgAssign] = useState<FeeAssignmentSnapshot | null>(null);
  const [cfgInstCount, setCfgInstCount] = useState('2');
  const [cfgLateEnabled, setCfgLateEnabled] = useState(true);
  const [cfgLateGrace, setCfgLateGrace] = useState('7');
  const [cfgLateValue, setCfgLateValue] = useState('100');
  const [cfgLateCap, setCfgLateCap] = useState('2500');

  const [duesSearch, setDuesSearch] = useState('');

  const campusNameFor = (id: string) => CAMPUSES.find((c) => c.id === id)?.name ?? 'Main Campus';

  const openNewStructure = () => {
    setEditingStrId(null);
    setStrName('');
    setStrCode(`FS-${Date.now().toString().slice(-4)}`);
    setStrCampus(campusId === 'all' ? 'main' : campusId);
    setStrProgram('B.Tech Computer Science');
    setStrSession('2026–27');
    setStrSemester('Sem 5');
    setStrBatch('2024–28 Batch');
    setStrInstallments('2');
    setStrEffective(todayISO);
    setStrRefundable(false);
    setStrLateEnabled(true);
    setStrLateGrace('7');
    setStrLateMode('per_day');
    setStrLateValue('100');
    setStrLateCap('2500');
    setStrComponents([
      {
        id: `tmp-${Date.now()}`,
        categoryId: categories.find((c) => c.code === 'TUI')?.id ?? categories[0]?.id ?? 'fc-tui',
        amountRupees: '55000',
        dueDate: '2027-01-15',
        refundable: false,
      },
    ]);
    setStrOpen(true);
  };

  const openEditStructure = (s: FeeStructureItem) => {
    setEditingStrId(s.id);
    setStrName(s.name);
    setStrCode(s.code);
    setStrCampus(s.campusId);
    setStrProgram(s.program);
    setStrSession(s.academicSession);
    setStrSemester(s.semester);
    setStrBatch(s.batch);
    setStrInstallments(String(s.installmentCount));
    setStrEffective(s.effectiveDate);
    setStrRefundable(s.refundable);
    setStrLateEnabled(s.lateFeeRule.enabled);
    setStrLateGrace(String(s.lateFeeRule.graceDays));
    setStrLateMode(s.lateFeeRule.mode);
    setStrLateValue(
      s.lateFeeRule.mode === 'percent'
        ? String(s.lateFeeRule.value / 100)
        : String(Math.floor(s.lateFeeRule.value / 100)),
    );
    setStrLateCap(String(Math.floor(s.lateFeeRule.capPaise / 100)));
    setStrComponents(
      s.components.map((c) => ({
        id: c.id,
        categoryId: c.categoryId,
        amountRupees: (c.amountPaise / 100).toFixed(c.amountPaise % 100 === 0 ? 0 : 2),
        dueDate: c.dueDate,
        refundable: c.refundable,
      })),
    );
    setStrOpen(true);
  };

  const handleSaveStructure = () => {
    if (!strName.trim() || !strCode.trim()) {
      onNotify('Structure name and code are required.', 'error');
      return;
    }
    const builtComponents: FeeComponentItem[] = [];
    for (const c of strComponents) {
      const paise = rupeesToPaise(c.amountRupees);
      if (Number.isNaN(paise) || paise <= 0) {
        onNotify('Every fee component must have a positive rupee amount.', 'error');
        return;
      }
      const cat = categories.find((x) => x.id === c.categoryId);
      builtComponents.push({
        id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        categoryId: c.categoryId,
        categoryName: cat?.name ?? 'Fee Component',
        amountPaise: paise,
        dueDate: c.dueDate || todayISO,
        refundable: c.refundable,
      });
    }
    if (builtComponents.length === 0) {
      onNotify('Add at least one fee component.', 'error');
      return;
    }
    const lateVal =
      strLateMode === 'percent'
        ? Math.round(Number(strLateValue || 0) * 100)
        : rupeesToPaise(strLateValue || '0');
    const lateCap = rupeesToPaise(strLateCap || '0');
    const existing = editingStrId ? structures.find((x) => x.id === editingStrId) : null;
    const saved: FeeStructureItem = {
      id: existing ? existing.id : `fs-${Date.now()}`,
      name: strName.trim(),
      code: strCode.trim().toUpperCase(),
      version: existing ? existing.version + 1 : 1,
      campusId: strCampus,
      program: strProgram,
      academicSession: strSession,
      semester: strSemester,
      batch: strBatch,
      components: builtComponents,
      installmentCount: Math.max(1, Math.min(12, Number(strInstallments) || 1)),
      lateFeeRule: {
        enabled: strLateEnabled,
        graceDays: Math.max(0, Number(strLateGrace) || 0),
        mode: strLateMode,
        value: Math.max(0, lateVal || 0),
        capPaise: Math.max(0, lateCap || 0),
      },
      refundable: strRefundable,
      effectiveDate: strEffective,
      status: existing?.status ?? 'Active',
      totalPaise: sumPaise(builtComponents.map((x) => x.amountPaise)),
      updatedAt: todayISO,
    };

    if (existing) {
      // Editing increments version; existing historical FeeAssignmentSnapshots stay UNTOUCHED!
      onStructuresChange(structures.map((x) => (x.id === existing.id ? saved : x)));
      onLogActivity({
        actor: role,
        action: 'Fee Structure Updated',
        entityType: 'Structure',
        entityId: saved.id,
        details: `Updated ${saved.name} to v${saved.version}. Prior student assignments remain preserved.`,
        amountPaise: saved.totalPaise,
      });
      onNotify(`Updated ${saved.name} (v${saved.version}). Historical assignments preserved.`);
    } else {
      onStructuresChange([saved, ...structures]);
      onLogActivity({
        actor: role,
        action: 'Fee Structure Created',
        entityType: 'Structure',
        entityId: saved.id,
        details: `Created ${saved.name} (${saved.code}) with ${saved.components.length} components.`,
        amountPaise: saved.totalPaise,
      });
      onNotify(`Created fee structure ${saved.name}.`);
    }
    setStrOpen(false);
  };

  const handleDuplicateStructure = (s: FeeStructureItem) => {
    const dup: FeeStructureItem = {
      ...s,
      id: `fs-${Date.now()}`,
      name: `${s.name} (Copy)`,
      code: `${s.code}-CP`,
      version: 1,
      components: s.components.map((c) => ({...c, id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`})),
      lateFeeRule: {...s.lateFeeRule},
      updatedAt: todayISO,
    };
    onStructuresChange([dup, ...structures]);
    onNotify(`Duplicated ${s.name}.`);
  };

  const handleCreateCategory = () => {
    if (!catName.trim() || !catCode.trim()) {
      onNotify('Category name and code are required.', 'error');
      return;
    }
    const upper = catCode.trim().toUpperCase();
    if (categories.some((c) => c.code === upper)) {
      onNotify(`Category code ${upper} already exists.`, 'error');
      return;
    }
    const created: FeeCategoryItem = {
      id: `fc-${Date.now()}`,
      code: upper,
      name: catName.trim(),
      description: catDesc.trim() || 'Custom institutional fee category.',
      billingCycle: catCycle,
      refundable: catRefundable,
      mandatory: catMandatory,
      isCustom: true,
      active: true,
    };
    onCategoriesChange([...categories, created]);
    onLogActivity({
      actor: role,
      action: 'Fee Category Created',
      entityType: 'Category',
      entityId: created.id,
      details: `Added custom category ${created.name} (${created.code}).`,
    });
    setCatOpen(false);
    setCatName('');
    setCatCode('');
    setCatDesc('');
    onNotify(`Added custom fee category: ${created.name}.`);
  };

  const handleAssignStructure = () => {
    const struct = structures.find((s) => s.id === assignStructId);
    if (!struct) {
      onNotify('Select a fee structure.', 'error');
      return;
    }
    let targets: StudentRecord[] = [];
    if (assignMode === 'individual') {
      const stu = students.find((s) => s.id === assignStudentId);
      if (stu) targets = [stu];
    } else if (assignMode === 'batch') {
      targets = students.filter((s) =>
        assignBatchFilter === 'All' ? true : s.program === assignBatchFilter,
      );
    } else {
      targets = students.filter((s) => assignSelectedIds.includes(s.id));
    }
    if (targets.length === 0) {
      onNotify('No students selected for assignment.', 'error');
      return;
    }

    const newSnapshots: FeeAssignmentSnapshot[] = [];
    let skipped = 0;
    for (const stu of targets) {
      const already = assignments.some(
        (a) => a.studentId === stu.id && a.structureId === struct.id && a.academicSession === struct.academicSession,
      );
      if (already) {
        skipped += 1;
        continue;
      }
      newSnapshots.push(
        createAssignmentSnapshotFromStructure(
          struct,
          {
            id: stu.id,
            name: stu.name,
            admissionNo: stu.admissionNo,
            rollNo: stu.rollNo,
            phone: stu.phone,
            campusId: stu.campusId,
            batch: struct.batch,
            semester: stu.semester,
          },
          todayISO,
        ),
      );
    }
    if (newSnapshots.length === 0) {
      onNotify('Selected students already have this fee structure assigned.', 'info');
      return;
    }
    onAssignmentsChange([...newSnapshots, ...assignments]);
    onLogActivity({
      actor: role,
      action: 'Fee Structure Assigned',
      entityType: 'Assignment',
      entityId: struct.id,
      details: `Assigned ${struct.name} (v${struct.version}) to ${newSnapshots.length} student(s)${skipped ? `, ${skipped} skipped` : ''}.`,
      amountPaise: struct.totalPaise * newSnapshots.length,
    });
    setAssignOpen(false);
    setAssignSelectedIds([]);
    onNotify(`Assigned ${struct.name} to ${newSnapshots.length} student(s).`);
  };

  const handleGenerateDemand = (a: FeeAssignmentSnapshot) => {
    const demandNo = a.demandNumber ?? `DMD-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const updated: FeeAssignmentSnapshot = {
      ...a,
      demandGenerated: true,
      demandNumber: demandNo,
      demandDate: todayISO,
    };
    onAssignmentsChange(assignments.map((x) => (x.id === a.id ? updated : x)));
    const summary = computeStudentLedgerSummary(updated, transactions, todayISO);
    const blob = buildFeeDemandPdfBlob({
      institutionName,
      campusName: campusNameFor(a.campusId),
      assignment: updated,
      summary,
    });
    triggerBlobDownload(blob, `${demandNo}-${a.rollNo}.pdf`);
    onLogActivity({
      actor: role,
      action: 'Fee Demand Generated',
      entityType: 'Demand',
      entityId: a.id,
      details: `Generated demand ${demandNo} for ${a.studentName}.`,
      amountPaise: summary.outstandingPaise,
    });
    onNotify(`Generated Fee Demand ${demandNo} (PDF downloaded).`);
  };

  const handleSaveConcession = () => {
    const target = assignments.find((a) => a.id === conAssignId);
    if (!target || !conTitle.trim()) {
      onNotify('Select a student assignment and enter a title.', 'error');
      return;
    }
    const amtPaise =
      conMode === 'percent'
        ? computePercentPaise(target.grossAmountPaise, Number(conValue) || 0)
        : rupeesToPaise(conValue);
    if (Number.isNaN(amtPaise) || amtPaise <= 0) {
      onNotify('Enter a valid positive concession amount or percentage.', 'error');
      return;
    }
    if (amtPaise > target.grossAmountPaise) {
      onNotify('Concession cannot exceed gross fee amount.', 'error');
      return;
    }
    const item: ConcessionScholarshipItem = {
      id: `cs-${Date.now()}`,
      assignmentId: target.id,
      studentId: target.studentId,
      studentName: target.studentName,
      kind: conKind,
      title: conTitle.trim(),
      mode: conMode,
      value: conMode === 'percent' ? Number(conValue) : amtPaise,
      amountPaise: amtPaise,
      reason: conReason.trim() || 'Institutional waiver review.',
      status: 'Pending',
      createdAt: todayISO,
    };
    onConcessionsChange([item, ...concessions]);
    onLogActivity({
      actor: role,
      action: `${conKind} Requested`,
      entityType: 'Concession',
      entityId: item.id,
      details: `${item.title} (${formatINR(item.amountPaise)}) requested for ${item.studentName}.`,
      amountPaise: item.amountPaise,
    });
    setConOpen(false);
    setConTitle('');
    setConReason('');
    onNotify(`Submitted ${conKind} request for ${target.studentName}.`);
  };

  const handleReviewConcession = (item: ConcessionScholarshipItem, decision: 'Approved' | 'Rejected') => {
    onConcessionsChange(
      concessions.map((c) =>
        c.id === item.id ? {...c, status: decision, approvedBy: role, approvedAt: todayISO} : c,
      ),
    );
    if (decision === 'Approved') {
      onAssignmentsChange(
        assignments.map((a) =>
          a.id === item.assignmentId
            ? {
                ...a,
                concessionPaise:
                  item.kind === 'Concession' ? a.concessionPaise + item.amountPaise : a.concessionPaise,
                scholarshipPaise:
                  item.kind === 'Scholarship' ? a.scholarshipPaise + item.amountPaise : a.scholarshipPaise,
              }
            : a,
        ),
      );
    }
    onLogActivity({
      actor: role,
      action: `${item.kind} ${decision}`,
      entityType: 'Concession',
      entityId: item.id,
      details: `${decision} ${item.title} for ${item.studentName}.`,
      amountPaise: item.amountPaise,
    });
    onNotify(`${decision} ${item.kind} for ${item.studentName}.`, decision === 'Approved' ? 'success' : 'info');
  };

  const handleSaveAssignConfig = () => {
    if (!cfgAssign) return;
    onAssignmentsChange(
      assignments.map((a) =>
        a.id === cfgAssign.id
          ? {
              ...a,
              installmentCount: Math.max(1, Math.min(12, Number(cfgInstCount) || 1)),
              lateFeeRule: {
                ...a.lateFeeRule,
                enabled: cfgLateEnabled,
                graceDays: Math.max(0, Number(cfgLateGrace) || 0),
                value: Math.max(0, rupeesToPaise(cfgLateValue || '0')),
                capPaise: Math.max(0, rupeesToPaise(cfgLateCap || '0')),
              },
            }
          : a,
      ),
    );
    setCfgAssign(null);
    onNotify(`Updated installments & late fee rules for ${cfgAssign.studentName}.`);
  };

  // =========================================================================
  // 1. FINANCIAL DASHBOARD (/finance/dashboard)
  // =========================================================================
  if (path === '/finance/dashboard') {
    const byProgram = Array.from(
      scopedAssignments.reduce((acc, a) => {
        const s = summaryMap.get(a.id);
        const cur = acc.get(a.program) ?? {collected: 0, outstanding: 0};
        cur.collected += Math.round((s?.effectivePaidPaise ?? 0) / 100);
        cur.outstanding += Math.round((s?.outstandingPaise ?? 0) / 100);
        acc.set(a.program, cur);
        return acc;
      }, new Map<string, {collected: number; outstanding: number}>()),
    ).map(([program, vals]) => ({
      program: program.split(' ').slice(0, 2).join(' '),
      ...vals,
    }));

    const byMethod = Array.from(
      scopedTransactions
        .filter((t) => t.kind === 'Payment' && t.status === 'Successful')
        .reduce((acc, t) => {
          acc.set(t.method, (acc.get(t.method) ?? 0) + Math.round(t.amountPaise / 100));
          return acc;
        }, new Map<string, number>()),
    ).map(([name, value]) => ({name, value}));

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance'}, {label: 'Financial Dashboard'}]}
          title="Financial Dashboard"
          description="Real-time fee assessments, collections, concessions, refunds, and overdue balances computed in exact integer paise (INR)."
          secondaryActions={
            <>
              <Button variant="secondary" onClick={() => onNavigate('/finance/dues')}>
                Outstanding Dues
              </Button>
              <Button variant="secondary" onClick={() => onNavigate('/finance/reports')}>
                Reports
              </Button>
            </>
          }
          primaryAction={
            <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => onNavigate('/finance/collection')}>
              Collect Payment
            </Button>
          }
        />

        <StatStrip
          items={[
            {label: 'Total Assessed Fees', value: formatINR(kpis.totalAssessedPaise)},
            {label: 'Total Collected', value: formatINR(kpis.totalCollectedPaise), deltaTone: 'positive'},
            {label: 'Outstanding Amount', value: formatINR(kpis.outstandingPaise), deltaTone: kpis.outstandingPaise > 0 ? 'negative' : 'neutral'},
            {label: 'Overdue Amount', value: formatINR(kpis.overduePaise), deltaTone: kpis.overduePaise > 0 ? 'negative' : 'neutral'},
          ]}
        />
        <StatStrip
          items={[
            {label: "Today's Collection", value: formatINR(kpis.todayCollectionPaise)},
            {label: 'Total Concessions', value: formatINR(kpis.totalConcessionsPaise)},
            {label: 'Total Refunds', value: formatINR(kpis.totalRefundsPaise)},
            {label: 'Collection Percentage', value: `${kpis.collectionPercent.toFixed(1)}%`, deltaTone: kpis.collectionPercent >= 70 ? 'positive' : 'neutral'},
          ]}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[14px] font-semibold mb-4">Collected vs Outstanding by Program (₹)</h2>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byProgram}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="program" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => `₹${Number(v ?? 0).toLocaleString('en-IN')}`} />
                  <Bar dataKey="collected" name="Collected" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outstanding" name="Outstanding" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[14px] font-semibold mb-4">Payment Method Mix</h2>
            <div className="h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byMethod.length ? byMethod : [{name: 'None', value: 1}]} dataKey="value" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={3}>
                    {(byMethod.length ? byMethod : [{name: 'None', value: 1}]).map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => `₹${Number(v ?? 0).toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)] mt-2">
              {byMethod.map((m, i) => (
                <span key={m.name} className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{backgroundColor: CHART_COLORS[i % CHART_COLORS.length]}} />
                  {m.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Recent Financial Activity Log</h2>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('/finance/transactions')}>
              Open Full Ledger
            </Button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-[12px]">
            {activityLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="px-5 py-2.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="font-medium text-[var(--text-primary)]">{log.action}</span>
                  <span className="text-[var(--text-secondary)]"> — {log.details}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                  {log.amountPaise ? <span className="text-[var(--text-primary)]">{formatINR(log.amountPaise)}</span> : null}
                  <span>{log.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. FEE CATEGORIES (/finance/categories)
  // =========================================================================
  if (path === '/finance/categories') {
    const columns: DataTableColumn<FeeCategoryItem>[] = [
      {key: 'code', label: 'Code', minWidth: 85, render: (r) => <span className="font-mono text-[12px] font-semibold">{r.code}</span>},
      {key: 'name', label: 'Category Name', minWidth: 190, render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-[11px] text-[var(--text-muted)]">{r.description}</p></div>},
      {key: 'cycle', label: 'Cycle', minWidth: 100, render: (r) => r.billingCycle},
      {key: 'refundable', label: 'Refundable', minWidth: 100, render: (r) => (r.refundable ? 'Yes' : 'No')},
      {key: 'mandatory', label: 'Mandatory', minWidth: 100, render: (r) => (r.mandatory ? 'Mandatory' : 'Optional')},
      {key: 'origin', label: 'Type', minWidth: 95, render: (r) => (r.isCustom ? 'Custom' : 'Standard')},
      {
        key: 'status',
        label: 'Status',
        minWidth: 100,
        render: (r) => <StatusText label={r.active ? 'Active' : 'Disabled'} tone={r.active ? 'success' : 'neutral'} />,
      },
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 110,
        render: (r) => (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onCategoriesChange(categories.map((c) => (c.id === r.id ? {...c, active: !c.active} : c)))}
          >
            {r.active ? 'Disable' : 'Enable'}
          </Button>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Categories'}]}
          title="Fee Categories"
          description="10 standard institutional fee heads plus administrator-defined custom categories."
          primaryAction={
            <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setCatOpen(true)}>
              Add Custom Category
            </Button>
          }
        />
        <DataTable
          tableId="fin-categories-v2"
          data={categories}
          columns={columns}
          searchPlaceholder="Search category name or code..."
          searchAccessor={(r) => `${r.code} ${r.name} ${r.description}`}
          exportFileName="fee-categories.csv"
        />

        <Dialog open={catOpen} onClose={() => setCatOpen(false)} title="Create Custom Fee Category">
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Category Name" required>
                <TextInput value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. Placement Training Fee" />
              </FormField>
              <FormField label="Code" required>
                <TextInput value={catCode} onChange={(e) => setCatCode(e.target.value)} placeholder="e.g. PLT" className="font-mono uppercase" />
              </FormField>
            </div>
            <FormField label="Billing Cycle">
              <SelectField value={catCycle} onChange={(e) => setCatCycle(e.target.value as FeeBillingCycle)}>
                <option value="One-time">One-time</option>
                <option value="Semester">Semester</option>
                <option value="Annual">Annual</option>
                <option value="Monthly">Monthly</option>
              </SelectField>
            </FormField>
            <FormField label="Description">
              <TextArea value={catDesc} onChange={(e) => setCatDesc(e.target.value)} rows={2} placeholder="Brief purpose of this ledger head..." />
            </FormField>
            <div className="flex items-center gap-6 text-[13px]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={catRefundable} onChange={(e) => setCatRefundable(e.target.checked)} />
                Refundable
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={catMandatory} onChange={(e) => setCatMandatory(e.target.checked)} />
                Mandatory
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="secondary" onClick={() => setCatOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleCreateCategory}>Create Category</Button>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // =========================================================================
  // 3. FEE STRUCTURES (/finance/structures)
  // =========================================================================
  if (path === '/finance/structures') {
    const columns: DataTableColumn<FeeStructureItem>[] = [
      {key: 'code', label: 'Code / Ver', minWidth: 120, render: (r) => <div><p className="font-mono text-[12px] font-semibold">{r.code}</p><p className="font-mono text-[10px] text-[var(--text-muted)]">v{r.version}</p></div>},
      {key: 'name', label: 'Structure', minWidth: 210, render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-[11px] text-[var(--text-muted)]">{r.program} · {r.batch} · {r.semester}</p></div>},
      {key: 'campus', label: 'Campus', minWidth: 115, render: (r) => campusNameFor(r.campusId)},
      {key: 'components', label: 'Components', minWidth: 95, render: (r) => `${r.components.length} heads`},
      {key: 'installments', label: 'Installments', minWidth: 100, render: (r) => `${r.installmentCount} split`},
      {key: 'total', label: 'Total (INR)', minWidth: 120, align: 'right', render: (r) => <span className="font-mono font-semibold">{formatINR(r.totalPaise)}</span>},
      {key: 'status', label: 'Status', minWidth: 95, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : 'neutral'} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 190,
        render: (r) => (
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEditStructure(r)}>Edit</Button>
            <Button size="sm" variant="ghost" icon={<Copy className="w-3.5 h-3.5" />} onClick={() => handleDuplicateStructure(r)}>Duplicate</Button>
          </div>
        ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Structures'}]}
          title="Fee Structures"
          description="Configure multi-component schedules, due dates, installments, and late fee rules. Editing creates a new version and preserves all historical student assignments."
          secondaryActions={<Button variant="secondary" icon={<Users className="w-4 h-4" />} onClick={() => onNavigate('/finance/assignments')}>Assign Students</Button>}
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openNewStructure}>Create Structure</Button>}
        />

        <DataTable
          tableId="fin-structures-v2"
          data={structures}
          columns={columns}
          searchPlaceholder="Search structure name, program, or batch..."
          searchAccessor={(r) => `${r.code} ${r.name} ${r.program} ${r.batch}`}
          exportFileName="fee-structures.csv"
        />

        <Dialog open={strOpen} onClose={() => setStrOpen(false)} title={editingStrId ? 'Edit Fee Structure (New Version)' : 'Create Fee Structure'} maxWidthClass="max-w-3xl">
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1 gv-scroll">
            {editingStrId && (
              <div className="bg-[#EFF6FF] dark:bg-[#2563EB]/15 border border-[#BFDBFE] dark:border-[#2563EB]/30 rounded px-3 py-2 text-[12px] text-[#1D4ED8] dark:text-[#60A5FA]">
                Saving increments this structure version. Existing student fee assignments keep their immutable historical snapshot.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Structure Name" required>
                <TextInput value={strName} onChange={(e) => setStrName(e.target.value)} placeholder="B.Tech CSE Sem 5" />
              </FormField>
              <FormField label="Code" required>
                <TextInput value={strCode} onChange={(e) => setStrCode(e.target.value)} className="font-mono uppercase" />
              </FormField>
              <FormField label="Campus">
                <SelectField value={strCampus} onChange={(e) => setStrCampus(e.target.value as 'main' | 'north' | 'science')}>
                  {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </SelectField>
              </FormField>
              <FormField label="Program">
                <TextInput value={strProgram} onChange={(e) => setStrProgram(e.target.value)} />
              </FormField>
              <FormField label="Academic Session">
                <TextInput value={strSession} onChange={(e) => setStrSession(e.target.value)} />
              </FormField>
              <FormField label="Semester">
                <TextInput value={strSemester} onChange={(e) => setStrSemester(e.target.value)} />
              </FormField>
              <FormField label="Applicable Batch">
                <TextInput value={strBatch} onChange={(e) => setStrBatch(e.target.value)} />
              </FormField>
              <FormField label="Installments">
                <TextInput type="number" min={1} max={12} value={strInstallments} onChange={(e) => setStrInstallments(e.target.value)} />
              </FormField>
              <FormField label="Effective Date">
                <TextInput type="date" value={strEffective} onChange={(e) => setStrEffective(e.target.value)} />
              </FormField>
            </div>

            <div className="border border-[var(--border-default)] rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[12px] font-semibold">Fee Components (INR)</h4>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() =>
                    setStrComponents([
                      ...strComponents,
                      {id: `tmp-${Date.now()}`, categoryId: categories[0]?.id ?? 'fc-tui', amountRupees: '2500', dueDate: '2027-01-15', refundable: false},
                    ])
                  }
                >
                  Add Component
                </Button>
              </div>
              {strComponents.map((cmp, idx) => (
                <div key={cmp.id} className="grid grid-cols-1 sm:grid-cols-[1fr_120px_145px_85px_36px] gap-2 items-center">
                  <SelectField
                    value={cmp.categoryId}
                    onChange={(e) => setStrComponents(strComponents.map((x, i) => (i === idx ? {...x, categoryId: e.target.value} : x)))}
                  >
                    {categories.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </SelectField>
                  <TextInput
                    type="number"
                    placeholder="Amount ₹"
                    value={cmp.amountRupees}
                    onChange={(e) => setStrComponents(strComponents.map((x, i) => (i === idx ? {...x, amountRupees: e.target.value} : x)))}
                    className="font-mono"
                  />
                  <TextInput
                    type="date"
                    value={cmp.dueDate}
                    onChange={(e) => setStrComponents(strComponents.map((x, i) => (i === idx ? {...x, dueDate: e.target.value} : x)))}
                  />
                  <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cmp.refundable}
                      onChange={(e) => setStrComponents(strComponents.map((x, i) => (i === idx ? {...x, refundable: e.target.checked} : x)))}
                    />
                    Refund
                  </label>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />}
                    onClick={() => setStrComponents(strComponents.filter((_, i) => i !== idx))}
                    aria-label="Remove component"
                  />
                </div>
              ))}
              <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between text-[12px] font-semibold">
                <span>Computed Total (Integer Paise Exact)</span>
                <span className="font-mono">
                  {formatINR(sumPaise(strComponents.map((c) => rupeesToPaise(c.amountRupees) || 0)))}
                </span>
              </div>
            </div>

            <div className="border border-[var(--border-default)] rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={strLateEnabled} onChange={(e) => setStrLateEnabled(e.target.checked)} />
                  Enable Late Fee Rule
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={strRefundable} onChange={(e) => setStrRefundable(e.target.checked)} />
                  Structure Refundable
                </label>
              </div>
              {strLateEnabled && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <FormField label="Grace Days">
                    <TextInput type="number" value={strLateGrace} onChange={(e) => setStrLateGrace(e.target.value)} />
                  </FormField>
                  <FormField label="Mode">
                    <SelectField value={strLateMode} onChange={(e) => setStrLateMode(e.target.value as LateFeeMode)}>
                      <option value="per_day">₹ / Day</option>
                      <option value="fixed">Fixed ₹</option>
                      <option value="percent">% of Overdue</option>
                    </SelectField>
                  </FormField>
                  <FormField label={strLateMode === 'percent' ? 'Rate (%)' : 'Amount (₹)'}>
                    <TextInput value={strLateValue} onChange={(e) => setStrLateValue(e.target.value)} className="font-mono" />
                  </FormField>
                  <FormField label="Cap (₹)">
                    <TextInput value={strLateCap} onChange={(e) => setStrLateCap(e.target.value)} className="font-mono" />
                  </FormField>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <Button variant="secondary" onClick={() => setStrOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleSaveStructure}>Save Fee Structure</Button>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // =========================================================================
  // 4. FEE ASSIGNMENT (/finance/assignments)
  // =========================================================================
  if (path === '/finance/assignments') {
    const columns: DataTableColumn<FeeAssignmentSnapshot>[] = [
      {key: 'student', label: 'Student', minWidth: 185, render: (r) => <div><p className="font-medium">{r.studentName}</p><p className="font-mono text-[11px] text-[var(--text-muted)]">{r.admissionNo} · {r.rollNo}</p></div>},
      {key: 'structure', label: 'Assigned Snapshot', minWidth: 205, render: (r) => <div><p className="text-[12px] font-medium">{r.structureName}</p><p className="font-mono text-[10px] text-[var(--text-muted)]">v{r.structureVersion} · {r.installmentCount} installments</p></div>},
      {key: 'gross', label: 'Gross', minWidth: 105, align: 'right', render: (r) => <span className="font-mono">{formatINR(r.grossAmountPaise)}</span>},
      {key: 'concession', label: 'Waivers', minWidth: 100, align: 'right', render: (r) => <span className="font-mono text-[var(--success)]">{formatINR(r.concessionPaise + r.scholarshipPaise)}</span>},
      {key: 'net', label: 'Balance', minWidth: 110, align: 'right', render: (r) => <span className="font-mono font-semibold">{formatINR(summaryMap.get(r.id)?.outstandingPaise ?? 0)}</span>},
      {key: 'demand', label: 'Demand', minWidth: 115, render: (r) => <StatusText label={r.demandGenerated ? r.demandNumber ?? 'Issued' : 'Pending'} tone={r.demandGenerated ? 'success' : 'neutral'} showIcon={false} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 210,
        render: (r) => (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setCfgAssign(r);
                setCfgInstCount(String(r.installmentCount));
                setCfgLateEnabled(r.lateFeeRule.enabled);
                setCfgLateGrace(String(r.lateFeeRule.graceDays));
                setCfgLateValue(String(Math.floor(r.lateFeeRule.value / 100)));
                setCfgLateCap(String(Math.floor(r.lateFeeRule.capPaise / 100)));
              }}
            >
              Rules
            </Button>
            <Button size="sm" variant="secondary" icon={<FileText className="w-3.5 h-3.5" />} onClick={() => handleGenerateDemand(r)}>
              Demand PDF
            </Button>
          </div>
        ),
      },
    ];

    const programOptions = Array.from(new Set(students.map((s) => s.program)));

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Fee Assignment'}]}
          title="Fee Assignment"
          description="Assign structures to individual students, entire batches, or selected cohorts. Every assignment stores an immutable snapshot."
          secondaryActions={<Button variant="secondary" icon={<Award className="w-4 h-4" />} onClick={() => onNavigate('/finance/concessions')}>Apply Concession</Button>}
          primaryAction={<Button variant="primary" icon={<Layers className="w-4 h-4" />} onClick={() => setAssignOpen(true)}>Assign Structure</Button>}
        />

        <DataTable
          tableId="fin-assignments-v2"
          data={scopedAssignments}
          columns={columns}
          searchPlaceholder="Search student, admission no, or structure..."
          searchAccessor={(r) => `${r.studentName} ${r.admissionNo} ${r.rollNo} ${r.structureName}`}
          exportFileName="fee-assignments.csv"
        />

        <Dialog open={assignOpen} onClose={() => setAssignOpen(false)} title="Assign Fee Structure" maxWidthClass="max-w-xl">
          <div className="space-y-3.5">
            <FormField label="Fee Structure">
              <SelectField value={assignStructId} onChange={(e) => setAssignStructId(e.target.value)}>
                {structures.filter((s) => s.status === 'Active').map((s) => (
                  <option key={s.id} value={s.id}>{s.name} (v{s.version}) — {formatINR(s.totalPaise)}</option>
                ))}
              </SelectField>
            </FormField>
            <div className="flex gap-2">
              {(['individual', 'batch', 'selected'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setAssignMode(mode)}
                  className={`flex-1 py-2 px-3 rounded border text-[12px] font-medium capitalize ${
                    assignMode === mode
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)]'
                  }`}
                >
                  {mode === 'individual' ? 'Individual Student' : mode === 'batch' ? 'Entire Batch' : 'Selected Students'}
                </button>
              ))}
            </div>
            {assignMode === 'individual' && (
              <FormField label="Student">
                <SelectField value={assignStudentId} onChange={(e) => setAssignStudentId(e.target.value)}>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.rollNo})</option>)}
                </SelectField>
              </FormField>
            )}
            {assignMode === 'batch' && (
              <FormField label="Program Cohort">
                <SelectField value={assignBatchFilter} onChange={(e) => setAssignBatchFilter(e.target.value)}>
                  <option value="All">All Active Students ({students.length})</option>
                  {programOptions.map((p) => <option key={p} value={p}>{p}</option>)}
                </SelectField>
              </FormField>
            )}
            {assignMode === 'selected' && (
              <div className="max-h-48 overflow-y-auto border border-[var(--border-default)] rounded p-2 space-y-1">
                {students.map((s) => {
                  const checked = assignSelectedIds.includes(s.id);
                  return (
                    <label key={s.id} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[var(--bg-hover)] text-[12px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setAssignSelectedIds(
                            e.target.checked
                              ? [...assignSelectedIds, s.id]
                              : assignSelectedIds.filter((id) => id !== s.id),
                          )
                        }
                      />
                      <span className="font-medium">{s.name}</span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">{s.rollNo}</span>
                    </label>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleAssignStructure}>Create Assignment Snapshot</Button>
            </div>
          </div>
        </Dialog>

        <Dialog open={Boolean(cfgAssign)} onClose={() => setCfgAssign(null)} title={`Configure Rules · ${cfgAssign?.studentName ?? ''}`}>
          <div className="space-y-3.5">
            <FormField label="Number of Installments">
              <TextInput type="number" min={1} max={12} value={cfgInstCount} onChange={(e) => setCfgInstCount(e.target.value)} />
            </FormField>
            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input type="checkbox" checked={cfgLateEnabled} onChange={(e) => setCfgLateEnabled(e.target.checked)} />
              Apply Late Fee after grace period
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <FormField label="Grace Days"><TextInput type="number" value={cfgLateGrace} onChange={(e) => setCfgLateGrace(e.target.value)} /></FormField>
              <FormField label="Rate (₹)"><TextInput type="number" value={cfgLateValue} onChange={(e) => setCfgLateValue(e.target.value)} /></FormField>
              <FormField label="Cap (₹)"><TextInput type="number" value={cfgLateCap} onChange={(e) => setCfgLateCap(e.target.value)} /></FormField>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="secondary" onClick={() => setCfgAssign(null)}>Cancel</Button>
              <Button variant="primary" onClick={handleSaveAssignConfig}>Save Rules</Button>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // =========================================================================
  // 5. OUTSTANDING FEES (/finance/dues)
  // =========================================================================
  if (path === '/finance/dues') {
    const dueRows = scopedAssignments
      .map((a) => ({assignment: a, summary: summaryMap.get(a.id)!}))
      .filter((r) => r.summary && r.summary.outstandingPaise > 0)
      .filter((r) =>
        `${r.assignment.studentName} ${r.assignment.admissionNo} ${r.assignment.rollNo} ${r.assignment.mobile}`
          .toLowerCase()
          .includes(duesSearch.trim().toLowerCase()),
      );

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Outstanding Fees'}]}
          title="Outstanding Fees"
          description="Student accounts with pending or overdue fee installments, including computed late fees."
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/finance/collection')}>Collect Payment</Button>}
        />
        <StatStrip
          items={[
            {label: 'Accounts with Balance', value: String(dueRows.length)},
            {label: 'Total Outstanding', value: formatINR(kpis.outstandingPaise), deltaTone: 'negative'},
            {label: 'Overdue Portion', value: formatINR(kpis.overduePaise), deltaTone: kpis.overduePaise > 0 ? 'negative' : 'neutral'},
            {label: 'Pending (Clearing)', value: formatINR(sumPaise(dueRows.map((d) => d.summary.pendingPaise)))},
          ]}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="p-3 border-b border-[var(--border-default)] flex items-center gap-2">
            <Search className="w-4 h-4 text-[var(--text-muted)]" />
            <input
              type="search"
              value={duesSearch}
              onChange={(e) => setDuesSearch(e.target.value)}
              placeholder="Search student, admission no, roll no, or mobile..."
              className="flex-1 bg-transparent text-[13px] outline-none"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Program</th>
                  <th className="px-4 py-2.5 text-right">Net Payable</th>
                  <th className="px-4 py-2.5 text-right">Paid</th>
                  <th className="px-4 py-2.5 text-right">Late Fee</th>
                  <th className="px-4 py-2.5 text-right">Outstanding</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {dueRows.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-[var(--text-muted)]">No outstanding accounts found.</td></tr>
                ) : dueRows.map(({assignment: a, summary: s}) => (
                  <tr key={a.id} className="hover:bg-[var(--bg-hover)]">
                    <td className="px-4 py-3">
                      <p className="font-medium">{a.studentName}</p>
                      <p className="font-mono text-[11px] text-[var(--text-muted)]">{a.admissionNo} · {a.rollNo}</p>
                    </td>
                    <td className="px-4 py-3 text-[12px]">{a.program}</td>
                    <td className="px-4 py-3 text-right font-mono">{formatINR(s.netPayablePaise)}</td>
                    <td className="px-4 py-3 text-right font-mono text-[var(--success)]">{formatINR(s.effectivePaidPaise)}</td>
                    <td className="px-4 py-3 text-right font-mono">{formatINR(s.lateFeePaise)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[var(--danger)]">{formatINR(s.outstandingPaise)}</td>
                    <td className="px-4 py-3"><StatusText label={s.overduePaise > 0 ? 'Overdue' : 'Due'} tone={s.overduePaise > 0 ? 'danger' : 'warning'} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Button size="sm" variant="primary" onClick={() => onStartCollection(a.studentId)}>Collect</Button>
                        <Button size="sm" variant="secondary" onClick={() => handleGenerateDemand(a)}>Demand</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. SCHOLARSHIPS & CONCESSIONS (/finance/concessions)
  // =========================================================================
  if (path === '/finance/concessions') {
    const columns: DataTableColumn<ConcessionScholarshipItem>[] = [
      {key: 'student', label: 'Student', minWidth: 160, render: (r) => <span className="font-medium">{r.studentName}</span>},
      {key: 'kind', label: 'Type', minWidth: 110, render: (r) => r.kind},
      {key: 'title', label: 'Title', minWidth: 210, render: (r) => <div><p className="font-medium">{r.title}</p><p className="text-[11px] text-[var(--text-muted)]">{r.reason}</p></div>},
      {key: 'amount', label: 'Waiver (INR)', minWidth: 120, align: 'right', render: (r) => <span className="font-mono font-semibold">{formatINR(r.amountPaise)}</span>},
      {key: 'status', label: 'Status', minWidth: 105, render: (r) => <StatusText label={r.status} tone={r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'} />},
      {
        key: 'actions',
        label: 'Actions',
        minWidth: 170,
        render: (r) =>
          r.status === 'Pending' ? (
            <div className="flex items-center gap-1">
              <Button size="sm" variant="secondary" icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />} onClick={() => handleReviewConcession(r, 'Approved')}>Approve</Button>
              <Button size="sm" variant="ghost" icon={<XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />} onClick={() => handleReviewConcession(r, 'Rejected')}>Reject</Button>
            </div>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">{r.approvedBy ?? 'Reviewed'}</span>
          ),
      },
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Concessions & Scholarships'}]}
          title="Scholarships & Concessions"
          description="Merit awards, sibling waivers, and need-based concessions automatically reflected in net payable student ledgers."
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setConOpen(true)}>Apply Concession / Scholarship</Button>}
        />
        <DataTable
          tableId="fin-concessions-v2"
          data={scopedConcessions}
          columns={columns}
          searchPlaceholder="Search student, scholarship title, or reason..."
          searchAccessor={(r) => `${r.studentName} ${r.title} ${r.kind} ${r.reason}`}
          exportFileName="concessions-scholarships.csv"
        />

        <Dialog open={conOpen} onClose={() => setConOpen(false)} title="Apply Concession or Scholarship">
          <div className="space-y-3.5">
            <FormField label="Student Assignment">
              <SelectField value={conAssignId} onChange={(e) => setConAssignId(e.target.value)}>
                {assignments.map((a) => (
                  <option key={a.id} value={a.id}>{a.studentName} · {a.structureName} ({formatINR(a.grossAmountPaise)})</option>
                ))}
              </SelectField>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Kind">
                <SelectField value={conKind} onChange={(e) => setConKind(e.target.value as 'Concession' | 'Scholarship')}>
                  <option value="Scholarship">Scholarship</option>
                  <option value="Concession">Concession</option>
                </SelectField>
              </FormField>
              <FormField label="Calculation">
                <SelectField value={conMode} onChange={(e) => setConMode(e.target.value as 'fixed' | 'percent')}>
                  <option value="fixed">Fixed ₹</option>
                  <option value="percent">Percentage (%)</option>
                </SelectField>
              </FormField>
            </div>
            <FormField label="Title" required>
              <TextInput value={conTitle} onChange={(e) => setConTitle(e.target.value)} placeholder="e.g. Academic Excellence Waiver" />
            </FormField>
            <FormField label={conMode === 'percent' ? 'Percentage (%)' : 'Amount (₹)'} required>
              <TextInput type="number" value={conValue} onChange={(e) => setConValue(e.target.value)} className="font-mono" />
            </FormField>
            <FormField label="Reason / Justification">
              <TextArea value={conReason} onChange={(e) => setConReason(e.target.value)} rows={2} />
            </FormField>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="secondary" onClick={() => setConOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleSaveConcession}>Submit for Approval</Button>
            </div>
          </div>
        </Dialog>
      </div>
    );
  }

  // =========================================================================
  // 7. FINANCIAL REPORTS (/finance/reports)
  // =========================================================================
  const categoryBreakdown = Array.from(
    scopedTransactions
      .filter((t) => t.kind === 'Payment' && t.status === 'Successful')
      .reduce((acc, t) => {
        for (const a of t.componentAllocations) {
          acc.set(a.categoryName, (acc.get(a.categoryName) ?? 0) + a.amountPaise);
        }
        return acc;
      }, new Map<string, number>()),
  ).map(([category, amountPaise]) => ({category, amountPaise, amountRupees: Math.round(amountPaise / 100)}));

  const exportExcel = () => {
    const blob = buildFinanceExcelBlob([
      {
        name: 'Summary',
        rows: [
          {Metric: 'Total Assessed Fees', AmountINR: kpis.totalAssessedPaise / 100},
          {Metric: 'Total Collected', AmountINR: kpis.totalCollectedPaise / 100},
          {Metric: 'Outstanding Amount', AmountINR: kpis.outstandingPaise / 100},
          {Metric: 'Overdue Amount', AmountINR: kpis.overduePaise / 100},
          {Metric: 'Total Concessions', AmountINR: kpis.totalConcessionsPaise / 100},
          {Metric: 'Total Refunds', AmountINR: kpis.totalRefundsPaise / 100},
          {Metric: 'Collection %', AmountINR: kpis.collectionPercent},
        ],
      },
      {
        name: 'Category Collection',
        rows: categoryBreakdown.map((c) => ({Category: c.category, CollectedINR: c.amountPaise / 100})),
      },
      {
        name: 'Transactions',
        rows: scopedTransactions.map((t) => ({
          Receipt: t.receiptNo,
          Date: t.paymentDate,
          Student: t.studentName,
          Kind: t.kind,
          Status: t.status,
          Method: t.method,
          AmountINR: t.amountPaise / 100,
          Reference: t.transactionRef,
        })),
      },
    ]);
    triggerBlobDownload(blob, `gyanvani-financial-report-${todayISO}.xlsx`);
    onNotify('Downloaded Excel financial report.');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Finance', onClick: () => onNavigate('/finance/dashboard')}, {label: 'Financial Reports'}]}
        title="Financial Reports"
        description="Auditable fee collection summaries, category breakdowns, concession impact, and refund totals exported in exact INR."
        secondaryActions={<Button variant="secondary" icon={<Download className="w-4 h-4" />} onClick={() => window.print()}>Print Report</Button>}
        primaryAction={<Button variant="primary" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportExcel}>Export Excel (.xlsx)</Button>}
      />

      <StatStrip
        items={[
          {label: 'Total Assessed', value: formatINR(kpis.totalAssessedPaise)},
          {label: 'Collected (Net)', value: formatINR(kpis.totalCollectedPaise), deltaTone: 'positive'},
          {label: 'Total Concessions', value: formatINR(kpis.totalConcessionsPaise)},
          {label: 'Collection Rate', value: `${kpis.collectionPercent.toFixed(1)}%`},
        ]}
      />

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
        <h2 className="text-[14px] font-semibold mb-4">Collection by Fee Category (INR)</h2>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryBreakdown}>
              <CartesianGrid stroke={gridColor} vertical={false} />
              <XAxis dataKey="category" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
              <YAxis tick={{fill: tickColor, fontSize: 11}} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => `₹${Number(v ?? 0).toLocaleString('en-IN')}`} />
              <Bar dataKey="amountRupees" name="Collected" fill="#2563EB" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border-default)] text-[14px] font-semibold">Category Breakdown Ledger</div>
        <table className="w-full text-left border-collapse text-[13px]">
          <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
            <tr>
              <th className="px-5 py-2.5">Fee Category</th>
              <th className="px-5 py-2.5 text-right">Amount Collected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {categoryBreakdown.map((row) => (
              <tr key={row.category}>
                <td className="px-5 py-2.5 font-medium">{row.category}</td>
                <td className="px-5 py-2.5 text-right font-mono font-semibold">{formatINR(row.amountPaise, {showPaise: true})}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
