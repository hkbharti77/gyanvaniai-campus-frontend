import {useState} from 'react';
import {ArrowLeft, CheckCircle2, Lock, Mail, Search, ShieldAlert} from 'lucide-react';
import {DIRECTOR_AVATAR} from '../../data/seedData';
import type {AppNotification, CrmLead, StudentRecord, TimetableSession} from '../../types';
import type {ProcessedStudentResult} from '../../types/exams';
import {formatPercent} from '../../utils/campusLogic';
import {formatINR} from '../../utils/feesLogic';
import {FormField, TextInput} from '../ui/FormControls';
import {Avatar, Button, PageHeader, StatStrip, StatusText} from '../ui/Primitives';

interface SupportingPagesProps {
  path: string;
  formSlug?: string;
  students: StudentRecord[];
  leads: CrmLead[];
  notifications: AppNotification[];
  publishedTimetable?: TimetableSession[];
  timetablePublished?: boolean;
  publishedResults?: ProcessedStudentResult[];
  pendingCorrectionsCount?: number;
  onMarkAllNotificationsRead: () => void;
  onAddLead: (lead: CrmLead) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function SupportingPages({
  path,
  formSlug,
  students,
  leads,
  notifications,
  publishedTimetable = [],
  timetablePublished = false,
  publishedResults = [],
  pendingCorrectionsCount = 0,
  onMarkAllNotificationsRead,
  onAddLead,
  onNavigate,
  onNotify,
}: SupportingPagesProps) {
  const [authEmail, setAuthEmail] = useState('dean@gyanvani.edu');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSent, setAuthSent] = useState(false);
  const [profileName, setProfileName] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('gv-user-profile') || '{}') as {name?: string};
      return saved.name || 'Dr. Anjali Rao';
    } catch {
      return 'Dr. Anjali Rao';
    }
  });
  const [profilePhone, setProfilePhone] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('gv-user-profile') || '{}') as {phone?: string};
      return saved.phone || '+91 80 4110 2201';
    } catch {
      return '+91 80 4110 2201';
    }
  });
  const [profileError, setProfileError] = useState('');
  const [appName, setAppName] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appProgram, setAppProgram] = useState('B.Tech Computer Science');
  const [appSubmitted, setAppSubmitted] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');

  if (path === '/signin' || path === '/forgot-password' || path === '/reset-password') {
    const isSignIn = path === '/signin';
    const isForgot = path === '/forgot-password';
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-7 space-y-6">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-md bg-[#2563EB] text-white font-semibold text-[13px] flex items-center justify-center">GV</span>
            <span className="text-[16px] font-semibold tracking-[-0.02em]">GyanVaniAI Campus</span>
          </div>
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em]">
              {isSignIn ? 'Sign in to workspace' : isForgot ? 'Reset your password' : 'Set a new password'}
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              {isSignIn
                ? 'Access campus administration, academics, and finance.'
                : isForgot
                  ? 'Enter your institutional email to receive a reset link.'
                  : 'Choose a strong password for your account.'}
            </p>
          </div>
          {authSent ? (
            <div className="p-4 rounded-md border border-[var(--success)]/30 bg-[var(--bg-elevated)] text-[13px] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
              <span>{isForgot ? `Reset link sent to ${authEmail}.` : 'Password updated. You can now sign in.'}</span>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                setAuthError('');
                if (isSignIn) {
                  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail.trim())) {
                    setAuthError('Enter a valid institutional email address.');
                    return;
                  }
                  if (authPassword.trim().length < 6) {
                    setAuthError('Enter a password of at least 6 characters (demo mode).');
                    return;
                  }
                  onNavigate('/dashboard');
                  onNotify('Signed in to GyanVaniAI Campus (local demo session).');
                } else if (isForgot) {
                  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail.trim())) {
                    setAuthError('Enter a valid email address to receive a reset link.');
                    return;
                  }
                  setAuthSent(true);
                } else {
                  if (authPassword.length < 8) {
                    setAuthError('New password must be at least 8 characters.');
                    return;
                  }
                  if (authPassword !== authConfirmPassword) {
                    setAuthError('Passwords do not match.');
                    return;
                  }
                  setAuthSent(true);
                }
              }}
            >
              {!path.includes('reset') && (
                <FormField label="Work email" required>
                  <TextInput type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="name@gyanvani.edu" />
                </FormField>
              )}
              {isSignIn && (
                <FormField label="Password" required>
                  <TextInput type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Enter demo password (6+ chars)" />
                </FormField>
              )}
              {path === '/reset-password' && (
                <>
                  <FormField label="New password" required>
                    <TextInput type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Minimum 8 characters" />
                  </FormField>
                  <FormField label="Confirm password" required>
                    <TextInput type="password" value={authConfirmPassword} onChange={(e) => setAuthConfirmPassword(e.target.value)} placeholder="Re-enter password" />
                  </FormField>
                </>
              )}
              {authError && (
                <p role="alert" className="text-[12px] text-[var(--danger)]">{authError}</p>
              )}
              <p className="text-[11px] text-[var(--text-muted)]">
                Demo mode: authentication runs locally without an external identity server.
              </p>
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                icon={isSignIn ? <Lock className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
              >
                {isSignIn ? 'Sign in' : isForgot ? 'Send reset link' : 'Update password'}
              </Button>
            </form>
          )}
          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[12px]">
            {isSignIn ? (
              <button type="button" onClick={() => {setAuthSent(false); onNavigate('/forgot-password');}} className="text-[var(--primary)] hover:underline">Forgot password?</button>
            ) : (
              <button type="button" onClick={() => {setAuthSent(false); onNavigate('/signin');}} className="text-[var(--primary)] hover:underline">Back to sign in</button>
            )}
            <button type="button" onClick={() => onNavigate('/dashboard')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Return to dashboard</button>
          </div>
        </div>
      </div>
    );
  }

  if (path === '/access-denied') {
    return (
      <div className="py-16 max-w-lg mx-auto text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] flex items-center justify-center text-[var(--danger)]">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-[22px] font-semibold">Access Restricted</h1>
        <p className="text-[14px] text-[var(--text-secondary)]">
          Your current preview role does not have permission to view this route. Switch roles from the profile menu or return to your home workspace.
        </p>
        <div className="pt-2 flex items-center justify-center gap-2">
          <Button variant="primary" onClick={() => onNavigate('/dashboard')}>Go to dashboard</Button>
          <Button variant="secondary" onClick={() => onNavigate('/profile')}>My profile</Button>
        </div>
      </div>
    );
  }

  if (path === '/profile') {
    return (
      <div className="space-y-5 max-w-2xl">
        <PageHeader breadcrumbs={[{label: 'Account'}, {label: 'My Profile'}]} title="My Profile" description="Manage your personal contact information and campus preferences." />
        <form
          className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!profileName.trim()) {
              setProfileError('Full name is required.');
              return;
            }
            if (!/^[+\d][\d\s-]{7,18}$/.test(profilePhone.trim())) {
              setProfileError('Enter a valid phone number.');
              return;
            }
            setProfileError('');
            try {
              localStorage.setItem('gv-user-profile', JSON.stringify({name: profileName.trim(), phone: profilePhone.trim()}));
            } catch {
              // ignore storage quota errors
            }
            onNotify('Profile details saved locally.');
          }}
        >
          <div className="flex items-center gap-4">
            <Avatar name={profileName} src={DIRECTOR_AVATAR} size="xl" />
            <div>
              <h2 className="text-[18px] font-semibold">{profileName}</h2>
              <p className="text-[13px] text-[var(--text-secondary)]">Campus Director · dean@gyanvani.edu</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full name" required>
              <TextInput value={profileName} onChange={(e) => setProfileName(e.target.value)} />
            </FormField>
            <FormField label="Phone" required>
              <TextInput value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} />
            </FormField>
          </div>
          {profileError && <p role="alert" className="text-[12px] text-[var(--danger)]">{profileError}</p>}
          <div className="pt-4 border-t border-[var(--border-subtle)] flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => {setProfileName('Dr. Anjali Rao'); setProfilePhone('+91 80 4110 2201'); setProfileError('');}}>Reset</Button>
            <Button type="submit" variant="primary">Save changes</Button>
          </div>
        </form>
      </div>
    );
  }

  if (path === '/notifications') {
    return (
      <div className="space-y-5 max-w-3xl">
        <PageHeader
          breadcrumbs={[{label: 'Support'}, {label: 'Notifications'}]}
          title="Notifications"
          description="Operational alerts across admissions, fee collections, and attendance."
          primaryAction={<Button variant="secondary" onClick={onMarkAllNotificationsRead}>Mark all read</Button>}
        />
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg divide-y divide-[var(--border-subtle)]">
          {notifications.map((n) => (
            <div key={n.id} className={`px-5 py-4 flex items-start justify-between gap-4 ${!n.read ? 'bg-[var(--primary-light)]/40' : ''}`}>
              <div>
                <p className="text-[14px] font-medium">{n.title}</p>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">{n.description}</p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">{n.category} · {n.time}</p>
              </div>
              <StatusText label={n.read ? 'Read' : 'Unread'} tone={n.read ? 'neutral' : 'info'} showIcon={false} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (path === '/help') {
    return (
      <div className="space-y-5 max-w-3xl">
        <PageHeader breadcrumbs={[{label: 'Support'}, {label: 'Help & Support'}]} title="Help & Support" description="Quick guides, portal links, and administrative desk contacts." />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {title: 'Student Portal', desc: 'Grades, attendance, and fee receipts for students.', path: '/student-portal'},
            {title: 'Faculty Portal', desc: 'Teaching schedule and daily register shortcut.', path: '/faculty-portal'},
            {title: 'Parent Portal', desc: 'Ward attendance alerts and tuition payment status.', path: '/parent-portal'},
            {title: 'Application Status Tracker', desc: 'Public lookup for prospective applicants.', path: '/application-status'},
          ].map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className="text-left bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--primary)]/50 rounded-lg p-5 transition-colors"
            >
              <p className="text-[15px] font-semibold">{item.title}</p>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">{item.desc}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Standalone public application form (/apply/:formSlug)
  if (formSlug !== undefined || path.startsWith('/apply/')) {
    const slugLabel = (formSlug || 'fall-2027-btech').replace(/-/g, ' ').toUpperCase();
    const handleSubmit = () => {
      if (!appName.trim() || !appEmail.includes('@')) return;
      onAddLead({
        id: `lead-pub-${Date.now()}`,
        name: appName.trim(),
        email: appEmail.trim(),
        phone: appPhone.trim() || '+91 98000 12345',
        campusId: 'main',
        programInterest: appProgram,
        source: 'Website',
        stage: 'Applied',
        counselor: 'Neha Sharma',
        expectedValue: 6400,
        createdAt: new Date().toISOString().slice(0, 10),
        followUpDate: '2027-01-10',
        notes: `Submitted via public form /apply/${formSlug || 'fall-2027-btech'}`,
        priority: 'High',
      });
      setAppSubmitted(true);
    };
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] py-10 px-4">
        <div className="max-w-xl mx-auto space-y-5">
          <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-4 h-4" />} onClick={() => onNavigate('/admissions/forms')}>
            Back to forms
          </Button>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-[12px] font-mono text-[var(--primary)]">{slugLabel}</p>
              <h1 className="text-[24px] font-semibold mt-1">GyanVaniAI Campus Application</h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">Complete your details below to apply. Submissions flow straight into the admissions pipeline.</p>
            </div>
            {appSubmitted ? (
              <div className="p-5 rounded-md bg-[var(--bg-elevated)] border border-[var(--success)]/30 space-y-3">
                <StatusText label="Application submitted" tone="success" />
                <p className="text-[13px] text-[var(--text-secondary)]">Thank you, {appName}. Track your review status using <strong>{appEmail}</strong>.</p>
                <div className="flex gap-2">
                  <Button variant="primary" size="sm" onClick={() => onNavigate('/application-status')}>Track status</Button>
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('/admissions/leads')}>View in CRM</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <FormField label="Full name" required><TextInput value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="Your full legal name" /></FormField>
                <FormField label="Email address" required><TextInput type="email" value={appEmail} onChange={(e) => setAppEmail(e.target.value)} placeholder="you@example.com" /></FormField>
                <FormField label="Phone"><TextInput value={appPhone} onChange={(e) => setAppPhone(e.target.value)} placeholder="+91 98450 00000" /></FormField>
                <FormField label="Program">
                  <select value={appProgram} onChange={(e) => setAppProgram(e.target.value)} className="w-full h-9 px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]">
                    <option>B.Tech Computer Science</option>
                    <option>M.Sc Data Science</option>
                    <option>BBA Finance & Analytics</option>
                    <option>MBA General Management</option>
                  </select>
                </FormField>
                <Button variant="primary" className="w-full" onClick={handleSubmit}>Submit application</Button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (path === '/application-status') {
    const matches = lookupQuery.trim()
      ? leads.filter((l) => l.name.toLowerCase().includes(lookupQuery.toLowerCase()) || l.email.toLowerCase().includes(lookupQuery.toLowerCase()))
      : leads.slice(0, 3);
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] py-10 px-4">
        <div className="max-w-xl mx-auto space-y-5">
          <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-4 h-4" />} onClick={() => onNavigate('/dashboard')}>
            Back to campus app
          </Button>
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-6 space-y-5">
            <div>
              <h1 className="text-[22px] font-semibold">Application Status Tracker</h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">Search by applicant name or registered email address.</p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="e.g. Zoya Khan or email..."
                className="w-full h-10 pl-9 pr-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[13px]"
              />
            </div>
            <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-md">
              {matches.length === 0 ? (
                <p className="p-4 text-[13px] text-[var(--text-secondary)]">No matching application found.</p>
              ) : (
                matches.map((l) => (
                  <div key={l.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-medium">{l.name}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{l.programInterest} · {l.email}</p>
                    </div>
                    <StatusText label={l.stage} tone={l.stage === 'Enrolled' ? 'success' : l.stage === 'Lost' ? 'danger' : 'info'} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Standalone Portals (/student-portal, /faculty-portal, /parent-portal)
  const stu = students.find((s) => s.id === 'stu-1001') ?? students[0];
  const facSlots = publishedTimetable.filter((t) => t.instructor === 'Dr. Kavita Rao');
  const facCoursesCount = new Set(facSlots.map((t) => t.courseCode)).size;
  const facWeeklyHours = facSlots.reduce((sum, t) => sum + t.durationHours, 0);
  const facNextSlot = facSlots[0];
  const portalTitle =
    path === '/faculty-portal'
      ? 'Faculty Self-Service Portal'
      : path === '/parent-portal'
        ? 'Parent & Guardian Portal'
        : 'Student Self-Service Portal';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <header className="h-16 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-md bg-[#2563EB] text-white font-semibold text-[13px] flex items-center justify-center shrink-0">GV</span>
          <span className="text-[15px] font-semibold truncate">{portalTitle}</span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => onNavigate('/dashboard')}>Open Dashboard</Button>
      </header>
      <main className="max-w-5xl mx-auto p-6 space-y-6">
        {stu && (
          <>
            <div>
              <h1 className="text-[24px] font-semibold">
                {path === '/faculty-portal' ? 'Welcome, Dr. Kavita Rao' : path === '/parent-portal' ? `Guardian view: ${stu.name}` : `Welcome back, ${stu.name}`}
              </h1>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                {path === '/faculty-portal' ? 'Computer Science · Spring 2027 Teaching Desk' : `${stu.program} · ${stu.semester} · ${stu.rollNo}`}
              </p>
            </div>
            <StatStrip
              items={
                path === '/faculty-portal'
                  ? [
                      {label: 'Assigned courses', value: String(facCoursesCount)},
                      {label: 'Weekly hours', value: `${facWeeklyHours} hrs`},
                      {label: 'Pending corrections', value: String(pendingCorrectionsCount)},
                      {label: 'Next class', value: facNextSlot ? `${facNextSlot.courseCode} · ${String(facNextSlot.startHour).padStart(2, '0')}:00` : 'None'},
                    ]
                  : [
                      {label: 'Attendance', value: formatPercent(stu.attendanceRate)},
                      {label: 'Current GPA', value: stu.gpa.toFixed(2)},
                      {label: 'Fee paid', value: formatINR(stu.feePaid * 100)},
                      {label: 'Balance due', value: formatINR(Math.max(0, stu.feeTotal - stu.feePaid) * 100)},
                    ]
              }
            />
            <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">
                  {path === '/faculty-portal' ? 'Published Teaching Timetable' : 'Published Class Timetable'}
                </h2>
                <StatusText
                  label={timetablePublished ? 'Published Live' : 'Unpublished Draft'}
                  tone={timetablePublished ? 'success' : 'warning'}
                />
              </div>
              {!timetablePublished ? (
                <p className="p-5 text-[13px] text-[var(--text-secondary)]">
                  No timetable is currently published. Once the Academic Registrar publishes a schedule, it will appear here automatically.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
                  {(path === '/faculty-portal'
                    ? publishedTimetable.filter((t) => t.instructor === 'Dr. Kavita Rao')
                    : publishedTimetable.filter((t) => t.department === stu.department || t.section === stu.section)
                  )
                    .slice(0, 8)
                    .map((slot) => (
                      <div key={slot.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium">{slot.courseCode} · {slot.courseTitle}</p>
                          <p className="text-[12px] text-[var(--text-secondary)]">{slot.instructor} · Room {slot.room} · Sec {slot.section}</p>
                        </div>
                        <span className="font-mono text-[12px] text-[var(--primary)] whitespace-nowrap">
                          {slot.day} · {String(slot.startHour).padStart(2, '0')}:00–{String(slot.startHour + slot.durationHours).padStart(2, '0')}:00
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
            {path !== '/faculty-portal' && (() => {
              const ownPublished = publishedResults.filter((r) => r.studentId === stu.id && r.workflowStage === 'Published');
              return (
                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between">
                    <h2 className="text-[15px] font-semibold">Published Examination Results</h2>
                    <StatusText
                      label={ownPublished.length > 0 ? 'Published Only' : 'No Published Results'}
                      tone={ownPublished.length > 0 ? 'success' : 'neutral'}
                    />
                  </div>
                  {ownPublished.length === 0 ? (
                    <p className="p-5 text-[13px] text-[var(--text-secondary)]">
                      No published results are currently available for {stu.name}. Draft and unapproved records are hidden from students and parents.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)] text-[13px]">
                      {ownPublished.map((r) => (
                        <div key={r.id} className="p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-semibold">{r.semester} · {r.examName}</p>
                              <p className="text-[12px] text-[var(--text-secondary)]">Published {r.publishedAt} · Credits Earned {r.earnedCredits}/{r.totalCredits}</p>
                            </div>
                            <span className="font-mono font-semibold text-[var(--primary)]">SGPA {r.sgpa.toFixed(2)} · CGPA {r.cgpa.toFixed(2)}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px]">
                            {r.subjects.map((s) => (
                              <div key={s.subjectCode} className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
                                <span className="truncate">{s.subjectCode} · {s.subjectTitle}</span>
                                <span className="font-mono font-semibold">{s.grade}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-2">
                <h2 className="text-[15px] font-semibold">Quick Links</h2>
                <div className="flex flex-wrap gap-2 pt-2">
                  {path === '/faculty-portal' ? (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => onNavigate('/attendance/mark')}>Mark attendance</Button>
                      <Button size="sm" variant="secondary" onClick={() => onNavigate('/timetable')}>View timetable</Button>
                      <Button size="sm" variant="secondary" onClick={() => onNavigate('/examinations/marks')}>Marks entry</Button>
                    </>
                  ) : (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => onNavigate('/dashboard')}>My dashboard</Button>
                      <Button size="sm" variant="secondary" onClick={() => onNavigate('/ai/playground')}>Ask AI assistant</Button>
                      <Button size="sm" variant="secondary" onClick={() => onNavigate('/help')}>Help desk</Button>
                    </>
                  )}
                </div>
              </div>
              <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-5 space-y-2">
                <h2 className="text-[15px] font-semibold">Need Assistance?</h2>
                <p className="text-[13px] text-[var(--text-secondary)]">Reach the campus registrar at <span className="font-mono">helpdesk@gyanvani.edu</span> or check application status.</p>
                <div className="pt-1">
                  <Button size="sm" variant="ghost" onClick={() => onNavigate('/help')}>Open help center</Button>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
