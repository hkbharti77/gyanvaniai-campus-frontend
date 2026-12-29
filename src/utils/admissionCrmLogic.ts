import {
  ADMISSION_SOURCES,
  type AdmissionLead,
  type AdmissionStage,
  type CounsellorProfile,
} from '../types/admissionCrm';

export const ORDERED_PROGRESS_STAGES: AdmissionStage[] = [
  'New Enquiry',
  'Contacted',
  'Interested',
  'Counselling Scheduled',
  'Application Started',
  'Application Submitted',
  'Documents Verified',
  'Admission Confirmed',
];

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export interface DuplicateGroup {
  key: string;
  reason: 'phone' | 'email';
  leads: AdmissionLead[];
}

export function findDuplicateLeads(leads: AdmissionLead[]): DuplicateGroup[] {
  const active = leads.filter((l) => !l.archived);
  const byPhone = new Map<string, AdmissionLead[]>();
  const byEmail = new Map<string, AdmissionLead[]>();

  for (const lead of active) {
    const phone = normalizePhone(lead.mobile);
    if (phone.length >= 7) {
      byPhone.set(phone, [...(byPhone.get(phone) ?? []), lead]);
    }
    const email = normalizeEmail(lead.email);
    if (email.includes('@')) {
      byEmail.set(email, [...(byEmail.get(email) ?? []), lead]);
    }
  }

  const groups: DuplicateGroup[] = [];
  const seenSets = new Set<string>();

  for (const [phone, list] of byPhone.entries()) {
    if (list.length > 1) {
      const sig = list.map((l) => l.id).sort().join('|');
      if (!seenSets.has(sig)) {
        seenSets.add(sig);
        groups.push({key: `phone:${phone}`, reason: 'phone', leads: list});
      }
    }
  }

  for (const [email, list] of byEmail.entries()) {
    if (list.length > 1) {
      const sig = list.map((l) => l.id).sort().join('|');
      if (!seenSets.has(sig)) {
        seenSets.add(sig);
        groups.push({key: `email:${email}`, reason: 'email', leads: list});
      }
    }
  }

  return groups;
}

export function checkDuplicateOnCreate(
  leads: AdmissionLead[],
  mobile: string,
  email: string,
  excludeId?: string,
): AdmissionLead | null {
  const phone = normalizePhone(mobile);
  const mail = normalizeEmail(email);
  return (
    leads.find((l) => {
      if (l.id === excludeId || l.archived) return false;
      const pMatch = phone.length >= 7 && normalizePhone(l.mobile) === phone;
      const eMatch = mail.includes('@') && normalizeEmail(l.email) === mail;
      return pMatch || eMatch;
    }) ?? null
  );
}

export interface StageTransitionResult {
  allowed: boolean;
  requiresReason: boolean;
  blockedReason?: string;
}

export function canTransitionStage(
  fromStage: AdmissionStage,
  toStage: AdmissionStage,
): StageTransitionResult {
  if (fromStage === toStage) {
    return {allowed: true, requiresReason: false};
  }
  if (toStage === 'Lost' || toStage === 'Disqualified') {
    return {allowed: true, requiresReason: true};
  }

  const fromIdx = ORDERED_PROGRESS_STAGES.indexOf(fromStage);
  const toIdx = ORDERED_PROGRESS_STAGES.indexOf(toStage);

  // Moving into approval-gated stages cannot skip Application Submitted / Documents Verified
  if (toStage === 'Admission Confirmed' && fromStage !== 'Documents Verified') {
    return {
      allowed: false,
      requiresReason: false,
      blockedReason:
        'Admission Confirmed requires documents to be verified first. Move the lead through Application Submitted and Documents Verified.',
    };
  }

  if (
    toStage === 'Documents Verified' &&
    fromStage !== 'Application Submitted' &&
    fromStage !== 'Admission Confirmed'
  ) {
    return {
      allowed: false,
      requiresReason: false,
      blockedReason:
        'Documents Verified requires an Application Submitted stage before verification.',
    };
  }

  if (fromIdx === -1 && toIdx > 4) {
    return {
      allowed: false,
      requiresReason: false,
      blockedReason:
        'Reactivate Lost/Disqualified leads to Application Started or earlier before advancing approvals.',
    };
  }

  return {allowed: true, requiresReason: false};
}

export function isFollowUpOverdue(dateISO: string, todayISO = '2026-12-28'): boolean {
  if (!dateISO) return false;
  return dateISO < todayISO;
}

export function computeDashboardKpis(leads: AdmissionLead[], todayISO = '2026-12-28') {
  const active = leads.filter((l) => !l.archived);
  const totalEnquiries = active.length;
  const newLeads = active.filter((l) => l.stage === 'New Enquiry').length;
  const qualifiedLeads = active.filter((l) =>
    ['Interested', 'Counselling Scheduled', 'Application Started', 'Application Submitted', 'Documents Verified', 'Admission Confirmed'].includes(l.stage),
  ).length;
  const applicationsStarted = active.filter((l) =>
    ['Application Started', 'Application Submitted', 'Documents Verified', 'Admission Confirmed'].includes(l.stage),
  ).length;
  const applicationsSubmitted = active.filter((l) =>
    ['Application Submitted', 'Documents Verified', 'Admission Confirmed'].includes(l.stage),
  ).length;
  const admissionsConfirmed = active.filter((l) => l.stage === 'Admission Confirmed').length;
  const pendingFollowUps = active.reduce(
    (sum, l) => sum + l.followUps.filter((f) => !f.completed).length,
    0,
  );
  const overdueCount = active.filter(
    (l) =>
      !['Admission Confirmed', 'Lost', 'Disqualified'].includes(l.stage) &&
      (isFollowUpOverdue(l.nextFollowUpDate, todayISO) ||
        l.followUps.some((f) => !f.completed && isFollowUpOverdue(f.date, todayISO))),
  ).length;
  const conversionRate =
    totalEnquiries > 0 ? Math.round((admissionsConfirmed / totalEnquiries) * 1000) / 10 : 0;

  return {
    totalEnquiries,
    newLeads,
    qualifiedLeads,
    applicationsStarted,
    applicationsSubmitted,
    admissionsConfirmed,
    pendingFollowUps,
    overdueCount,
    conversionRate,
  };
}

export function mergeDuplicateLeads(
  primary: AdmissionLead,
  secondary: AdmissionLead,
  mergedAt: string,
): AdmissionLead {
  const seenTimeline = new Set(primary.timeline.map((t) => t.id));
  const combinedTimeline = [
    ...primary.timeline,
    ...secondary.timeline.filter((t) => !seenTimeline.has(t.id)),
    {
      id: `tl-merge-${Date.now()}`,
      type: 'system' as const,
      title: 'Duplicate lead merged',
      detail: `Merged duplicate record ${secondary.fullName} (${secondary.id}) into this lead.`,
      author: 'Admissions Desk',
      timestamp: mergedAt,
    },
  ];
  return {
    ...primary,
    alternateMobile: primary.alternateMobile || secondary.mobile,
    notes: [primary.notes, secondary.notes].filter(Boolean).join('\n\n'),
    timeline: combinedTimeline,
    followUps: [...primary.followUps, ...secondary.followUps],
    tasks: [...primary.tasks, ...secondary.tasks],
    documents: [...primary.documents, ...secondary.documents],
  };
}

export function computeSourcePerformance(leads: AdmissionLead[]) {
  const active = leads.filter((l) => !l.archived);
  return ADMISSION_SOURCES.map((source) => {
    const list = active.filter((l) => l.source === source);
    const confirmed = list.filter((l) => l.stage === 'Admission Confirmed').length;
    return {
      source,
      enquiries: list.length,
      confirmed,
      conversion: list.length ? Math.round((confirmed / list.length) * 100) : 0,
    };
  }).filter((r) => r.enquiries > 0);
}

export function computeCounsellorPerformance(
  leads: AdmissionLead[],
  counsellors: CounsellorProfile[],
) {
  const active = leads.filter((l) => !l.archived);
  return counsellors.map((c) => {
    const list = active.filter((l) => l.counsellorId === c.id);
    const confirmed = list.filter((l) => l.stage === 'Admission Confirmed').length;
    const qualified = list.filter((l) =>
      ['Interested', 'Counselling Scheduled', 'Application Started', 'Application Submitted', 'Documents Verified', 'Admission Confirmed'].includes(l.stage),
    ).length;
    const pendingFollowUps = list.reduce(
      (s, l) => s + l.followUps.filter((f) => !f.completed).length,
      0,
    );
    return {
      id: c.id,
      name: c.name,
      assigned: list.length,
      qualified,
      confirmed,
      pendingFollowUps,
      target: c.monthlyTarget,
      conversion: list.length ? Math.round((confirmed / list.length) * 100) : 0,
    };
  });
}

export function computeProgramReport(leads: AdmissionLead[]) {
  const active = leads.filter((l) => !l.archived);
  const map = new Map<string, {enquiries: number; submitted: number; confirmed: number}>();
  active.forEach((l) => {
    const cur = map.get(l.program) ?? {enquiries: 0, submitted: 0, confirmed: 0};
    cur.enquiries += 1;
    if (['Application Submitted', 'Documents Verified', 'Admission Confirmed'].includes(l.stage)) {
      cur.submitted += 1;
    }
    if (l.stage === 'Admission Confirmed') cur.confirmed += 1;
    map.set(l.program, cur);
  });
  return Array.from(map.entries()).map(([program, stats]) => ({
    program,
    ...stats,
    conversion: stats.enquiries ? Math.round((stats.confirmed / stats.enquiries) * 100) : 0,
  }));
}

export function computeCampusConversionReport(
  leads: AdmissionLead[],
  campusLabel: (id: string) => string,
) {
  const active = leads.filter((l) => !l.archived);
  const map = new Map<string, {enquiries: number; confirmed: number}>();
  active.forEach((l) => {
    const cur = map.get(l.campusId) ?? {enquiries: 0, confirmed: 0};
    cur.enquiries += 1;
    if (l.stage === 'Admission Confirmed') cur.confirmed += 1;
    map.set(l.campusId, cur);
  });
  return Array.from(map.entries()).map(([campusId, v]) => ({
    campus: campusLabel(campusId),
    enquiries: v.enquiries,
    confirmed: v.confirmed,
    rate: v.enquiries ? Math.round((v.confirmed / v.enquiries) * 100) : 0,
  }));
}

export function computeMonthlyTrends(leads: AdmissionLead[]) {
  const active = leads.filter((l) => !l.archived);
  const map = new Map<string, {enquiries: number; confirmed: number}>();
  active.forEach((l) => {
    const monthKey = l.createdAt.slice(0, 7);
    const cur = map.get(monthKey) ?? {enquiries: 0, confirmed: 0};
    cur.enquiries += 1;
    if (l.stage === 'Admission Confirmed') cur.confirmed += 1;
    map.set(monthKey, cur);
  });
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({
      month,
      enquiries: v.enquiries,
      confirmed: v.confirmed,
    }));
}

export function computeLostReasons(leads: AdmissionLead[]) {
  const active = leads.filter(
    (l) => !l.archived && (l.stage === 'Lost' || l.stage === 'Disqualified'),
  );
  const map = new Map<string, number>();
  active.forEach((l) => {
    const reason = l.lostReason || 'Unspecified';
    map.set(reason, (map.get(reason) ?? 0) + 1);
  });
  return Array.from(map.entries()).map(([reason, count]) => ({reason, count}));
}
