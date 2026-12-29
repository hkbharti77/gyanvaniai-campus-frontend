import {useMemo, useState} from 'react';
import {Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {ArrowUpRight, Download, Printer, Upload} from 'lucide-react';
import {CAMPUSES} from '../../data/seedData';
import type {StudentRecord, ThemeMode} from '../../types';
import {formatPercent} from '../../utils/campusLogic';
import {
  autoMapColumns,
  buildFailedRowsBlob,
  buildSisTemplateBlob,
  buildStudentIdCardsPdfBlob,
  buildStudentsFromValidRows,
  generateDeterministicQrMatrix,
  parseSpreadsheetBuffer,
  promoteStudentsWithHistory,
  SIS_IMPORT_FIELDS,
  validateImportRows,
  type SisImportFieldKey,
} from '../../utils/sisLogic';
import {triggerBlobDownload} from '../../utils/pdfGenerator';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FormField, SelectField} from '../ui/FormControls';
import {Avatar, Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

function QrSvg({payload, size = 56}: {payload: string; size?: number}) {
  const matrix = useMemo(() => generateDeterministicQrMatrix(payload, 21), [payload]);
  const cell = size / 21;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`QR ${payload}`} className="bg-white p-0.5 rounded border border-[var(--border-subtle)] shrink-0">
      {matrix.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} fill="#0F172A" /> : null,
        ),
      )}
    </svg>
  );
}

interface StudentsSubViewsProps {
  path: string;
  theme: ThemeMode;
  students: StudentRecord[];
  institutionName?: string;
  session?: string;
  onStudentsChange: (next: StudentRecord[]) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function StudentsSubViews({
  path,
  theme,
  students,
  institutionName = 'GyanVaniAI Campus',
  session = '2026–27',
  onStudentsChange,
  onNavigate,
  onNotify,
}: StudentsSubViewsProps) {
  // Bulk Import state
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Array<Record<string, unknown>>>([]);
  const [colMapping, setColMapping] = useState<Record<SisImportFieldKey, string>>({
    name: '', email: '', phone: '', admissionNo: '', rollNo: '', program: '', department: '', semester: '', section: '', campusId: '', guardianName: '', guardianPhone: '',
  });
  const [uploadedFileName, setUploadedFileName] = useState<string | undefined>();

  // Promotion state
  const [selectedPromoIds, setSelectedPromoIds] = useState<Set<string>>(new Set());
  const [targetSemester, setTargetSemester] = useState('Sem 6');
  const [promoSession, setPromoSession] = useState('2027–28');

  // ID Cards selection
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const deptDistribution = useMemo(() => {
    const map = new Map<string, number>();
    students.forEach((s) => map.set(s.department, (map.get(s.department) ?? 0) + 1));
    return Array.from(map.entries()).map(([department, count]) => ({department, count}));
  }, [students]);

  const allDocuments = useMemo(
    () =>
      students.flatMap((s) =>
        s.documents.map((d) => ({
          id: `${s.id}-${d.id}`,
          studentId: s.id,
          studentName: s.name,
          rollNo: s.rollNo,
          docId: d.id,
          name: d.name,
          type: d.type,
          size: d.size,
          uploadedAt: d.uploadedAt,
          status: d.status,
          previewDataUrl: d.previewDataUrl,
        })),
      ),
    [students],
  );

  // ==================== 1. STUDENT DASHBOARD ====================
  if (path === '/students/dashboard') {
    const active = students.filter((s) => s.status === 'Active').length;
    const avgAtt = students.length ? students.reduce((a, b) => a + b.attendanceRate, 0) / students.length : 0;
    const avgGpa = students.length ? students.reduce((a, b) => a + b.gpa, 0) / students.length : 0;
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Students'}, {label: 'Student Dashboard'}]}
          title="Student Dashboard"
          description="Enrollment distribution, academic standing, and quick access to student records."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/students')}>Open directory</Button>}
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/students/new')}>Add student</Button>}
        />
        <StatStrip
          items={[
            {label: 'Total students', value: String(students.length)},
            {label: 'Active status', value: String(active), deltaTone: 'positive'},
            {label: 'Average attendance', value: formatPercent(avgAtt)},
            {label: 'Mean GPA', value: avgGpa.toFixed(2)},
          ]}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-4">Students by Department</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptDistribution} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                <Bar dataKey="count" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 2. BULK IMPORT (.XLSX / .CSV) ====================
  if (path === '/students/import') {
    const validation = rawRows.length > 0 ? validateImportRows(rawRows, colMapping, students) : {validRows: [], failedRows: []};

    const handleFileChange = async (file: File | null) => {
      if (!file) return;
      const buf = await file.arrayBuffer();
      const parsed = parseSpreadsheetBuffer(buf);
      setRawHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setColMapping(autoMapColumns(parsed.headers));
      setUploadedFileName(file.name);
      onNotify(`Loaded ${parsed.rows.length} rows from ${file.name}.`, 'info');
    };

    const loadSampleDemo = () => {
      const sampleHeaders = ['Student Name', 'Email Address', 'Mobile Number', 'Program', 'Admission Number', 'Semester', 'Section'];
      const sampleRows = [
        {'Student Name': 'Riya Deshpande', 'Email Address': 'riya.deshpande@example.com', 'Mobile Number': '+91 98450 44120', Program: 'B.Tech Computer Science', 'Admission Number': 'ADM-2027-0701', Semester: 'Sem 1', Section: 'A'},
        {'Student Name': students[0]?.name ?? 'Dup Student', 'Email Address': students[0]?.email ?? 'dup@example.com', 'Mobile Number': '+91 98201 77812', Program: 'B.Tech Computer Science', 'Admission Number': 'ADM-2027-0702', Semester: 'Sem 1', Section: 'A'},
        {'Student Name': '', 'Email Address': 'not-an-email', 'Mobile Number': '1234', Program: '', 'Admission Number': '', Semester: 'Sem 1', Section: 'A'},
      ];
      setRawHeaders(sampleHeaders);
      setRawRows(sampleRows);
      setColMapping(autoMapColumns(sampleHeaders));
      setUploadedFileName('sample-intake-demo.xlsx');
      onNotify('Loaded 3 sample rows (1 valid, 1 duplicate, 1 invalid) for validation preview.', 'info');
    };

    const handleCommitImport = () => {
      if (validation.validRows.length === 0) {
        onNotify('No valid rows ready to import.', 'error');
        return;
      }
      const created = buildStudentsFromValidRows(validation.validRows, students.length + 600);
      onStudentsChange([...created, ...students]);
      onNotify(`Imported ${created.length} valid student(s). ${validation.failedRows.length} failed row(s) skipped.`);
      setRawRows([]);
      setUploadedFileName(undefined);
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Students', onClick: () => onNavigate('/students')}, {label: 'Bulk Import'}]}
          title="Bulk Student Import"
          description="Download the Excel template, upload .xlsx or .csv rosters, map columns, validate duplicates & errors, and import clean records."
          secondaryActions={
            <Button
              variant="secondary"
              icon={<Download className="w-4 h-4" />}
              onClick={() => triggerBlobDownload(buildSisTemplateBlob(), 'gyanvani-student-import-template.xlsx')}
            >
              Download Excel Template
            </Button>
          }
          primaryAction={
            <Button
              variant="primary"
              disabled={validation.validRows.length === 0}
              icon={<Upload className="w-4 h-4" />}
              onClick={handleCommitImport}
            >
              Import Valid ({validation.validRows.length})
            </Button>
          }
        />

        <div className="bg-[var(--bg-surface)] border border-dashed border-[var(--border-default)] rounded-lg p-6 text-center space-y-3">
          <Upload className="w-6 h-6 mx-auto text-[var(--primary)]" />
          <p className="text-[14px] font-medium">
            {uploadedFileName ? `Loaded: ${uploadedFileName} (${rawRows.length} rows)` : 'Upload Excel (.xlsx, .xls) or CSV (.csv) student roster'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--primary)] text-white text-[13px] font-medium cursor-pointer hover:bg-[var(--primary-hover)]">
              Choose File
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)} />
            </label>
            <Button variant="secondary" onClick={loadSampleDemo}>Load Validation Demo</Button>
          </div>
        </div>

        {rawHeaders.length > 0 && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
            <h2 className="text-[15px] font-semibold">Column Mapping</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {SIS_IMPORT_FIELDS.map((field) => (
                <FormField key={field.key} label={field.label} required={field.required}>
                  <SelectField
                    value={colMapping[field.key]}
                    onChange={(e) => setColMapping((prev) => ({...prev, [field.key]: e.target.value}))}
                  >
                    <option value="">— Ignore —</option>
                    {rawHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                  </SelectField>
                </FormField>
              ))}
            </div>
          </div>
        )}

        {rawRows.length > 0 && (
          <>
            <StatStrip
              items={[
                {label: 'Total rows', value: String(rawRows.length)},
                {label: 'Valid ready', value: String(validation.validRows.length), deltaTone: 'positive'},
                {label: 'Failed / Errors', value: String(validation.failedRows.length), deltaTone: validation.failedRows.length > 0 ? 'negative' : 'neutral'},
                {label: 'Duplicates caught', value: String(validation.failedRows.filter((r) => r.isDuplicate).length)},
              ]}
            />

            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold">Validation Preview</h2>
                {validation.failedRows.length > 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => triggerBlobDownload(buildFailedRowsBlob(validation.failedRows), 'failed-import-rows.xlsx')}
                  >
                    Download Failed ({validation.failedRows.length})
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px] min-w-[680px]">
                  <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-4 py-2.5">Row</th>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Program</th>
                      <th className="px-4 py-2.5">Validation Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {[...validation.validRows, ...validation.failedRows]
                      .sort((a, b) => a.rowIndex - b.rowIndex)
                      .map((r) => (
                        <tr key={r.rowIndex}>
                          <td className="px-4 py-2.5 font-mono text-[12px]">#{r.rowIndex}</td>
                          <td className="px-4 py-2.5 font-medium">{r.data.name || '—'}</td>
                          <td className="px-4 py-2.5">{r.data.email || '—'}</td>
                          <td className="px-4 py-2.5">{r.data.program || '—'}</td>
                          <td className="px-4 py-2.5">
                            {r.errors.length === 0 ? (
                              <StatusText label="Valid" tone="success" />
                            ) : (
                              <span className="text-[12px] text-[var(--danger)] font-medium">
                                {r.errors.join(' · ')}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // ==================== 3. STUDENT DOCUMENTS ====================
  if (path === '/students/documents') {
    const columns: DataTableColumn<(typeof allDocuments)[number]>[] = [
      {key: 'studentName', label: 'Student', minWidth: 170, render: (r) => (<div><p className="font-medium">{r.studentName}</p><p className="text-[11px] font-mono text-[var(--text-secondary)]">{r.rollNo}</p></div>)},
      {key: 'name', label: 'Filename', minWidth: 200, render: (r) => r.name},
      {key: 'type', label: 'Type', minWidth: 120, render: (r) => r.type},
      {key: 'size', label: 'Size', minWidth: 90, render: (r) => <span className="font-mono text-[12px]">{r.size}</span>},
      {key: 'status', label: 'Status', minWidth: 120, render: (r) => <StatusText label={r.status} tone={r.status === 'Verified' ? 'success' : 'warning'} />},
      {
        key: 'verify',
        label: 'Action',
        minWidth: 130,
        render: (r) => (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onStudentsChange(
                students.map((s) =>
                  s.id !== r.studentId
                    ? s
                    : {
                        ...s,
                        documents: s.documents.map((d) =>
                          d.id === r.docId ? {...d, status: 'Verified'} : d,
                        ),
                      },
                ),
              );
              onNotify(`Verified ${r.name}.`);
            }}
          >
            {r.status === 'Verified' ? 'Verified' : 'Verify'}
          </Button>
        ),
      },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Students', onClick: () => onNavigate('/students')}, {label: 'Student Documents'}]}
          title="Student Documents"
          description="Cross-campus repository of student transcripts, identity proofs, and certificates."
        />
        <DataTable
          tableId="student-docs-all"
          data={allDocuments}
          columns={columns}
          searchPlaceholder="Search students or documents..."
          searchAccessor={(r) => `${r.studentName} ${r.rollNo} ${r.name} ${r.type}`}
          exportFileName="student-documents.csv"
        />
      </div>
    );
  }

  // ==================== 4. PRINTABLE ID CARDS + QR + PDF ====================
  if (path === '/students/id-cards') {
    const bulkTargets = selectedCardIds.size > 0
      ? students.filter((s) => selectedCardIds.has(s.id))
      : students.slice(0, 12);

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Students', onClick: () => onNavigate('/students')}, {label: 'ID Cards'}]}
          title="Student ID Cards"
          description="Printable identity cards with institution branding, student photo, admission number, validity, and non-sensitive demo QR identifier."
          secondaryActions={
            <Button variant="secondary" icon={<Printer className="w-4 h-4" />} onClick={() => window.print()}>
              Print View
            </Button>
          }
          primaryAction={
            <Button
              variant="primary"
              icon={<Download className="w-4 h-4" />}
              onClick={() => {
                triggerBlobDownload(
                  buildStudentIdCardsPdfBlob(bulkTargets, institutionName, session),
                  `student-id-cards-bulk-${bulkTargets.length}.pdf`,
                );
                onNotify(`Generated bulk PDF for ${bulkTargets.length} student ID card(s).`);
              }}
            >
              Download Bulk PDF ({bulkTargets.length})
            </Button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {students.slice(0, 12).map((s) => {
            const campus = CAMPUSES.find((c) => c.id === s.campusId)?.name ?? 'Main Campus';
            const admNo = s.admissionNo ?? s.rollNo;
            const qrId = `GV-DEMO-ID|${admNo}`;
            const selected = selectedCardIds.has(s.id);
            return (
              <div
                key={s.id}
                className={`bg-[var(--bg-surface)] border rounded-lg overflow-hidden transition-colors ${selected ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]' : 'border-[var(--border-default)]'}`}
              >
                <div className="bg-[#2563EB] text-white px-4 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded bg-white/20 text-[10px] font-bold flex items-center justify-center shrink-0">GV</span>
                    <span className="text-[12px] font-semibold tracking-wide truncate">{institutionName}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={selected}
                    aria-label={`Select ${s.name}`}
                    onChange={() =>
                      setSelectedCardIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(s.id)) next.delete(s.id);
                        else next.add(s.id);
                        return next;
                      })
                    }
                    className="accent-white"
                  />
                </div>
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Avatar name={s.name} src={s.avatarUrl} size="lg" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">{s.name}</p>
                      <p className="font-mono text-[11px] text-[var(--primary)]">{admNo}</p>
                      <p className="text-[12px] text-[var(--text-secondary)] truncate">{s.program}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{campus} · {session}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">Valid thru: Jun 2029</p>
                    </div>
                  </div>
                  <QrSvg payload={qrId} size={58} />
                </div>
                <div className="px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-between text-[11px]">
                  <span className="font-mono text-[var(--text-muted)] truncate">{qrId}</span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerBlobDownload(buildStudentIdCardsPdfBlob([s], institutionName, session), `ID-${admNo}.pdf`);
                      onNotify(`Downloaded ID Card PDF for ${s.name}.`);
                    }}
                    className="text-[var(--primary)] font-medium hover:underline whitespace-nowrap shrink-0"
                  >
                    PDF Card
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== 5. STUDENT PROMOTION (PRESERVES HISTORY) ====================
  if (path === '/students/promotions') {
    const promoteSelected = () => {
      if (selectedPromoIds.size === 0) return;
      const next = promoteStudentsWithHistory(
        students,
        selectedPromoIds,
        targetSemester,
        promoSession,
        'Academic Registrar',
      );
      onStudentsChange(next);
      onNotify(`Promoted ${selectedPromoIds.size} student(s) to ${targetSemester} (${promoSession}). Previous semester records preserved.`);
      setSelectedPromoIds(new Set());
    };

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Students', onClick: () => onNavigate('/students')}, {label: 'Student Promotion'}]}
          title="Student Promotion"
          description="Advance eligible cohorts to the next semester while permanently preserving previous semester GPA and attendance history."
          secondaryActions={
            <div className="flex items-center gap-2">
              <SelectField className="!w-auto" value={targetSemester} onChange={(e) => setTargetSemester(e.target.value)}>
                {['Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'].map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectField>
              <SelectField className="!w-auto" value={promoSession} onChange={(e) => setPromoSession(e.target.value)}>
                {['2026–27', '2027–28', '2028–29'].map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectField>
            </div>
          }
          primaryAction={
            <Button
              variant="primary"
              disabled={selectedPromoIds.size === 0}
              icon={<ArrowUpRight className="w-4 h-4" />}
              onClick={promoteSelected}
            >
              Promote Selected ({selectedPromoIds.size})
            </Button>
          }
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[680px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="w-10 px-4 py-2.5">
                  <input
                    type="checkbox"
                    aria-label="Select all students"
                    checked={selectedPromoIds.size === students.length && students.length > 0}
                    onChange={(e) => setSelectedPromoIds(e.target.checked ? new Set(students.map((s) => s.id)) : new Set())}
                    className="accent-[var(--primary)]"
                  />
                </th>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Program</th>
                <th className="px-4 py-2.5">Current</th>
                <th className="px-4 py-2.5">Preserved History</th>
                <th className="px-4 py-2.5">Attendance</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--bg-hover)]">
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedPromoIds.has(s.id)}
                      onChange={() =>
                        setSelectedPromoIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(s.id)) next.delete(s.id);
                          else next.add(s.id);
                          return next;
                        })
                      }
                      className="accent-[var(--primary)]"
                    />
                  </td>
                  <td className="px-4 py-2.5 font-medium">{s.name}</td>
                  <td className="px-4 py-2.5 text-[var(--text-secondary)]">{s.program}</td>
                  <td className="px-4 py-2.5 font-mono text-[12px]">{s.semester}</td>
                  <td className="px-4 py-2.5 text-[12px] text-[var(--text-secondary)]">{(s.semesterHistory ?? []).length} archived term(s)</td>
                  <td className="px-4 py-2.5 font-mono text-[12px]">{formatPercent(s.attendanceRate)}</td>
                  <td className="px-4 py-2.5"><StatusText label={s.status} tone={s.status === 'Active' ? 'success' : 'warning'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== 6. STUDENT REPORTS ====================
  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Students', onClick: () => onNavigate('/students')}, {label: 'Student Reports'}]}
        title="Student Reports"
        description="Cohort-level retention, attendance standing, and academic GPA exports."
        primaryAction={<Button variant="primary" onClick={() => onNavigate('/dashboard/analytics')}>Open analytics</Button>}
      />
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-4">Department Headcount</h2>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptDistribution} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
              <CartesianGrid stroke={gridColor} vertical={false} />
              <XAxis dataKey="department" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
              <Bar dataKey="count" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
