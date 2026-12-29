import {useMemo, useState} from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Download} from 'lucide-react';
import type {AdmissionLead} from '../../types/admissionCrm';
import type {ProcessedStudentResult} from '../../types/exams';
import type {LedgerTransaction} from '../../types/fees';
import type {OnlineApplication} from '../../types/onlineAdmission';
import type {SystemSettingsState} from '../../types/rbac';
import type {StudentRecord, ThemeMode} from '../../types';
import {buildCsvContent, formatPercent} from '../../utils/campusLogic';
import {
  buildAdmissionTrends,
  buildDepartmentBenchmarks,
  buildLiveConversionFunnel,
  buildLiveGradeDistribution,
  buildMonthlyFeeSeries,
} from '../../utils/integrationMetrics';
import {formatSystemCurrency} from '../../utils/rbacLogic';
import {Button, PageHeader, StatStrip} from '../ui/Primitives';

export function AnalyticsView({
  theme,
  session,
  students = [],
  admissionLeads = [],
  onlineApplications = [],
  feeLedger = [],
  examResults = [],
  currency = 'INR',
}: {
  theme: ThemeMode;
  session: string;
  students?: StudentRecord[];
  admissionLeads?: AdmissionLead[];
  onlineApplications?: OnlineApplication[];
  feeLedger?: LedgerTransaction[];
  examResults?: ProcessedStudentResult[];
  currency?: SystemSettingsState['currency'];
}) {
  const [range, setRange] = useState<'6m' | '3m'>('6m');
  const fmtMoney = (v: number) => formatSystemCurrency(v, currency);

  const liveMeanAtt = students.length
    ? students.reduce((sum, s) => sum + s.attendanceRate, 0) / students.length
    : 0;

  const enrollSeries = useMemo(() => buildAdmissionTrends(admissionLeads, onlineApplications), [admissionLeads, onlineApplications]);
  const revSeries = useMemo(() => buildMonthlyFeeSeries(feeLedger, students), [feeLedger, students]);
  const funnelData = useMemo(() => buildLiveConversionFunnel(admissionLeads, onlineApplications), [admissionLeads, onlineApplications]);
  const deptBenchmarks = useMemo(() => buildDepartmentBenchmarks(students), [students]);
  const gradeData = useMemo(() => buildLiveGradeDistribution(examResults), [examResults]);

  const enrollData = range === '3m' ? enrollSeries.slice(-3) : enrollSeries;
  const revData = range === '3m' ? revSeries.slice(-3) : revSeries;

  const totalCollected = revSeries.reduce((s, r) => s + r.collected, 0);
  const confirmedCount = funnelData[3]?.count ?? 0;
  const convRate = admissionLeads.length ? Math.round((confirmedCount / admissionLeads.length) * 1000) / 10 : 0;

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';
  const primary = theme === 'dark' ? '#60A5FA' : '#2563EB';
  const indigo = theme === 'dark' ? '#818CF8' : '#4F46E5';
  const success = theme === 'dark' ? '#4ADE80' : '#16A34A';

  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1E293B' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: '6px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F8FAFC' : '#0F172A',
  };

  const handleExport = () => {
    const csv = buildCsvContent(
      ['Department', 'Students', 'Attendance (%)', 'Mean GPA'],
      deptBenchmarks.map((d) => [d.department, d.students, d.attendance, d.avgGpa]),
    );
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gyanvani-live-analytics.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{label: 'Workspace'}, {label: 'Analytics'}]}
        title="Executive Analytics"
        description={`Live cross-module metrics for session ${session} derived directly from admissions, SIS, attendance, fee ledger, and exam records.`}
        secondaryActions={
          <div className="inline-flex items-center p-0.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)]">
            <button
              type="button"
              onClick={() => setRange('3m')}
              aria-pressed={range === '3m'}
              className={`h-8 px-3 rounded text-[13px] font-medium ${range === '3m' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              Last 3M
            </button>
            <button
              type="button"
              onClick={() => setRange('6m')}
              aria-pressed={range === '6m'}
              className={`h-8 px-3 rounded text-[13px] font-medium ${range === '6m' ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'}`}
            >
              All
            </button>
          </div>
        }
        primaryAction={
          <Button variant="secondary" icon={<Download className="w-4 h-4" />} onClick={handleExport}>
            Export CSV
          </Button>
        }
      />

      <StatStrip
        items={[
          {label: 'Total enrolled (Live)', value: String(students.length), delta: 'SIS registry', deltaTone: 'neutral'},
          {label: 'Lead-to-enroll rate', value: `${convRate.toFixed(1)}%`, delta: `${confirmedCount} of ${admissionLeads.length} leads`, deltaTone: 'positive'},
          {label: 'Mean campus attendance', value: formatPercent(liveMeanAtt, 1), delta: 'Live average', deltaTone: liveMeanAtt >= 75 ? 'positive' : 'negative'},
          {label: `Total settled (${currency})`, value: fmtMoney(totalCollected), delta: 'Ledger verified', deltaTone: 'neutral'},
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Admissions activity by month</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-4">Inquiries vs applications & confirmations</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={enrollData} margin={{top: 6, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="inquiries" name="Inquiries" stroke={primary} strokeWidth={2} dot={{r: 3}} />
                <Line type="monotone" dataKey="applications" name="Applications" stroke={indigo} strokeWidth={1.5} strokeDasharray="4 4" dot={{r: 2.5}} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Admissions conversion funnel</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-4">Live inquiry progression to confirmed seats</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData} layout="vertical" margin={{top: 6, right: 16, left: 20, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="stage" width={92} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Count" fill={primary} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Collections vs receivables ({currency})</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-4">Derived from integer-paise fee ledger</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revData} margin={{top: 6, right: 12, left: -8, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => fmtMoney(Number(v ?? 0))} />
                <Area type="monotone" dataKey="collected" name="Collected" stroke={success} fill={success} fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="pending" name="Pending" stroke={indigo} fill={indigo} fillOpacity={0.08} strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Grade distribution</h2>
          <p className="text-[12px] text-[var(--text-secondary)] mb-4">Evaluated subjects from examination records</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gradeData} margin={{top: 6, right: 12, left: -12, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="grade" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Papers" fill={indigo} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-default)]">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">Department benchmarks (Live SIS)</h2>
        </div>
        <div className="overflow-x-auto gv-scroll">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
              <tr>
                <th className="px-5 py-2.5 font-medium">Department</th>
                <th className="px-5 py-2.5 font-medium text-right">Students</th>
                <th className="px-5 py-2.5 font-medium text-right">Attendance</th>
                <th className="px-5 py-2.5 font-medium text-right">Mean GPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {deptBenchmarks.map((d) => (
                <tr key={d.department} className="hover:bg-[var(--bg-hover)]">
                  <td className="px-5 py-3 font-medium text-[var(--text-primary)]">{d.department}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">{d.students}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">{d.attendance.toFixed(1)}%</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">{d.avgGpa.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
