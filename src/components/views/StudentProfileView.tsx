import {useState} from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  Edit3,
  FileText,
  IdCard,
  Mail,
  MessageSquare,
  Phone,
  Power,
  Receipt,
  Upload,
} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {WhatsAppConversation} from '../../data/phase1Data';
import type {
  CampusId,
  StudentDocument,
  StudentRecord,
  TimetableSession,
  TransactionRecord,
} from '../../types';
import type {LedgerTransaction} from '../../types/fees';
import type {ProcessedStudentResult} from '../../types/exams';
import {formatPercent} from '../../utils/campusLogic';
import {formatINR} from '../../utils/feesLogic';
import {buildStudentIdCardsPdfBlob, buildStudentProfilePdfBlob} from '../../utils/sisLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {FileUploadDropzone, FormField, SelectField, TextInput} from '../ui/FormControls';
import {Avatar, Button, Dialog, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

type ProfileTab =
  | 'overview'
  | 'personal'
  | 'academics'
  | 'attendance'
  | 'timetable'
  | 'finance'
  | 'results'
  | 'documents'
  | 'guardian'
  | 'communications'
  | 'activity';

export function StudentProfileView({
  student,
  transactions,
  ledgerTransactions,
  publishedResults = [],
  timetable = [],
  waConvos = [],
  institutionName = 'GyanVaniAI Campus',
  onBack,
  onEditStudent,
  onUpdateStudent,
  onRecordPaymentShortcut,
  onNotify,
}: {
  student: StudentRecord;
  transactions: TransactionRecord[];
  ledgerTransactions?: LedgerTransaction[];
  publishedResults?: ProcessedStudentResult[];
  timetable?: TimetableSession[];
  waConvos?: WhatsAppConversation[];
  institutionName?: string;
  onBack: () => void;
  onEditStudent?: () => void;
  onUpdateStudent: (updated: StudentRecord) => void;
  onRecordPaymentShortcut: (studentId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [actionModal, setActionModal] = useState<'section' | 'campus' | 'promote' | null>(null);
  const [nextSection, setNextSection] = useState(student.section);
  const [nextCampus, setNextCampus] = useState<Exclude<CampusId, 'all'>>(student.campusId);
  const [nextSemester, setNextSemester] = useState('Sem 6');

  const campusName = CAMPUSES.find((c) => c.id === student.campusId)?.name ?? student.campusId;
  const studentTxns = transactions.filter((t) => t.studentId === student.id);
  const studentLedgerTxns = ledgerTransactions ? ledgerTransactions.filter((t) => t.studentId === student.id) : null;
  const balance = Math.max(0, student.feeTotal - student.feePaid);
  const admNo = student.admissionNo ?? student.rollNo;

  const studentTimetable = timetable.filter(
    (s) => s.campusId === student.campusId && (s.department === student.department || s.section === student.section),
  );
  const studentComms = waConvos.filter(
    (c) =>
      c.contactName.toLowerCase().includes(student.name.split(' ')[0].toLowerCase()) ||
      c.phone.replace(/\D/g, '').slice(-8) === student.phone.replace(/\D/g, '').slice(-8),
  );

  const tabs: Array<{id: ProfileTab; label: string}> = [
    {id: 'overview', label: 'Overview'},
    {id: 'personal', label: 'Personal Info'},
    {id: 'academics', label: 'Academic Records'},
    {id: 'attendance', label: 'Attendance'},
    {id: 'timetable', label: 'Timetable'},
    {id: 'finance', label: 'Fees & Payments'},
    {id: 'results', label: 'Exam Results'},
    {id: 'documents', label: `Documents (${student.documents.length})`},
    {id: 'guardian', label: 'Guardian Details'},
    {id: 'communications', label: 'Communications'},
    {id: 'activity', label: 'Activity Logs'},
  ];

  const appendLog = (action: string, module = 'Student Profile') => ({
    id: `slog-${Date.now()}`,
    timestamp: new Date().toISOString().slice(0, 10),
    actor: 'Academic Registrar',
    action,
    module,
  });

  const handleToggleActive = () => {
    const nextStatus = student.status === 'Inactive' ? 'Active' : 'Inactive';
    onUpdateStudent({
      ...student,
      status: nextStatus,
      activityLogs: [appendLog(`${nextStatus === 'Inactive' ? 'Deactivated' : 'Restored'} student record`), ...(student.activityLogs ?? [])],
    });
    onNotify(`${student.name} ${nextStatus === 'Inactive' ? 'deactivated' : 'restored to Active'}.`, 'info');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Students', onClick: onBack}, {label: student.name}]}
        title={student.name}
        description={`${admNo} · ${student.rollNo} · ${student.program} · ${campusName} · ${student.semester}, Section ${student.section}`}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" icon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={onBack}>Back</Button>
            {onEditStudent && <Button size="sm" variant="secondary" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={onEditStudent}>Edit</Button>}
            <Button
              size="sm"
              variant="secondary"
              icon={<IdCard className="w-3.5 h-3.5" />}
              onClick={() => triggerBlobDownload(buildStudentIdCardsPdfBlob([student], institutionName, student.academicSession ?? '2026–27'), `ID-${admNo}.pdf`)}
            >
              ID Card
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => triggerBlobDownload(buildStudentProfilePdfBlob(student, campusName, institutionName), `${admNo}-profile.pdf`)}
            >
              Profile PDF
            </Button>
          </div>
        }
        primaryAction={
          <Button variant="primary" icon={<Receipt className="w-4 h-4" />} onClick={() => onRecordPaymentShortcut(student.id)}>
            Collect Payment
          </Button>
        }
      />

      {/* Profile Identity Card + Quick Actions */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar name={student.name} src={student.avatarUrl} size="xl" />
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-[18px] font-semibold">{student.name}</h2>
              <StatusText
                label={student.status}
                tone={student.status === 'Active' ? 'success' : student.status === 'Inactive' || student.status === 'Probation' ? 'danger' : 'warning'}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{student.email}</span>
              <span className="inline-flex items-center gap-1.5 font-mono"><Phone className="w-3.5 h-3.5" />{student.phone}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button size="sm" variant="secondary" onClick={() => {setNextSection(student.section); setActionModal('section');}}>Change Section</Button>
          <Button size="sm" variant="secondary" icon={<ArrowUpRight className="w-3.5 h-3.5" />} onClick={() => setActionModal('promote')}>Promote</Button>
          <Button size="sm" variant="secondary" onClick={() => {setNextCampus(student.campusId); setActionModal('campus');}}>Transfer Campus</Button>
          <Button size="sm" variant="ghost" icon={<Power className="w-3.5 h-3.5" />} onClick={handleToggleActive}>
            {student.status === 'Inactive' ? 'Restore' : 'Deactivate'}
          </Button>
        </div>
      </div>

      <StatStrip
        items={[
          {label: 'Cumulative GPA', value: student.gpa.toFixed(2)},
          {label: 'Attendance rate', value: formatPercent(student.attendanceRate), deltaTone: student.attendanceRate < 80 ? 'negative' : 'positive'},
          {label: 'Fee paid', value: formatINR(student.feePaid * 100), meta: `of ${formatINR(student.feeTotal * 100)}`},
          {label: 'Outstanding due', value: formatINR(balance * 100), delta: student.feeStatus, deltaTone: balance > 0 ? 'negative' : 'positive'},
        ]}
      />

      {/* 11 Functional Tabs */}
      <div className="border-b border-[var(--border-default)] overflow-x-auto gv-scroll">
        <div role="tablist" className="flex items-center gap-1 min-w-max">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 text-[13px] font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-[var(--primary)] text-[var(--primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3 text-[13px]">
            <h3 className="text-[15px] font-semibold">Academic Snapshot</h3>
            <dl className="grid grid-cols-2 gap-3">
              <div><dt className="text-[12px] text-[var(--text-muted)]">Program</dt><dd className="font-medium mt-0.5">{student.program}</dd></div>
              <div><dt className="text-[12px] text-[var(--text-muted)]">Department</dt><dd className="mt-0.5">{student.department}</dd></div>
              <div><dt className="text-[12px] text-[var(--text-muted)]">Semester / Section</dt><dd className="mt-0.5">{student.semester} · Sec {student.section}</dd></div>
              <div><dt className="text-[12px] text-[var(--text-muted)]">Batch / Session</dt><dd className="mt-0.5">{student.batch ?? '2026–30'} · {student.academicSession ?? '2026–27'}</dd></div>
            </dl>
          </div>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3 text-[13px]">
            <h3 className="text-[15px] font-semibold">Quick Links</h3>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setActiveTab('finance')}>View Fee Ledger</Button>
              <Button size="sm" variant="secondary" onClick={() => setActiveTab('attendance')}>View Attendance</Button>
              <Button size="sm" variant="secondary" onClick={() => setActiveTab('results')}>View Results</Button>
              <Button size="sm" variant="secondary" onClick={() => setUploadOpen(true)}>Upload Documents</Button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'personal' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h3 className="text-[15px] font-semibold mb-4">Personal Information</h3>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-[13px]">
            <div><dt className="text-[12px] text-[var(--text-muted)]">Admission Number</dt><dd className="font-mono mt-0.5">{admNo}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Roll Number</dt><dd className="font-mono mt-0.5">{student.rollNo}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Registration No.</dt><dd className="font-mono mt-0.5">{student.registrationNo ?? '—'}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Date of Birth</dt><dd className="font-mono mt-0.5">{student.dob}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Gender / Blood</dt><dd className="mt-0.5">{student.gender} · {student.bloodGroup ?? 'O+'}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Nationality / Category</dt><dd className="mt-0.5">{student.nationality ?? 'Indian'} · {student.category ?? 'General'}</dd></div>
            <div className="col-span-2 sm:col-span-3"><dt className="text-[12px] text-[var(--text-muted)]">Permanent Address</dt><dd className="mt-0.5">{student.address}</dd></div>
            <div className="col-span-2 sm:col-span-3"><dt className="text-[12px] text-[var(--text-muted)]">Current Address</dt><dd className="mt-0.5">{student.currentAddress ?? student.address}</dd></div>
          </dl>
        </div>
      )}

      {activeTab === 'academics' && (
        <div className="space-y-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-default)]"><h3 className="text-[14px] font-semibold">Current Courses · {student.semester}</h3></div>
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
                <tr><th className="px-5 py-2.5">Code</th><th className="px-5 py-2.5">Course</th><th className="px-5 py-2.5">Instructor</th><th className="px-5 py-2.5 text-right">Credits</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {student.courses.length === 0 ? <tr><td colSpan={4} className="px-5 py-6 text-center text-[var(--text-muted)]">No courses assigned yet.</td></tr> : student.courses.map((c) => (
                  <tr key={c.code}><td className="px-5 py-2.5 font-mono text-[12px]">{c.code}</td><td className="px-5 py-2.5 font-medium">{c.title}</td><td className="px-5 py-2.5 text-[var(--text-secondary)]">{c.instructor}</td><td className="px-5 py-2.5 text-right font-mono">{c.credits}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-default)]"><h3 className="text-[14px] font-semibold">Preserved Semester Promotion History</h3></div>
            {(student.semesterHistory ?? []).length === 0 ? (
              <p className="p-5 text-[13px] text-[var(--text-muted)]">No prior semester promotions recorded yet. Promote this student to archive the current semester snapshot.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {(student.semesterHistory ?? []).map((h) => (
                  <div key={h.id} className="px-5 py-3 flex items-center justify-between text-[13px]">
                    <div><p className="font-medium">{h.semester} · Section {h.section}</p><p className="text-[12px] text-[var(--text-secondary)]">Session {h.session} · Promoted by {h.promotedBy} on {h.promotedAt}</p></div>
                    <div className="text-right font-mono text-[12px]"><p>GPA {h.gpa.toFixed(2)}</p><p className="text-[var(--text-secondary)]">Att {h.attendanceRate}%</p></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          <div className="px-5 py-3.5 flex items-center justify-between"><h3 className="text-[14px] font-semibold">Course Attendance</h3><span className="font-mono text-[13px]">Overall: {formatPercent(student.attendanceRate)}</span></div>
          {student.courses.length === 0 ? <p className="p-6 text-center text-[13px] text-[var(--text-muted)]">No course attendance records yet.</p> : student.courses.map((c) => (
            <div key={c.code} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div><p className="text-[13px] font-medium">{c.title}</p><p className="text-[12px] text-[var(--text-secondary)]">{c.code} · {c.instructor}</p></div>
              <div className="flex items-center gap-3"><div className="w-28 h-2 rounded-full bg-[var(--bg-hover)] overflow-hidden"><div className="h-full" style={{width: `${c.attendance}%`, backgroundColor: c.attendance < 80 ? 'var(--danger)' : 'var(--primary)'}} /></div><span className="font-mono text-[12px] w-10 text-right">{c.attendance}%</span></div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'timetable' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)]"><h3 className="text-[14px] font-semibold">Weekly Class Timetable</h3></div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {studentTimetable.length === 0 ? <p className="p-6 text-center text-[13px] text-[var(--text-muted)]">No scheduled classes matched for {student.department} · Sec {student.section}.</p> : studentTimetable.map((t) => (
              <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-3 text-[13px]">
                <div><p className="font-medium">{t.courseCode} · {t.courseTitle}</p><p className="text-[12px] text-[var(--text-secondary)]">{t.instructor} · Room {t.room}</p></div>
                <span className="font-mono text-[12px] text-[var(--primary)] whitespace-nowrap">{t.day} {t.startHour}:00 ({t.durationHours}h)</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'finance' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">Fee Ledger & Payments</h3>
            <Button size="sm" variant="primary" onClick={() => onRecordPaymentShortcut(student.id)}>Collect Payment</Button>
          </div>
          <table className="w-full text-left text-[13px] min-w-[600px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr><th className="px-5 py-2.5">Receipt</th><th className="px-5 py-2.5">Category</th><th className="px-5 py-2.5">Date</th><th className="px-5 py-2.5">Method</th><th className="px-5 py-2.5">Status</th><th className="px-5 py-2.5 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {studentLedgerTxns ? (
                studentLedgerTxns.length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-[var(--text-muted)]">No payments posted yet.</td></tr>
                ) : (
                  studentLedgerTxns.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-2.5 font-mono text-[12px]">{t.receiptNo}</td>
                      <td className="px-5 py-2.5">{t.kind} · {t.componentAllocations.map((c) => c.categoryName).join(', ')}</td>
                      <td className="px-5 py-2.5 font-mono text-[12px]">{t.paymentDate}</td>
                      <td className="px-5 py-2.5">{t.method}</td>
                      <td className="px-5 py-2.5"><StatusText label={t.status} tone={t.status === 'Successful' ? 'success' : t.status === 'Pending' ? 'warning' : 'danger'} /></td>
                      <td className="px-5 py-2.5 text-right font-mono font-medium">{t.kind === 'Payment' ? '' : '-'}{formatINR(t.amountPaise, {showPaise: true})}</td>
                    </tr>
                  ))
                )
              ) : studentTxns.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[var(--text-muted)]">No payments posted yet.</td></tr>
              ) : (
                studentTxns.map((t) => (
                  <tr key={t.id}><td className="px-5 py-2.5 font-mono text-[12px]">{t.receiptNo}</td><td className="px-5 py-2.5">{t.category}</td><td className="px-5 py-2.5 font-mono text-[12px]">{t.date}</td><td className="px-5 py-2.5">{t.method}</td><td className="px-5 py-2.5"><StatusText label={t.status} tone={t.status === 'Settled' ? 'success' : 'warning'} /></td><td className="px-5 py-2.5 text-right font-mono font-medium">{formatINR(t.amount * 100)}</td></tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'results' && (() => {
        const ownPublished = publishedResults.filter((r) => r.studentId === student.id && r.workflowStage === 'Published');
        const latest = ownPublished[0];
        return (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
              <h3 className="text-[14px] font-semibold">Published Examination Results</h3>
              {latest ? (
                <span className="font-mono text-[13px]">SGPA: {latest.sgpa.toFixed(2)} · CGPA: {latest.cgpa.toFixed(2)}</span>
              ) : (
                <StatusText label="Awaiting Publication" tone="neutral" showIcon={false} />
              )}
            </div>
            <table className="w-full text-left text-[13px] min-w-[600px]">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-5 py-2.5">Code</th>
                  <th className="px-5 py-2.5">Subject</th>
                  <th className="px-5 py-2.5 text-right">Credits</th>
                  <th className="px-5 py-2.5 text-right">Marks</th>
                  <th className="px-5 py-2.5 text-right">Grade</th>
                  <th className="px-5 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {!latest ? (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-[var(--text-muted)]">No officially published results for this student yet. Draft and unapproved results remain hidden.</td></tr>
                ) : latest.subjects.map((s) => (
                  <tr key={s.subjectCode}>
                    <td className="px-5 py-2.5 font-mono text-[12px]">{s.subjectCode}</td>
                    <td className="px-5 py-2.5 font-medium">{s.subjectTitle}</td>
                    <td className="px-5 py-2.5 text-right font-mono">{s.credits}</td>
                    <td className="px-5 py-2.5 text-right font-mono">{s.totalObtained !== null ? `${s.totalObtained}/${s.maxTotal}` : s.status}</td>
                    <td className="px-5 py-2.5 text-right font-semibold">{s.grade}</td>
                    <td className="px-5 py-2.5 text-right"><StatusText label={s.status} tone={s.status === 'Pass' ? 'success' : 'danger'} showIcon={false} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}

      {activeTab === 'documents' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">Student Documents</h3>
            <Button size="sm" variant="secondary" icon={<Upload className="w-3.5 h-3.5" />} onClick={() => setUploadOpen(true)}>Upload Document</Button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {student.documents.length === 0 ? <p className="p-6 text-center text-[13px] text-[var(--text-muted)]">No documents uploaded yet.</p> : student.documents.map((doc) => (
              <div key={doc.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[var(--primary)] shrink-0" />
                  <div className="min-w-0"><p className="text-[13px] font-medium truncate">{doc.name}</p><p className="text-[12px] text-[var(--text-secondary)]">{doc.type} · {doc.size} · {doc.uploadedAt}</p></div>
                </div>
                <StatusText label={doc.status} tone={doc.status === 'Verified' ? 'success' : 'warning'} />
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'guardian' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h3 className="text-[15px] font-semibold mb-4">Guardian & Parent Details</h3>
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
            <div><dt className="text-[12px] text-[var(--text-muted)]">Father's Name</dt><dd className="mt-0.5">{student.fatherName || '—'}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Mother's Name</dt><dd className="mt-0.5">{student.motherName || '—'}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Primary Guardian</dt><dd className="font-medium mt-0.5">{student.guardianName} ({student.guardianRelation})</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Occupation</dt><dd className="mt-0.5">{student.guardianOccupation || '—'}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Contact Number</dt><dd className="font-mono mt-0.5">{student.guardianPhone}</dd></div>
            <div><dt className="text-[12px] text-[var(--text-muted)]">Portal Access</dt><dd className="mt-0.5"><StatusText label={student.guardianPortalAccess === false ? 'Disabled' : 'Authorized'} tone={student.guardianPortalAccess === false ? 'neutral' : 'success'} /></dd></div>
          </dl>
        </div>
      )}

      {activeTab === 'communications' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
          <h3 className="text-[15px] font-semibold flex items-center gap-2"><MessageSquare className="w-4 h-4 text-[var(--primary)]" /> Communication History</h3>
          {studentComms.length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">No WhatsApp threads linked to {student.phone} yet.</p>
          ) : (
            studentComms.map((c) => (
              <div key={c.id} className="border border-[var(--border-default)] rounded-md p-4 space-y-2">
                <p className="text-[13px] font-semibold">{c.contactName} <span className="font-mono text-[11px] text-[var(--text-muted)]">({c.phone})</span></p>
                {c.messages.map((m) => (
                  <p key={m.id} className="text-[12px] text-[var(--text-secondary)]">
                    <span className="font-medium text-[var(--text-primary)]">{m.from === 'campus' ? 'Campus' : c.contactName}:</span> {m.text} <span className="font-mono text-[11px] text-[var(--text-muted)]">({m.time})</span>
                  </p>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'activity' && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
          <h3 className="text-[15px] font-semibold">Student Activity Logs</h3>
          {(student.activityLogs ?? []).length === 0 ? (
            <p className="text-[13px] text-[var(--text-muted)]">No recorded profile changes yet.</p>
          ) : (
            <div className="space-y-3 border-l border-[var(--border-default)] pl-4 ml-1.5">
              {(student.activityLogs ?? []).map((l) => (
                <div key={l.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 w-2 h-2 rounded-full bg-[var(--primary)]" />
                  <p className="text-[13px] font-medium">{l.action}</p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">{l.timestamp} · {l.actor} · {l.module}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Action Modals */}
      <Dialog
        open={actionModal === 'section'}
        onClose={() => setActionModal(null)}
        title="Change Section"
        footer={
          <>
            <Button variant="secondary" onClick={() => setActionModal(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                onUpdateStudent({
                  ...student,
                  section: nextSection.trim() || student.section,
                  activityLogs: [appendLog(`Changed section from ${student.section} to ${nextSection.trim()}`), ...(student.activityLogs ?? [])],
                });
                setActionModal(null);
                onNotify(`Moved ${student.name} to Section ${nextSection}.`);
              }}
            >Save Section</Button>
          </>
        }
      >
        <FormField label="New Section"><TextInput value={nextSection} onChange={(e) => setNextSection(e.target.value)} /></FormField>
      </Dialog>

      <Dialog
        open={actionModal === 'campus'}
        onClose={() => setActionModal(null)}
        title="Transfer Campus"
        footer={
          <>
            <Button variant="secondary" onClick={() => setActionModal(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                onUpdateStudent({
                  ...student,
                  campusId: nextCampus,
                  activityLogs: [appendLog(`Transferred campus to ${nextCampus.toUpperCase()}`), ...(student.activityLogs ?? [])],
                });
                setActionModal(null);
                onNotify(`Transferred ${student.name} to ${nextCampus.toUpperCase()} campus.`);
              }}
            >Confirm Transfer</Button>
          </>
        }
      >
        <FormField label="Destination Campus">
          <SelectField value={nextCampus} onChange={(e) => setNextCampus(e.target.value as Exclude<CampusId, 'all'>)}>
            {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
        </FormField>
      </Dialog>

      <Dialog
        open={actionModal === 'promote'}
        onClose={() => setActionModal(null)}
        title="Promote Semester"
        description="Archives the current semester GPA & attendance into Academic History."
        footer={
          <>
            <Button variant="secondary" onClick={() => setActionModal(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                onUpdateStudent({
                  ...student,
                  semester: nextSemester,
                  semesterHistory: [
                    {
                      id: `sh-${Date.now()}`,
                      semester: student.semester,
                      session: student.academicSession ?? '2026–27',
                      section: student.section,
                      gpa: student.gpa,
                      attendanceRate: student.attendanceRate,
                      promotedAt: today,
                      promotedBy: 'Academic Registrar',
                      status: 'Promoted',
                    },
                    ...(student.semesterHistory ?? []),
                  ],
                  activityLogs: [appendLog(`Promoted from ${student.semester} to ${nextSemester}`), ...(student.activityLogs ?? [])],
                });
                setActionModal(null);
                setActiveTab('academics');
                onNotify(`Promoted ${student.name} to ${nextSemester}. Previous semester preserved.`);
              }}
            >Promote & Archive</Button>
          </>
        }
      >
        <FormField label="Target Semester">
          <SelectField value={nextSemester} onChange={(e) => setNextSemester(e.target.value)}>
            {['Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'].map((s) => <option key={s} value={s}>{s}</option>)}
          </SelectField>
        </FormField>
      </Dialog>

      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Student Document" maxWidthClass="max-w-md">
        <FileUploadDropzone
          label="Drop PDF or image document"
          onFilesSelected={(files) => {
            if (!files.length) return;
            const uploaded: StudentDocument[] = files.map((f) => ({
              id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: f.name,
              type: 'Certificate',
              size: f.size,
              uploadedAt: new Date().toISOString().slice(0, 10),
              status: 'Pending Review',
              previewDataUrl: f.dataUrl,
            }));
            onUpdateStudent({
              ...student,
              documents: [...uploaded, ...student.documents],
              activityLogs: [appendLog(`Uploaded ${uploaded.length} document(s)`), ...(student.activityLogs ?? [])],
            });
            setUploadOpen(false);
            setActiveTab('documents');
            onNotify(`Uploaded ${uploaded.length} document(s).`);
          }}
        />
      </Dialog>
    </div>
  );
}
