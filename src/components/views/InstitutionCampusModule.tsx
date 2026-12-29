import {useMemo, useState} from 'react';
import {Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {Archive, Building2, Edit3, Eye, Globe, Mail, MapPin, Phone, Plus, RotateCcw, ShieldAlert, Trash2} from 'lucide-react';
import type {OrgCampus, OrgInstitution} from '../../types/academicOrg';
import type {CampusId, ThemeMode} from '../../types';
import {
  checkCampusDeleteDependencies,
  checkInstitutionDeleteDependencies,
  isDuplicateCode,
  normalizeCode,
  type DependencyContext,
} from '../../utils/academicOrgLogic';
import {formatCurrency} from '../../utils/campusLogic';
import {DataTable, type DataTableColumn} from '../ui/DataTable';
import {FileUploadDropzone, FormField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Dialog, Drawer, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface InstitutionCampusModuleProps {
  path: string;
  theme: ThemeMode;
  activeCampusId: CampusId;
  onCampusSwitch: (campusId: CampusId) => void;
  institutions: OrgInstitution[];
  onInstitutionsChange: (next: OrgInstitution[]) => void;
  campuses: OrgCampus[];
  onCampusesChange: (next: OrgCampus[]) => void;
  depCtx: DependencyContext;
  transactions: Array<{campusId: string; amount: number; status: string}>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const EMPTY_INST: Omit<OrgInstitution, 'id'> = {
  name: '',
  code: '',
  type: 'Autonomous Institute',
  affiliatedUniversity: '',
  establishmentYear: 2026,
  registrationNumber: '',
  logoDataUrl: undefined,
  website: '',
  email: '',
  phone: '',
  address: '',
  country: 'India',
  state: '',
  district: '',
  city: '',
  pinCode: '',
  principalName: '',
  status: 'Active',
};

const EMPTY_CAMPUS: Omit<OrgCampus, 'id'> = {
  name: '',
  code: '',
  institutionId: '',
  director: '',
  email: '',
  phone: '',
  address: '',
  latitude: 12.9716,
  longitude: 77.5946,
  capacity: 500,
  status: 'Active',
};

export function InstitutionCampusModule({
  path,
  theme,
  activeCampusId,
  onCampusSwitch,
  institutions,
  onInstitutionsChange,
  campuses,
  onCampusesChange,
  depCtx,
  transactions,
  onNavigate,
  onNotify,
}: InstitutionCampusModuleProps) {
  const [instDrawerOpen, setInstDrawerOpen] = useState(false);
  const [editingInstId, setEditingInstId] = useState<string | null>(null);
  const [instForm, setInstForm] = useState<Omit<OrgInstitution, 'id'>>(EMPTY_INST);
  const [instErrors, setInstErrors] = useState<Record<string, string>>({});

  const [campusDrawerOpen, setCampusDrawerOpen] = useState(false);
  const [editingCampusId, setEditingCampusId] = useState<string | null>(null);
  const [campusForm, setCampusForm] = useState<Omit<OrgCampus, 'id'>>({...EMPTY_CAMPUS, institutionId: institutions[0]?.id ?? ''});
  const [campusErrors, setCampusErrors] = useState<Record<string, string>>({});

  const [detailCampus, setDetailCampus] = useState<OrgCampus | null>(null);
  const [blockedDialog, setBlockedDialog] = useState<{title: string; entityName: string; reasons: string[]} | null>(null);
  const [compareMode, setCompareMode] = useState(false);

  const gridColor = theme === 'dark' ? '#293548' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#94A3B8' : '#64748B';

  const campusStats = useMemo(() => {
    return campuses.map((c) => {
      const students = depCtx.students.filter((s) => s.campusId === c.id).length;
      const faculty = depCtx.faculty.filter((f) => f.campusId === c.id).length;
      const depts = depCtx.departments.filter((d) => d.campusId === c.id).length;
      const leads = depCtx.leads.filter((l) => l.campusId === c.id).length;
      const revenue = transactions
        .filter((t) => t.campusId === c.id && t.status === 'Settled')
        .reduce((s, t) => s + t.amount, 0);
      const institutionName = institutions.find((i) => i.id === c.institutionId)?.name ?? 'Unlinked';
      return {
        ...c,
        students,
        faculty,
        depts,
        leads,
        revenue,
        institutionName,
        utilization: c.capacity > 0 ? Math.min(100, Math.round((students / c.capacity) * 100)) : 0,
      };
    });
  }, [campuses, depCtx, transactions, institutions]);

  const openCreateInst = () => {
    setEditingInstId(null);
    setInstForm(EMPTY_INST);
    setInstErrors({});
    setInstDrawerOpen(true);
  };

  const openEditInst = (inst: OrgInstitution) => {
    setEditingInstId(inst.id);
    const {id: _id, ...rest} = inst;
    setInstForm(rest);
    setInstErrors({});
    setInstDrawerOpen(true);
  };

  const saveInstitution = () => {
    const errs: Record<string, string> = {};
    if (!instForm.name.trim()) errs.name = 'Institution name is required.';
    if (!instForm.code.trim()) errs.code = 'Institution code is required.';
    else if (isDuplicateCode(institutions, instForm.code, editingInstId ?? undefined)) {
      errs.code = `Code "${normalizeCode(instForm.code)}" already exists.`;
    }
    if (!instForm.email.includes('@')) errs.email = 'Enter a valid official email.';
    setInstErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload: OrgInstitution = {
      ...instForm,
      id: editingInstId ?? `inst-${Date.now()}`,
      name: instForm.name.trim(),
      code: normalizeCode(instForm.code),
      establishmentYear: Number(instForm.establishmentYear) || new Date().getFullYear(),
    };
    if (editingInstId) {
      onInstitutionsChange(institutions.map((i) => (i.id === editingInstId ? payload : i)));
      onNotify(`Updated institution ${payload.name}.`);
    } else {
      onInstitutionsChange([payload, ...institutions]);
      onNotify(`Created institution ${payload.name}.`);
    }
    setInstDrawerOpen(false);
  };

  const tryDeleteInst = (inst: OrgInstitution) => {
    const check = checkInstitutionDeleteDependencies(inst, depCtx);
    if (!check.allowed) {
      setBlockedDialog({title: 'Cannot delete institution', entityName: inst.name, reasons: check.reasons});
      return;
    }
    onInstitutionsChange(institutions.filter((i) => i.id !== inst.id));
    onNotify(`Deleted institution ${inst.name}.`, 'info');
  };

  const openCreateCampus = () => {
    setEditingCampusId(null);
    setCampusForm({...EMPTY_CAMPUS, institutionId: institutions[0]?.id ?? ''});
    setCampusErrors({});
    setCampusDrawerOpen(true);
  };

  const openEditCampus = (campus: OrgCampus) => {
    setEditingCampusId(campus.id);
    const {id: _id, ...rest} = campus;
    setCampusForm(rest);
    setCampusErrors({});
    setCampusDrawerOpen(true);
  };

  const saveCampus = () => {
    const errs: Record<string, string> = {};
    if (!campusForm.name.trim()) errs.name = 'Campus name is required.';
    if (!campusForm.code.trim()) errs.code = 'Campus code is required.';
    else if (isDuplicateCode(campuses, campusForm.code, editingCampusId ?? undefined)) {
      errs.code = `Code "${normalizeCode(campusForm.code)}" already exists.`;
    }
    if (!campusForm.institutionId) errs.institutionId = 'Select a parent institution.';
    if (!campusForm.email.includes('@')) errs.email = 'Enter a valid official email.';
    if (Number(campusForm.capacity) <= 0) errs.capacity = 'Capacity must be greater than 0.';
    setCampusErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload: OrgCampus = {
      ...campusForm,
      id: editingCampusId ?? `cmp-${Date.now()}`,
      name: campusForm.name.trim(),
      code: normalizeCode(campusForm.code),
      capacity: Number(campusForm.capacity) || 500,
      latitude: Number(campusForm.latitude) || 0,
      longitude: Number(campusForm.longitude) || 0,
    };
    if (editingCampusId) {
      onCampusesChange(campuses.map((c) => (c.id === editingCampusId ? payload : c)));
      onNotify(`Updated campus ${payload.name}.`);
    } else {
      onCampusesChange([...campuses, payload]);
      onNotify(`Created campus ${payload.name}.`);
    }
    setCampusDrawerOpen(false);
  };

  const tryDeleteCampus = (campus: OrgCampus) => {
    const check = checkCampusDeleteDependencies(campus, depCtx);
    if (!check.allowed) {
      setBlockedDialog({title: 'Cannot delete campus', entityName: campus.name, reasons: check.reasons});
      return;
    }
    onCampusesChange(campuses.filter((c) => c.id !== campus.id));
    onNotify(`Deleted campus ${campus.name}.`, 'info');
  };

  // ==================== /campuses ====================
  if (path === '/campuses') {
    const columns: DataTableColumn<(typeof campusStats)[number]>[] = [
      {
        key: 'name',
        label: 'Campus',
        sortable: true,
        minWidth: 210,
        sortAccessor: (r) => r.name,
        render: (r) => (
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium text-[var(--text-primary)]">{r.name}</p>
              {activeCampusId === r.id && (
                <span className="text-[11px] font-medium text-[var(--primary)]">· Active scope</span>
              )}
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] font-mono">{r.code}</p>
          </div>
        ),
      },
      {key: 'institutionName', label: 'Parent Institution', minWidth: 200, render: (r) => <span className="truncate block max-w-[200px]">{r.institutionName}</span>},
      {key: 'director', label: 'Director', minWidth: 150, render: (r) => r.director},
      {key: 'depts', label: 'Depts', align: 'right', minWidth: 70, render: (r) => r.depts},
      {key: 'capacity', label: 'Capacity', align: 'right', minWidth: 90, sortable: true, sortAccessor: (r) => r.capacity, render: (r) => r.capacity},
      {key: 'revenue', label: 'Revenue', align: 'right', minWidth: 110, sortable: true, sortAccessor: (r) => r.revenue, render: (r) => formatCurrency(r.revenue)},
      {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : 'neutral'} />},
    ];

    return (
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[{label: 'Institution', onClick: () => onNavigate('/institutions')}, {label: 'Campuses'}]}
          title="Campus Management"
          description="Create, inspect, compare, and switch active campus scopes across your institutions."
          secondaryActions={
            <Button variant="secondary" onClick={() => setCompareMode((p) => !p)}>
              {compareMode ? 'Hide comparison' : 'Compare campuses'}
            </Button>
          }
          primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreateCampus}>Add campus</Button>}
        />

        <StatStrip
          items={[
            {label: 'Active campuses', value: String(campuses.filter((c) => c.status === 'Active').length)},
            {label: 'Combined capacity', value: String(campuses.reduce((s, c) => s + c.capacity, 0))},
            {label: 'Tracked departments', value: String(depCtx.departments.length)},
            {label: 'Total settled fees', value: formatCurrency(campusStats.reduce((s, c) => s + c.revenue, 0))},
          ]}
        />

        {compareMode && (
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">Campus Comparison</h2>
              <span className="text-[12px] text-[var(--text-secondary)]">Capacity vs active records</span>
            </div>
            <div className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={campusStats} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fill: tickColor, fontSize: 12}} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{background: theme === 'dark' ? '#1E293B' : '#FFFFFF', border: `1px solid ${gridColor}`, borderRadius: 6}} />
                  <Bar dataKey="capacity" name="Seat Capacity" fill={theme === 'dark' ? '#334155' : '#CBD5E1'} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="students" name="Students" fill={theme === 'dark' ? '#60A5FA' : '#2563EB'} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="faculty" name="Faculty" fill="#16A34A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="leads" name="CRM Leads" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-subtle)]">
              {campusStats.map((cs) => (
                <div key={cs.id} className="p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-1.5 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{cs.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (cs.id === 'main' || cs.id === 'north' || cs.id === 'science') {
                          onCampusSwitch(cs.id);
                          onNotify(`Switched global scope to ${cs.name}.`, 'info');
                        }
                      }}
                      className="text-[12px] text-[var(--primary)] hover:underline"
                    >
                      Switch scope
                    </button>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    {cs.depts} depts · {cs.students} students · {cs.faculty} faculty
                  </p>
                  <p className="font-mono text-[12px] text-[var(--text-primary)]">
                    Revenue {formatCurrency(cs.revenue)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <DataTable
          tableId="org-campuses"
          data={campusStats}
          columns={columns}
          searchPlaceholder="Search campuses, codes, or directors..."
          searchAccessor={(r) => `${r.name} ${r.code} ${r.director} ${r.institutionName} ${r.address}`}
          filters={[
            {
              key: 'status',
              label: 'Status',
              options: [{value: 'Active', label: 'Active'}, {value: 'Archived', label: 'Archived'}],
              predicate: (r, v) => r.status === v,
            },
            {
              key: 'inst',
              label: 'Institution',
              options: institutions.map((i) => ({value: i.id, label: i.name})),
              predicate: (r, v) => r.institutionId === v,
            },
          ]}
          onRowClick={(row) => setDetailCampus(row)}
          rowActions={[
            {label: 'View details', icon: <Eye className="w-3.5 h-3.5" />, onClick: (r) => setDetailCampus(r)},
            {label: 'Edit campus', icon: <Edit3 className="w-3.5 h-3.5" />, onClick: (r) => openEditCampus(r)},
            {
              label: 'Archive / Restore',
              icon: <Archive className="w-3.5 h-3.5" />,
              onClick: (r) => {
                const next = r.status === 'Active' ? 'Archived' : 'Active';
                onCampusesChange(campuses.map((c) => (c.id === r.id ? {...c, status: next} : c)));
                onNotify(`${next === 'Archived' ? 'Archived' : 'Restored'} ${r.name}.`, 'info');
              },
            },
            {label: 'Delete', danger: true, icon: <Trash2 className="w-3.5 h-3.5" />, onClick: (r) => tryDeleteCampus(r)},
          ]}
          exportFileName="campuses.csv"
        />

        {/* Campus Detail Drawer */}
        <Drawer
          open={!!detailCampus}
          onClose={() => setDetailCampus(null)}
          title={detailCampus?.name ?? 'Campus'}
          subtitle={detailCampus ? `${detailCampus.code} · ${detailCampus.status}` : undefined}
          footer={
            detailCampus ? (
              <>
                <Button variant="secondary" onClick={() => {openEditCampus(detailCampus); setDetailCampus(null);}}>Edit campus</Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    if (detailCampus.id === 'main' || detailCampus.id === 'north' || detailCampus.id === 'science') {
                      onCampusSwitch(detailCampus.id);
                      onNotify(`Global workspace switched to ${detailCampus.name}.`);
                    }
                    setDetailCampus(null);
                  }}
                >
                  Switch to this campus
                </Button>
              </>
            ) : undefined
          }
        >
          {detailCampus && (() => {
            const st = campusStats.find((c) => c.id === detailCampus.id);
            return (
              <div className="space-y-5 text-[13px]">
                <StatStrip
                  items={[
                    {label: 'Students', value: String(st?.students ?? 0)},
                    {label: 'Faculty', value: String(st?.faculty ?? 0)},
                    {label: 'Departments', value: String(st?.depts ?? 0)},
                    {label: 'Capacity', value: String(detailCampus.capacity)},
                  ]}
                />
                <dl className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-md">
                  {[
                    ['Parent Institution', st?.institutionName ?? '—'],
                    ['Campus Director', detailCampus.director],
                    ['Official Email', detailCampus.email],
                    ['Phone Number', detailCampus.phone],
                    ['Address', detailCampus.address],
                    ['Coordinates', `${detailCampus.latitude.toFixed(4)}, ${detailCampus.longitude.toFixed(4)}`],
                  ].map(([k, v]) => (
                    <div key={k} className="px-4 py-2.5 flex justify-between gap-4">
                      <dt className="text-[var(--text-secondary)] shrink-0">{k}</dt>
                      <dd className="text-[var(--text-primary)] font-medium text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })()}
        </Drawer>

        {/* Campus Create / Edit Drawer */}
        <Drawer
          open={campusDrawerOpen}
          onClose={() => setCampusDrawerOpen(false)}
          title={editingCampusId ? 'Edit campus' : 'Create campus'}
          widthClass="sm:max-w-[580px]"
          footer={
            <>
              <Button variant="secondary" onClick={() => setCampusDrawerOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={saveCampus}>{editingCampusId ? 'Save changes' : 'Create campus'}</Button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Campus Name" required error={campusErrors.name}>
              <TextInput value={campusForm.name} onChange={(e) => setCampusForm((f) => ({...f, name: e.target.value}))} error={!!campusErrors.name} />
            </FormField>
            <FormField label="Campus Code" required error={campusErrors.code} hint="Must be unique">
              <TextInput value={campusForm.code} onChange={(e) => setCampusForm((f) => ({...f, code: e.target.value}))} placeholder="GV-WEST" error={!!campusErrors.code} className="font-mono uppercase" />
            </FormField>
            <FormField label="Parent Institution" required error={campusErrors.institutionId}>
              <select value={campusForm.institutionId} onChange={(e) => setCampusForm((f) => ({...f, institutionId: e.target.value}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option value="">Select institution</option>
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({i.code})</option>
                ))}
              </select>
            </FormField>
            <FormField label="Campus Director">
              <TextInput value={campusForm.director} onChange={(e) => setCampusForm((f) => ({...f, director: e.target.value}))} />
            </FormField>
            <FormField label="Official Email" required error={campusErrors.email}>
              <TextInput type="email" value={campusForm.email} onChange={(e) => setCampusForm((f) => ({...f, email: e.target.value}))} error={!!campusErrors.email} />
            </FormField>
            <FormField label="Phone Number">
              <TextInput value={campusForm.phone} onChange={(e) => setCampusForm((f) => ({...f, phone: e.target.value}))} />
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Address">
                <TextArea rows={2} value={campusForm.address} onChange={(e) => setCampusForm((f) => ({...f, address: e.target.value}))} />
              </FormField>
            </div>
            <FormField label="Latitude">
              <TextInput type="number" step="0.0001" value={campusForm.latitude} onChange={(e) => setCampusForm((f) => ({...f, latitude: Number(e.target.value)}))} className="font-mono" />
            </FormField>
            <FormField label="Longitude">
              <TextInput type="number" step="0.0001" value={campusForm.longitude} onChange={(e) => setCampusForm((f) => ({...f, longitude: Number(e.target.value)}))} className="font-mono" />
            </FormField>
            <FormField label="Campus Capacity" required error={campusErrors.capacity}>
              <TextInput type="number" value={campusForm.capacity} onChange={(e) => setCampusForm((f) => ({...f, capacity: Number(e.target.value)}))} error={!!campusErrors.capacity} />
            </FormField>
            <FormField label="Active Status">
              <select value={campusForm.status} onChange={(e) => setCampusForm((f) => ({...f, status: e.target.value as OrgCampus['status']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option value="Active">Active</option>
                <option value="Archived">Archived</option>
              </select>
            </FormField>
          </div>
        </Drawer>

        <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
      </div>
    );
  }

  // ==================== /institutions ====================
  const instColumns: DataTableColumn<OrgInstitution>[] = [
    {
      key: 'name',
      label: 'Institution',
      sortable: true,
      sortAccessor: (r) => r.name,
      minWidth: 260,
      render: (r) => (
        <div className="flex items-center gap-3">
          {r.logoDataUrl ? (
            <img src={r.logoDataUrl} alt={r.name} className="w-8 h-8 rounded object-cover border border-[var(--border-default)] shrink-0" />
          ) : (
            <span className="w-8 h-8 rounded bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="font-medium text-[var(--text-primary)] truncate">{r.name}</p>
            <p className="text-[12px] text-[var(--text-secondary)] font-mono">{r.code} · Est. {r.establishmentYear}</p>
          </div>
        </div>
      ),
    },
    {key: 'type', label: 'Type', minWidth: 150, render: (r) => r.type},
    {key: 'city', label: 'Location', minWidth: 150, render: (r) => `${r.city}, ${r.state}`},
    {key: 'principalName', label: 'Principal', minWidth: 150, render: (r) => r.principalName},
    {
      key: 'campuses',
      label: 'Campuses',
      align: 'right',
      minWidth: 90,
      render: (r) => campuses.filter((c) => c.institutionId === r.id).length,
    },
    {key: 'status', label: 'Status', minWidth: 100, render: (r) => <StatusText label={r.status} tone={r.status === 'Active' ? 'success' : 'neutral'} />},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{label: 'Institution'}, {label: 'Institution Management'}]}
        title="Institution Management"
        description="Configure parent legal entities, accreditation details, official contacts, and linked campuses."
        secondaryActions={<Button variant="secondary" onClick={() => onNavigate('/campuses')}>Manage campuses</Button>}
        primaryAction={<Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreateInst}>Add institution</Button>}
      />

      <StatStrip
        items={[
          {label: 'Active institutions', value: String(institutions.filter((i) => i.status === 'Active').length)},
          {label: 'Linked campuses', value: String(campuses.length)},
          {label: 'Departments', value: String(depCtx.departments.length)},
          {label: 'Programs', value: String(depCtx.programs.length)},
        ]}
      />

      {/* Quick overview strip of active institution profile cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {institutions.slice(0, 2).map((inst) => (
          <div key={inst.id} className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {inst.logoDataUrl ? (
                  <img src={inst.logoDataUrl} alt={inst.name} className="w-10 h-10 rounded-md object-cover border border-[var(--border-default)]" />
                ) : (
                  <span className="w-10 h-10 rounded-md bg-[var(--primary-light)] text-[var(--primary)] font-semibold text-[13px] flex items-center justify-center shrink-0">
                    {inst.code.slice(0, 2)}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[var(--text-primary)] truncate">{inst.name}</p>
                  <p className="text-[12px] text-[var(--text-secondary)]">{inst.type} · {inst.affiliatedUniversity || 'Autonomous'}</p>
                </div>
              </div>
              <StatusText label={inst.status} tone={inst.status === 'Active' ? 'success' : 'neutral'} showIcon={false} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px] text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
              <span className="inline-flex items-center gap-1.5 truncate"><Mail className="w-3.5 h-3.5 shrink-0" />{inst.email}</span>
              <span className="inline-flex items-center gap-1.5 truncate"><Phone className="w-3.5 h-3.5 shrink-0" />{inst.phone}</span>
              <span className="inline-flex items-center gap-1.5 truncate"><Globe className="w-3.5 h-3.5 shrink-0" />{inst.website || '—'}</span>
              <span className="inline-flex items-center gap-1.5 truncate"><MapPin className="w-3.5 h-3.5 shrink-0" />{inst.city}, {inst.state} {inst.pinCode}</span>
            </div>
          </div>
        ))}
      </div>

      <DataTable
        tableId="org-institutions"
        data={institutions}
        columns={instColumns}
        searchPlaceholder="Search institutions, codes, cities, or principals..."
        searchAccessor={(r) => `${r.name} ${r.code} ${r.city} ${r.state} ${r.principalName} ${r.registrationNumber}`}
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: [{value: 'Active', label: 'Active'}, {value: 'Archived', label: 'Archived'}],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'type',
            label: 'Type',
            options: ['University', 'Autonomous Institute', 'Affiliated College', 'Business School', 'Polytechnic'].map((t) => ({value: t, label: t})),
            predicate: (r, v) => r.type === v,
          },
        ]}
        rowActions={[
          {label: 'Edit institution', icon: <Edit3 className="w-3.5 h-3.5" />, onClick: (r) => openEditInst(r)},
          {
            label: 'Archive / Restore',
            icon: <RotateCcw className="w-3.5 h-3.5" />,
            onClick: (r) => {
              const next = r.status === 'Active' ? 'Archived' : 'Active';
              onInstitutionsChange(institutions.map((i) => (i.id === r.id ? {...i, status: next} : i)));
              onNotify(`${next === 'Archived' ? 'Archived' : 'Restored'} ${r.name}.`, 'info');
            },
          },
          {label: 'Delete', danger: true, icon: <Trash2 className="w-3.5 h-3.5" />, onClick: (r) => tryDeleteInst(r)},
        ]}
        exportFileName="institutions.csv"
      />

      {/* Institution Create / Edit Drawer with all 18 required fields + logo upload */}
      <Drawer
        open={instDrawerOpen}
        onClose={() => setInstDrawerOpen(false)}
        title={editingInstId ? 'Edit institution' : 'Create institution'}
        widthClass="sm:max-w-[640px]"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInstDrawerOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveInstitution}>{editingInstId ? 'Save changes' : 'Create institution'}</Button>
          </>
        }
      >
        <div className="space-y-5">
          <FileUploadDropzone
            label="Upload institution logo"
            accept="image/*"
            previewUrl={instForm.logoDataUrl}
            previewName={`${instForm.code || 'institution'}-logo`}
            onClear={() => setInstForm((f) => ({...f, logoDataUrl: undefined}))}
            onFilesSelected={(files) => {
              if (files[0]?.dataUrl) setInstForm((f) => ({...f, logoDataUrl: files[0].dataUrl}));
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Institution Name" required error={instErrors.name}>
              <TextInput value={instForm.name} onChange={(e) => setInstForm((f) => ({...f, name: e.target.value}))} error={!!instErrors.name} />
            </FormField>
            <FormField label="Institution Code" required error={instErrors.code} hint="Must be unique">
              <TextInput value={instForm.code} onChange={(e) => setInstForm((f) => ({...f, code: e.target.value}))} placeholder="GVIT-BLR" error={!!instErrors.code} className="font-mono uppercase" />
            </FormField>
            <FormField label="Institution Type">
              <select value={instForm.type} onChange={(e) => setInstForm((f) => ({...f, type: e.target.value as OrgInstitution['type']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option>University</option>
                <option>Autonomous Institute</option>
                <option>Affiliated College</option>
                <option>Business School</option>
                <option>Polytechnic</option>
              </select>
            </FormField>
            <FormField label="Affiliated University">
              <TextInput value={instForm.affiliatedUniversity} onChange={(e) => setInstForm((f) => ({...f, affiliatedUniversity: e.target.value}))} />
            </FormField>
            <FormField label="Establishment Year">
              <TextInput type="number" value={instForm.establishmentYear} onChange={(e) => setInstForm((f) => ({...f, establishmentYear: Number(e.target.value)}))} />
            </FormField>
            <FormField label="Registration Number">
              <TextInput value={instForm.registrationNumber} onChange={(e) => setInstForm((f) => ({...f, registrationNumber: e.target.value}))} className="font-mono" />
            </FormField>
            <FormField label="Website">
              <TextInput value={instForm.website} onChange={(e) => setInstForm((f) => ({...f, website: e.target.value}))} placeholder="https://" />
            </FormField>
            <FormField label="Official Email" required error={instErrors.email}>
              <TextInput type="email" value={instForm.email} onChange={(e) => setInstForm((f) => ({...f, email: e.target.value}))} error={!!instErrors.email} />
            </FormField>
            <FormField label="Contact Number">
              <TextInput value={instForm.phone} onChange={(e) => setInstForm((f) => ({...f, phone: e.target.value}))} />
            </FormField>
            <FormField label="Principal Name">
              <TextInput value={instForm.principalName} onChange={(e) => setInstForm((f) => ({...f, principalName: e.target.value}))} />
            </FormField>
            <div className="sm:col-span-2">
              <FormField label="Address">
                <TextArea rows={2} value={instForm.address} onChange={(e) => setInstForm((f) => ({...f, address: e.target.value}))} />
              </FormField>
            </div>
            <FormField label="Country">
              <TextInput value={instForm.country} onChange={(e) => setInstForm((f) => ({...f, country: e.target.value}))} />
            </FormField>
            <FormField label="State">
              <TextInput value={instForm.state} onChange={(e) => setInstForm((f) => ({...f, state: e.target.value}))} />
            </FormField>
            <FormField label="District">
              <TextInput value={instForm.district} onChange={(e) => setInstForm((f) => ({...f, district: e.target.value}))} />
            </FormField>
            <FormField label="City">
              <TextInput value={instForm.city} onChange={(e) => setInstForm((f) => ({...f, city: e.target.value}))} />
            </FormField>
            <FormField label="PIN Code">
              <TextInput value={instForm.pinCode} onChange={(e) => setInstForm((f) => ({...f, pinCode: e.target.value}))} className="font-mono" />
            </FormField>
            <FormField label="Status">
              <select value={instForm.status} onChange={(e) => setInstForm((f) => ({...f, status: e.target.value as OrgInstitution['status']}))} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                <option value="Active">Active</option>
                <option value="Archived">Archived</option>
              </select>
            </FormField>
          </div>
        </div>
      </Drawer>

      <BlockedDialog dialog={blockedDialog} onClose={() => setBlockedDialog(null)} />
    </div>
  );
}

export function BlockedDialog({
  dialog,
  onClose,
}: {
  dialog: {title: string; entityName: string; reasons: string[]} | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!dialog}
      onClose={onClose}
      title={dialog?.title ?? 'Action blocked'}
      description={`"${dialog?.entityName ?? ''}" cannot be deleted because active records still depend on it.`}
      maxWidthClass="max-w-md"
      footer={<Button variant="primary" onClick={onClose}>Understood</Button>}
    >
      {dialog && (
        <div className="space-y-3 text-[13px]">
          <div className="flex items-start gap-2.5 p-3 rounded-md bg-[var(--bg-elevated)] border border-[var(--warning)]/35">
            <ShieldAlert className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-[var(--text-primary)]">Blocking dependencies detected:</p>
              <ul className="mt-1.5 list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                {dialog.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Archive this record instead to hide it from new workflows while preserving historical references.
          </p>
        </div>
      )}
    </Dialog>
  );
}
