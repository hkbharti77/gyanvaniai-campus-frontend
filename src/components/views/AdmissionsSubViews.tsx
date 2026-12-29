import {useMemo, useState} from 'react';
import {Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {CheckCircle2, ExternalLink, Link as LinkIcon, Plus, XCircle} from 'lucide-react';
import type {ProgramRecord} from '../../data/phase1Data';
import type {CrmLead, ThemeMode} from '../../types';
import {formatCurrency} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface AdmissionsSubViewsProps {
  path: string;
  theme: ThemeMode;
  leads: CrmLead[];
  programs: ProgramRecord[];
  onNavigate: (path: string) => void;
  onUpdateLeadStage: (id: string, stage: CrmLead['stage']) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const APPLICATION_FORMS = [
  {slug: 'fall-2027-btech', title: 'B.Tech Undergraduate Application 2027', program: 'B.Tech Computer Science', submissions: 318, status: 'Live', fee: 45},
  {slug: 'msc-data-science-2027', title: 'M.Sc Data Science Postgraduate Intake', program: 'M.Sc Data Science', submissions: 142, status: 'Live', fee: 60},
  {slug: 'mba-executive-2027', title: 'MBA General Management Application', program: 'MBA General Management', submissions: 94, status: 'Live', fee: 75},
  {slug: 'bdes-portfolio-2027', title: 'B.Des Product Design Portfolio Track', program: 'B.Des Product Design', submissions: 41, status: 'Draft', fee: 40},
];

const INITIAL_APPLICANT_DOCS = [
  {id: 'ad-1', applicant: 'Zoya Khan', program: 'M.Sc Data Science', docName: 'UG_Official_Transcript.pdf', submittedAt: '2026-12-26', status: 'Pending' as 'Pending' | 'Verified' | 'Rejected'},
  {id: 'ad-2', applicant: 'Tanvi Agarwal', program: 'B.Tech Computer Science', docName: 'Grade_12_Marksheet.pdf', submittedAt: '2026-12-27', status: 'Verified' as 'Pending' | 'Verified' | 'Rejected'},
  {id: 'ad-3', applicant: 'Karan Mehta', program: 'BBA Finance & Analytics', docName: 'Passport_ID_Scan.jpg', submittedAt: '2026-12-27', status: 'Pending' as 'Pending' | 'Verified' | 'Rejected'},
  {id: 'ad-4', applicant: 'Sana Siddiqui', program: 'MBA General Management', docName: 'GMAT_Scorecard_2026.pdf', submittedAt: '2026-12-25', status: 'Verified' as 'Pending' | 'Verified' | 'Rejected'},
];

export function AdmissionsSubViews({
  path,
  theme,
  leads,
  programs,
  onNavigate,
  onUpdateLeadStage,
  onNotify,
}: AdmissionsSubViewsProps) {
  const [docs, setDocs] = useState(INITIAL_APPLICANT_DOCS);
  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const stageData = useMemo(() => {
    const stages: CrmLead['stage'][] = ['Inquiry', 'Contacted', 'Campus Visit', 'Applied', 'Enrolled'];
    return stages.map((stage) => ({
      stage,
      count: leads.filter((l) => l.stage === stage).length,
    }));
  }, [leads]);

  const counsellors = useMemo(() => {
    const names = Array.from(new Set(leads.map((l) => l.counselor)));
    return names.map((name, idx) => {
      const assigned = leads.filter((l) => l.counselor === name);
      const enrolled = assigned.filter((l) => l.stage === 'Enrolled').length;
      const value = assigned.reduce((s, l) => s + l.expectedValue, 0);
      return {
        id: `cns-${idx}`,
        name,
        assigned: assigned.length,
        enrolled,
        conversion: assigned.length ? Math.round((enrolled / assigned.length) * 100) : 0,
        pipelineValue: value,
        nextFollowUp: assigned[0]?.followUpDate ?? '—',
      };
    });
  }, [leads]);

  if (path === '/admissions/dashboard') {
    const totalPipeline = leads.reduce((s, l) => s + l.expectedValue, 0);
    const enrolled = leads.filter((l) => l.stage === 'Enrolled').length;
    const applied = leads.filter((l) => l.stage === 'Applied').length;
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{label: 'Admissions'}, {label: 'Admission Dashboard'}]}
          title="Admission Dashboard"
          description="Monitor lead velocity, conversion funnel health, and upcoming counsellor follow-ups."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/admissions/pipeline')}>Open pipeline</Button>}
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => onNavigate('/students/new')}>New admission</Button>}
        />
        <StatStrip
          items={[
            {label: 'Active leads', value: String(leads.length), delta: '+14%', deltaTone: 'positive'},
            {label: 'Applications under review', value: String(applied)},
            {label: 'Enrolled this cycle', value: String(enrolled), delta: 'Live'},
            {label: 'Pipeline tuition value', value: formatCurrency(totalPipeline)},
          ]}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-4">Funnel Stage Distribution</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="stage" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                  <Bar dataKey="count" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-3">Quick Shortcuts</h2>
              <div className="divide-y divide-[var(--border-subtle)]">
                {[
                  {label: 'Public Application Form', path: '/apply/fall-2027-btech', meta: 'Student-facing intake'},
                  {label: 'Document Verification', path: '/admissions/documents', meta: `${docs.filter((d) => d.status === 'Pending').length} pending reviews`},
                  {label: 'Seat Allocation', path: '/admissions/seats', meta: `${programs.length} active programs`},
                  {label: 'Application Status Lookup', path: '/application-status', meta: 'External tracker'},
                ].map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className="w-full py-3 text-left flex items-center justify-between gap-2 hover:text-[var(--primary)] transition-colors"
                  >
                    <div>
                      <p className="text-[13px] font-medium text-[var(--text-primary)]">{item.label}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{item.meta}</p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (path === '/admissions/counsellors') {
    const columns: DataTableColumn<(typeof counsellors)[number]>[] = [
      {key: 'name', label: 'Counsellor', minWidth: 180, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'assigned', label: 'Assigned Leads', align: 'right', minWidth: 120, sortable: true, sortAccessor: (r) => r.assigned, render: (r) => r.assigned},
      {key: 'enrolled', label: 'Enrolled', align: 'right', minWidth: 100, render: (r) => r.enrolled},
      {key: 'conversion', label: 'Conversion', align: 'right', minWidth: 110, render: (r) => `${r.conversion}%`},
      {key: 'pipelineValue', label: 'Pipeline Value', align: 'right', minWidth: 130, render: (r) => formatCurrency(r.pipelineValue)},
      {key: 'nextFollowUp', label: 'Next Follow-up', minWidth: 120, render: (r) => <span className="font-mono text-[12px]">{r.nextFollowUp}</span>},
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Counsellors'}]}
          title="Counsellors"
          description="Workload distribution, conversion performance, and active follow-up queues."
        />
        <DataTable
          tableId="adm-counsellors"
          data={counsellors}
          columns={columns}
          searchPlaceholder="Search counsellors..."
          searchAccessor={(r) => r.name}
          exportFileName="counsellors.csv"
        />
      </div>
    );
  }

  if (path === '/admissions/follow-ups') {
    const sorted = leads.slice().sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
    const columns: DataTableColumn<CrmLead>[] = [
      {key: 'name', label: 'Lead', minWidth: 180, render: (r) => <span className="font-medium">{r.name}</span>},
      {key: 'programInterest', label: 'Program', minWidth: 190, render: (r) => r.programInterest},
      {key: 'counselor', label: 'Counsellor', minWidth: 140, render: (r) => r.counselor},
      {key: 'followUpDate', label: 'Due Date', minWidth: 120, sortable: true, sortAccessor: (r) => r.followUpDate, render: (r) => <span className="font-mono text-[12px]">{r.followUpDate}</span>},
      {key: 'stage', label: 'Stage', minWidth: 120, render: (r) => <StatusText label={r.stage} tone={r.stage === 'Enrolled' ? 'success' : r.stage === 'Lost' ? 'danger' : 'info'} />},
      {
        key: 'action',
        label: 'Action',
        minWidth: 150,
        render: (r) => (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onUpdateLeadStage(r.id, r.stage === 'Inquiry' ? 'Contacted' : 'Campus Visit');
              onNotify(`Logged follow-up for ${r.name}.`);
            }}
          >
            Mark contacted
          </Button>
        ),
      },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Follow-ups'}]}
          title="Follow-ups"
          description="Chronological callback and campus tour schedule across all admission counsellors."
        />
        <DataTable
          tableId="adm-followups"
          data={sorted}
          columns={columns}
          searchPlaceholder="Search leads or counsellors..."
          searchAccessor={(r) => `${r.name} ${r.counselor} ${r.programInterest}`}
          exportFileName="follow-ups.csv"
        />
      </div>
    );
  }

  if (path === '/admissions/applications') {
    const apps = leads.filter((l) => l.stage === 'Applied' || l.stage === 'Enrolled' || l.stage === 'Campus Visit');
    const columns: DataTableColumn<CrmLead>[] = [
      {key: 'name', label: 'Applicant', minWidth: 190, render: (r) => (<div><p className="font-medium">{r.name}</p><p className="text-[12px] text-[var(--text-secondary)]">{r.email}</p></div>)},
      {key: 'programInterest', label: 'Program', minWidth: 190, render: (r) => r.programInterest},
      {key: 'source', label: 'Channel', minWidth: 130, render: (r) => r.source},
      {key: 'expectedValue', label: 'Fee Value', align: 'right', minWidth: 110, render: (r) => formatCurrency(r.expectedValue)},
      {key: 'stage', label: 'Status', minWidth: 120, render: (r) => <StatusText label={r.stage} tone={r.stage === 'Enrolled' ? 'success' : 'info'} />},
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Applications'}]}
          title="Applications"
          description="Review submitted candidate applications, review status, and move applicants to enrolled."
          primaryAction={<Button variant="primary" onClick={() => onNavigate('/students/new')}>Enroll student</Button>}
        />
        <DataTable
          tableId="adm-applications"
          data={apps}
          columns={columns}
          searchPlaceholder="Search applicants..."
          searchAccessor={(r) => `${r.name} ${r.email} ${r.programInterest}`}
          rowActions={[
            {
              label: 'Mark Enrolled',
              onClick: (row) => {
                onUpdateLeadStage(row.id, 'Enrolled');
                onNotify(`${row.name} marked as Enrolled.`);
              },
            },
          ]}
          exportFileName="applications.csv"
        />
      </div>
    );
  }

  if (path === '/admissions/forms') {
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Application Forms'}]}
          title="Application Forms"
          description="Shareable public intake forms connected directly to your admissions pipeline."
          secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/application-status')}>Status tracker</Button>}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {APPLICATION_FORMS.map((f) => (
            <div key={f.slug} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">{f.title}</h2>
                  <StatusText label={f.status} tone={f.status === 'Live' ? 'success' : 'neutral'} showIcon={false} />
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] mt-1">{f.program}</p>
                <div className="mt-3 flex items-center gap-4 text-[12px] text-[var(--text-secondary)] tabular-nums">
                  <span>{f.submissions} submissions</span>
                  <span>·</span>
                  <span>Application fee {formatCurrency(f.fee)}</span>
                </div>
              </div>
              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[var(--text-muted)] truncate">/apply/{f.slug}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<LinkIcon className="w-3.5 h-3.5" />}
                  onClick={() => onNavigate(`/apply/${f.slug}`)}
                >
                  Open form
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (path === '/admissions/documents') {
    const columns: DataTableColumn<(typeof docs)[number]>[] = [
      {key: 'applicant', label: 'Applicant', minWidth: 160, render: (r) => <span className="font-medium">{r.applicant}</span>},
      {key: 'program', label: 'Program', minWidth: 180, render: (r) => r.program},
      {key: 'docName', label: 'Document', minWidth: 210, render: (r) => <span className="font-mono text-[12px]">{r.docName}</span>},
      {key: 'submittedAt', label: 'Submitted', minWidth: 110, render: (r) => <span className="font-mono text-[12px]">{r.submittedAt}</span>},
      {
        key: 'status',
        label: 'Status',
        minWidth: 110,
        render: (r) => (
          <StatusText
            label={r.status}
            tone={r.status === 'Verified' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'}
          />
        ),
      },
      {
        key: 'actions',
        label: 'Review',
        minWidth: 180,
        render: (r) => (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />}
              onClick={() => {
                setDocs((prev) => prev.map((d) => (d.id === r.id ? {...d, status: 'Verified'} : d)));
                onNotify(`Verified ${r.docName}.`);
              }}
            >
              Verify
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />}
              onClick={() => {
                setDocs((prev) => prev.map((d) => (d.id === r.id ? {...d, status: 'Rejected'} : d)));
                onNotify(`Requested re-upload for ${r.docName}.`, 'info');
              }}
            >
              Reject
            </Button>
          </div>
        ),
      },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Document Verification'}]}
          title="Document Verification"
          description="Verify transcripts, ID proofs, and entrance scorecards before confirming seat offers."
        />
        <DataTable
          tableId="adm-documents"
          data={docs}
          columns={columns}
          searchPlaceholder="Search applicants or filenames..."
          searchAccessor={(r) => `${r.applicant} ${r.docName} ${r.program}`}
          exportFileName="applicant-documents.csv"
        />
      </div>
    );
  }

  if (path === '/admissions/seats') {
    const seatRows = programs.map((p, idx) => {
      const filled = Math.min(p.intake, Math.round(p.intake * (0.62 + (idx % 3) * 0.14)));
      return {...p, filled, remaining: p.intake - filled};
    });
    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Seat Allocation'}]}
          title="Seat Allocation"
          description="Monitor approved program intake versus confirmed admissions for the active cycle."
        />
        <StatStrip
          items={[
            {label: 'Total intake seats', value: String(seatRows.reduce((s, r) => s + r.intake, 0))},
            {label: 'Seats allocated', value: String(seatRows.reduce((s, r) => s + r.filled, 0))},
            {label: 'Seats remaining', value: String(seatRows.reduce((s, r) => s + r.remaining, 0))},
            {label: 'Active programs', value: String(seatRows.length)},
          ]}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {seatRows.map((p) => {
            const pct = Math.round((p.filled / p.intake) * 100);
            return (
              <div key={p.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="sm:w-64 min-w-0">
                  <p className="text-[14px] font-medium text-[var(--text-primary)] truncate">{p.name}</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{p.department} · {p.level}</p>
                </div>
                <div className="flex-1 flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-[var(--bg-hover)] overflow-hidden">
                    <div
                      className={`h-full ${pct >= 90 ? 'bg-[var(--warning)]' : 'bg-[var(--primary)]'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                  <span className="text-[12px] font-mono tabular-nums text-[var(--text-secondary)] w-10 text-right">{pct}%</span>
                </div>
                <div className="text-[13px] font-mono tabular-nums text-[var(--text-primary)] sm:w-44 sm:text-right">
                  {p.filled} / {p.intake} filled ({p.remaining} open)
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // /admissions/reports
  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Admissions', onClick: () => onNavigate('/admissions/dashboard')}, {label: 'Admission Reports'}]}
        title="Admission Reports"
        description="Channel attribution, conversion velocity, and program demand summaries."
        primaryAction={<Button variant="primary" onClick={() => onNavigate('/dashboard/analytics')}>Full analytics</Button>}
      />
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)] mb-4">Leads by Stage</h2>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stageData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
              <CartesianGrid stroke={gridColor} vertical={false} />
              <XAxis dataKey="stage" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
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
