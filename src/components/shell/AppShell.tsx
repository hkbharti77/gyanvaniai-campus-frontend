import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  Building2,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  HelpCircle,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  canAccessRoute,
  matchRoute,
  ROUTE_REGISTRY,
  type ModuleSection,
  type RouteDef,
  type UserRole,
} from '../../config/routes';
import {ACADEMIC_SESSIONS, CAMPUSES, DIRECTOR_AVATAR} from '../../data/seedData';
import type {AppNotification, CampusId, CrmLead, StudentRecord, ThemeMode} from '../../types';
import type {RoleDefinition, SystemSettingsState} from '../../types/rbac';
import {hasModulePermission, routePathToModuleKey} from '../../utils/rbacLogic';
import {Avatar, Dialog} from '../ui/Primitives';
import {ModuleTabBar} from './ModuleTabBar';

interface SidebarLink {
  path: string;
  label: string;
  icon: React.ComponentType<{className?: string}>;
  section: ModuleSection;
  activePrefixes?: string[];
}

interface SidebarGroup {
  id: string;
  label: string;
  items: SidebarLink[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'overview'},
      {path: '/dashboard/analytics', label: 'Analytics', icon: BarChart3, section: 'overview'},
    ],
  },
  {
    id: 'institution',
    label: 'Institution',
    items: [
      {
        path: '/institutions',
        label: 'Structure',
        icon: Building2,
        section: 'institution',
        activePrefixes: ['/institutions', '/campuses', '/departments', '/programs', '/subjects', '/curriculum'],
      },
      {
        path: '/academics/sessions',
        label: 'Academics',
        icon: GraduationCap,
        section: 'academics',
        activePrefixes: ['/academics'],
      },
    ],
  },
  {
    id: 'admissions',
    label: 'Admissions',
    items: [
      {path: '/admissions/dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'admissions'},
      {
        path: '/admissions/leads',
        label: 'Leads & Pipeline',
        icon: KanbanSquare,
        section: 'admissions',
        activePrefixes: ['/admissions/leads', '/admissions/pipeline', '/admissions/counsellors', '/admissions/follow-ups'],
      },
      {
        path: '/admissions/applications',
        label: 'Applications',
        icon: ClipboardCheck,
        section: 'admissions',
        activePrefixes: ['/admissions/application-dashboard', '/admissions/applications', '/admissions/forms', '/admissions/documents', '/admissions/seats', '/admissions/approvals', '/admissions/reports'],
      },
    ],
  },
  {
    id: 'people',
    label: 'Students & Faculty',
    items: [
      {
        path: '/students',
        label: 'Students',
        icon: Users,
        section: 'students',
        activePrefixes: ['/students'],
      },
      {
        path: '/faculty',
        label: 'Faculty',
        icon: UserCheck,
        section: 'faculty',
        activePrefixes: ['/faculty'],
      },
    ],
  },
  {
    id: 'operations',
    label: 'Academics Ops',
    items: [
      {
        path: '/attendance',
        label: 'Attendance',
        icon: CheckSquare,
        section: 'attendance',
        activePrefixes: ['/attendance'],
      },
      {
        path: '/timetable',
        label: 'Timetable',
        icon: CalendarDays,
        section: 'timetable',
        activePrefixes: ['/timetable'],
      },
      {
        path: '/examinations/dashboard',
        label: 'Examinations',
        icon: ClipboardCheck,
        section: 'examinations',
        activePrefixes: ['/examinations'],
      },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    items: [
      {
        path: '/finance/dashboard',
        label: 'Dashboard & Reports',
        icon: BarChart3,
        section: 'finance',
        activePrefixes: ['/finance/dashboard', '/finance/reports'],
      },
      {
        path: '/finance/transactions',
        label: 'Fees & Ledger',
        icon: Receipt,
        section: 'finance',
        activePrefixes: [
          '/finance/categories',
          '/finance/structures',
          '/finance/assignments',
          '/finance/collection',
          '/finance/dues',
          '/finance/concessions',
          '/finance/transactions',
          '/finance/receipts',
          '/finance/refunds',
        ],
      },
    ],
  },
  {
    id: 'engagement',
    label: 'Engagement & AI',
    items: [
      {
        path: '/whatsapp/dashboard',
        label: 'WhatsApp',
        icon: MessageCircle,
        section: 'whatsapp',
        activePrefixes: ['/whatsapp'],
      },
      {
        path: '/ai/dashboard',
        label: 'AI Assistant',
        icon: Bot,
        section: 'ai',
        activePrefixes: ['/ai'],
      },
    ],
  },
  {
    id: 'admin',
    label: 'Administration',
    items: [
      {
        path: '/admin/users',
        label: 'Users & Access',
        icon: ShieldCheck,
        section: 'admin',
        activePrefixes: ['/admin/users', '/admin/roles', '/admin/permissions', '/admin/activity'],
      },
      {
        path: '/admin/settings',
        label: 'Settings',
        icon: Settings,
        section: 'admin',
        activePrefixes: ['/admin/settings', '/admin/notifications', '/admin/branding', '/admin/demo-data', '/admin/design-system'],
      },
    ],
  },
];

const AVAILABLE_ROLES: UserRole[] = [
  'Super Admin',
  'Campus Admin',
  'Principal',
  'Counsellor',
  'Faculty',
  'Accountant',
  'Exam Controller',
  'Parent',
  'Student',
];

export function AppShell({
  pathname,
  currentRoute,
  onNavigate,
  role,
  onRoleChange,
  theme,
  onToggleTheme,
  campusId,
  onCampusChange,
  session,
  onSessionChange,
  notifications,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  students,
  leads,
  selectedEntityLabel,
  roles,
  systemSettings,
  children,
}: {
  pathname: string;
  currentRoute: RouteDef;
  onNavigate: (path: string) => void;
  role: UserRole;
  onRoleChange: (nextRole: UserRole) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  campusId: CampusId;
  onCampusChange: (c: CampusId) => void;
  session: string;
  onSessionChange: (s: string) => void;
  notifications: AppNotification[];
  onMarkAllNotificationsRead: () => void;
  onMarkNotificationRead: (id: string) => void;
  students: StudentRecord[];
  leads: CrmLead[];
  selectedEntityLabel?: string;
  roles?: RoleDefinition[];
  systemSettings?: SystemSettingsState;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gv-sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('gv-sidebar-groups-v2');
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      // ignore
    }
    return {
      overview: true,
      institution: true,
      admissions: true,
      people: true,
      operations: true,
      finance: true,
      engagement: true,
      admin: true,
    };
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenu, setOpenMenu] = useState<
    null | 'campus' | 'session' | 'notif' | 'quick' | 'help' | 'profile'
  >(null);
  const [helpDialogOpen, setHelpDialogOpen] = useState(false);

  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('gv-sidebar-collapsed', String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed]);

  useEffect(() => {
    try {
      localStorage.setItem('gv-sidebar-groups-v2', JSON.stringify(expandedGroups));
    } catch {
      // ignore
    }
  }, [expandedGroups]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpenMenu(null);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const visibleGroups = useMemo(() => {
    return SIDEBAR_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (roles && roles.length > 0) {
          const modKey = routePathToModuleKey(item.path);
          if (modKey) {
            return hasModulePermission(roles, role, modKey, 'view');
          }
        }
        const def = matchRoute(item.path).route;
        return canAccessRoute(def, role);
      }),
    })).filter((g) => g.items.length > 0);
  }, [role, roles]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const activeCampusLabel =
    campusId === 'all'
      ? 'All Campuses'
      : CAMPUSES.find((c) => c.id === campusId)?.name ?? 'Main Campus';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pages = ROUTE_REGISTRY.filter((r) => {
      if (r.path.includes(':')) return false;
      if (!canAccessRoute(r, role)) return false;
      if (!q) return r.path === '/dashboard' || r.path === '/students' || r.path === '/admissions/pipeline' || r.path === '/finance/transactions' || r.path === '/examinations/dashboard' || r.path === '/whatsapp/inbox' || r.path === '/ai/playground';
      return (
        r.label.toLowerCase().includes(q) ||
        r.path.toLowerCase().includes(q) ||
        r.groupLabel.toLowerCase().includes(q) ||
        (r.searchKeywords ?? '').toLowerCase().includes(q)
      );
    }).slice(0, 10);

    const matchedStudents = q
      ? students
          .filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.rollNo.toLowerCase().includes(q) ||
              s.program.toLowerCase().includes(q),
          )
          .slice(0, 4)
      : students.slice(0, 2);

    const matchedLeads = q
      ? leads
          .filter((l) => l.name.toLowerCase().includes(q) || l.programInterest.toLowerCase().includes(q))
          .slice(0, 3)
      : [];

    return {pages, students: matchedStudents, leads: matchedLeads};
  }, [searchQuery, role, students, leads]);

  const isLinkActive = (item: SidebarLink) => {
    if (pathname === item.path) return true;
    if (item.activePrefixes?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return true;
    }
    return false;
  };

  const handleNavClick = (path: string) => {
    onNavigate(path);
    setMobileOpen(false);
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isNarrow = !isMobileDrawer && collapsed;
    return (
      <div className="flex flex-col h-full">
        <div
          className={`h-16 flex items-center border-b border-[var(--border-default)] shrink-0 ${
            isNarrow ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavClick('/dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left"
            aria-label={`${systemSettings?.institutionName ?? 'GyanVaniAI Campus'} Home`}
          >
            <span
              className="w-8 h-8 rounded-md text-white font-semibold text-[13px] flex items-center justify-center shrink-0 tracking-tight"
              style={{backgroundColor: systemSettings?.brandColor ?? '#2563EB'}}
            >
              {(systemSettings?.institutionName ?? 'GV').slice(0, 2).toUpperCase()}
            </span>
            {!isNarrow && (
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] whitespace-nowrap truncate">
                {systemSettings?.institutionName ?? 'GyanVaniAI'}
              </span>
            )}
          </button>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto gv-scroll py-3 px-2.5 space-y-3.5">
          {visibleGroups.map((group) => {
            const expanded = expandedGroups[group.id] !== false;
            return (
              <div key={group.id}>
                {!isNarrow ? (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() =>
                      setExpandedGroups((prev) => ({...prev, [group.id]: !expanded}))
                    }
                    className="w-full px-2 py-1 mb-0.5 flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
                  >
                    <span>{group.label}</span>
                    {expanded ? (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                ) : (
                  <div className="my-2 border-t border-[var(--border-subtle)] mx-2" />
                )}

                {(isNarrow || expanded) && (
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isLinkActive(item);
                      return (
                        <li key={item.path} className="relative group/item">
                          <button
                            type="button"
                            onClick={() => handleNavClick(item.path)}
                            aria-current={active ? 'page' : undefined}
                            aria-label={isNarrow ? item.label : undefined}
                            className={`w-full flex items-center gap-2.5 h-8.5 rounded-md text-[13px] transition-colors ${
                              isNarrow ? 'justify-center px-0' : 'px-2.5'
                            } ${
                              active
                                ? 'bg-[var(--primary-light)] text-[var(--primary)] font-medium'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            <Icon className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                            {!isNarrow && <span className="truncate">{item.label}</span>}
                          </button>

                          {isNarrow && (
                            <span
                              role="tooltip"
                              className="pointer-events-none opacity-0 group-hover/item:opacity-100 group-focus-within/item:opacity-100 transition-opacity fixed z-50 left-[78px] px-2.5 py-1.5 rounded-md bg-[#0F172A] dark:bg-[#1E293B] text-white text-[12px] font-medium whitespace-nowrap -translate-y-8"
                              style={{boxShadow: 'var(--shadow-popover)'}}
                            >
                              {item.label}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        {!isMobileDrawer && (
          <div className="p-2.5 border-t border-[var(--border-default)] shrink-0">
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`w-full h-9 flex items-center gap-2.5 rounded-md text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors ${
                isNarrow ? 'justify-center px-0' : 'px-2.5'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4 shrink-0" />
                  <span className="truncate">Collapse sidebar</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-[var(--bg-sidebar)] border-r border-[var(--border-default)] transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Out Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[82vw] h-full bg-[var(--bg-sidebar)] border-r border-[var(--border-default)]">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[margin] duration-200 ${
          collapsed ? 'lg:ml-[72px]' : 'lg:ml-[260px]'
        }`}
      >
        {/* Sticky Top Bar (64px) */}
        <header
          ref={headerRef}
          className="sticky top-0 z-20 h-16 bg-[var(--bg-surface)] border-b border-[var(--border-default)] px-4 sm:px-6 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="hidden sm:flex items-center gap-1.5 text-[13px] min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
              >
                {currentRoute.groupLabel}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              <span className="font-medium text-[var(--text-primary)] whitespace-nowrap truncate max-w-[220px]">
                {selectedEntityLabel || currentRoute.label}
              </span>
            </div>

            <span className="sm:hidden text-[15px] font-semibold text-[var(--text-primary)] truncate">
              {selectedEntityLabel || currentRoute.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open global search"
              className="h-9 px-2.5 sm:px-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] flex items-center gap-2 text-[13px] transition-colors"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline pr-4 whitespace-nowrap">Search routes & records...</span>
              <kbd className="hidden xl:inline font-mono text-[11px] text-[var(--text-muted)] border border-[var(--border-default)] rounded px-1.5 py-0.5 bg-[var(--bg-surface)]">
                ⌘K
              </kbd>
            </button>

            {/* Campus Selector */}
            <div className="relative hidden md:block">
              <button
                type="button"
                aria-expanded={openMenu === 'campus'}
                onClick={() => setOpenMenu((m) => (m === 'campus' ? null : 'campus'))}
                className="h-9 px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[13px] text-[var(--text-primary)] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Building2 className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                <span className="max-w-[116px] truncate">{activeCampusLabel}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              </button>
              {openMenu === 'campus' && (
                <div
                  className="absolute right-0 mt-1.5 w-52 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md py-1 z-40"
                  style={{boxShadow: 'var(--shadow-popover)'}}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onCampusChange('all');
                      setOpenMenu(null);
                    }}
                    className={`w-full px-3 py-2 text-left text-[13px] hover:bg-[var(--bg-hover)] ${
                      campusId === 'all' ? 'text-[var(--primary)] font-medium bg-[var(--primary-light)]' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    All Campuses
                  </button>
                  {CAMPUSES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onCampusChange(c.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3 py-2 text-left text-[13px] hover:bg-[var(--bg-hover)] flex items-center justify-between ${
                        campusId === c.id ? 'text-[var(--primary)] font-medium bg-[var(--primary-light)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{c.name}</span>
                      <span className="text-[11px] text-[var(--text-muted)] font-mono">{c.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Session Selector */}
            <div className="relative hidden xl:block">
              <button
                type="button"
                aria-expanded={openMenu === 'session'}
                onClick={() => setOpenMenu((m) => (m === 'session' ? null : 'session'))}
                className="h-9 px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[13px] text-[var(--text-primary)] flex items-center gap-1.5 whitespace-nowrap tabular-nums"
              >
                <span>{session}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              </button>
              {openMenu === 'session' && (
                <div
                  className="absolute right-0 mt-1.5 w-36 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md py-1 z-40"
                  style={{boxShadow: 'var(--shadow-popover)'}}
                >
                  {ACADEMIC_SESSIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        onSessionChange(s);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3 py-2 text-left text-[13px] tabular-nums hover:bg-[var(--bg-hover)] ${
                        session === s ? 'text-[var(--primary)] font-medium bg-[var(--primary-light)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Create Menu */}
            <div className="relative">
              <button
                type="button"
                aria-label="Quick create menu"
                aria-expanded={openMenu === 'quick'}
                onClick={() => setOpenMenu((m) => (m === 'quick' ? null : 'quick'))}
                className="h-9 w-9 sm:w-auto sm:px-3 rounded-md bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Create</span>
              </button>
              {openMenu === 'quick' && (
                <div
                  className="absolute right-0 mt-1.5 w-56 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md py-1 z-40"
                  style={{boxShadow: 'var(--shadow-popover)'}}
                >
                  {[
                    {path: '/students/new', label: 'Add Student', desc: 'Multi-step admission form'},
                    {path: '/admissions/leads', label: 'Add Lead', desc: 'CRM inquiry capture'},
                    {path: '/faculty/new', label: 'Add Faculty', desc: 'Create faculty record'},
                    {path: '/timetable/builder', label: 'Schedule Session', desc: 'Conflict-checked slot'},
                    {path: '/finance/transactions', label: 'Record Payment', desc: 'Post ledger receipt'},
                    {path: '/ai/playground', label: 'Open AI Playground', desc: 'Gemini campus assistant'},
                  ].map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onNavigate(item.path);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-[var(--bg-hover)]"
                    >
                      <p className="text-[13px] font-medium text-[var(--text-primary)]">{item.label}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">{item.desc}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
                aria-expanded={openMenu === 'notif'}
                onClick={() => setOpenMenu((m) => (m === 'notif' ? null : 'notif'))}
                className="relative h-9 w-9 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {openMenu === 'notif' && (
                <div
                  className="absolute right-0 mt-1.5 w-80 max-w-[90vw] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md overflow-hidden z-40"
                  style={{boxShadow: 'var(--shadow-popover)'}}
                >
                  <div className="px-4 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">Notifications</span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllNotificationsRead}
                          className="text-[12px] text-[var(--primary)] font-medium hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          onNavigate('/notifications');
                        }}
                        className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        View all
                      </button>
                    </div>
                  </div>
                  <ul className="max-h-72 overflow-y-auto gv-scroll divide-y divide-[var(--border-subtle)]">
                    {notifications.map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onMarkNotificationRead(n.id);
                            onNavigate('/notifications');
                            setOpenMenu(null);
                          }}
                          className={`w-full px-4 py-3 text-left hover:bg-[var(--bg-hover)] ${
                            !n.read ? 'bg-[var(--primary-light)]/50' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                              {n.title}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">{n.time}</span>
                          </div>
                          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)] line-clamp-2">
                            {n.description}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-9 w-9 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            {/* Help & Portals */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                aria-label="Help and support"
                aria-expanded={openMenu === 'help'}
                onClick={() => setOpenMenu((m) => (m === 'help' ? null : 'help'))}
                className="h-9 w-9 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition-colors"
              >
                <HelpCircle className="w-[18px] h-[18px]" />
              </button>
              {openMenu === 'help' && (
                <div
                  className="absolute right-0 mt-1.5 w-56 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md py-1 z-40"
                  style={{boxShadow: 'var(--shadow-popover)'}}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/help');
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Help center
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      setHelpDialogOpen(true);
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Keyboard shortcuts
                  </button>
                  <div className="border-t border-[var(--border-subtle)] my-1" />
                  <p className="px-3 py-1 text-[11px] font-medium text-[var(--text-muted)]">External portals</p>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/student-portal');
                    }}
                    className="w-full px-3 py-1.5 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Student Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/faculty-portal');
                    }}
                    className="w-full px-3 py-1.5 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Faculty Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/parent-portal');
                    }}
                    className="w-full px-3 py-1.5 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Parent Portal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/apply/fall-2027-btech');
                    }}
                    className="w-full px-3 py-1.5 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Public Application Form
                  </button>
                </div>
              )}
            </div>

            {/* Profile & Role Switcher */}
            <div className="relative pl-1">
              <button
                type="button"
                aria-label="User profile menu"
                aria-expanded={openMenu === 'profile'}
                onClick={() => setOpenMenu((m) => (m === 'profile' ? null : 'profile'))}
                className="flex items-center gap-2 rounded-md p-1 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <Avatar name="Dr. Anjali Rao" src={DIRECTOR_AVATAR} size="sm" />
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] hidden sm:block" />
              </button>
              {openMenu === 'profile' && (
                <div
                  className="absolute right-0 mt-1.5 w-60 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md py-1 z-40"
                  style={{boxShadow: 'var(--shadow-popover)'}}
                >
                  <div className="px-3 py-2.5 border-b border-[var(--border-default)]">
                    <p className="text-[13px] font-semibold text-[var(--text-primary)]">Dr. Anjali Rao</p>
                    <p className="text-[12px] text-[var(--text-secondary)] truncate">{role} · dean@gyanvani.edu</p>
                  </div>
                  <div className="px-3 py-2 border-b border-[var(--border-subtle)]">
                    <label htmlFor="role-switcher" className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                      Preview role access
                    </label>
                    <select
                      id="role-switcher"
                      value={role}
                      onChange={(e) => {
                        onRoleChange(e.target.value as UserRole);
                        setOpenMenu(null);
                      }}
                      className="w-full h-8 px-2 rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[12px] text-[var(--text-primary)]"
                    >
                      {(roles && roles.length > 0 ? roles.map((r) => r.name) : AVAILABLE_ROLES).map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/profile');
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    My profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/admin/settings');
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    System settings
                  </button>
                  <div className="border-t border-[var(--border-subtle)] my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onNavigate('/signin');
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out screen
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] w-full mx-auto min-w-0">
          {currentRoute.section !== 'support' && (
            <ModuleTabBar
              section={currentRoute.section}
              currentPath={pathname}
              role={role}
              onNavigate={onNavigate}
            />
          )}
          {children}
        </main>
      </div>

      {/* Global Search indexing ALL routes */}
      <Dialog
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setSearchQuery('');
        }}
        title="Search routes, students & leads"
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type a module, route (/finance/dues), student, or lead..."
              className="w-full h-10 pl-9 pr-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
            />
          </div>

          <div className="space-y-3 max-h-[60vh] overflow-y-auto gv-scroll">
            {searchResults.pages.length > 0 && (
              <div>
                <p className="text-[12px] font-medium text-[var(--text-muted)] mb-1 px-1">Routes & Modules</p>
                <div className="space-y-0.5">
                  {searchResults.pages.map((p) => (
                    <button
                      key={p.path}
                      type="button"
                      onClick={() => {
                        onNavigate(p.path);
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="w-full px-3 py-2 rounded-md flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)]"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">{p.label}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{p.groupLabel}</p>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--text-secondary)] shrink-0">{p.path}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searchResults.students.length > 0 && (
              <div>
                <p className="text-[12px] font-medium text-[var(--text-muted)] mb-1 px-1">Students</p>
                <div className="space-y-0.5">
                  {searchResults.students.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onNavigate(`/students/${s.id}`);
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="w-full px-3 py-2 rounded-md flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={s.name} src={s.avatarUrl} size="xs" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">{s.name}</p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">{s.program}</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">{s.rollNo}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {searchResults.leads.length > 0 && (
              <div>
                <p className="text-[12px] font-medium text-[var(--text-muted)] mb-1 px-1">CRM Leads</p>
                <div className="space-y-0.5">
                  {searchResults.leads.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        onNavigate('/admissions/leads');
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="w-full px-3 py-2 rounded-md flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-hover)]"
                    >
                      <span className="text-[13px] text-[var(--text-primary)]">{l.name}</span>
                      <span className="text-[12px] text-[var(--text-secondary)]">{l.stage}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={helpDialogOpen}
        onClose={() => setHelpDialogOpen(false)}
        title="Keyboard shortcuts"
        description="Navigate GyanVaniAI Campus faster."
        maxWidthClass="max-w-md"
      >
        <dl className="divide-y divide-[var(--border-subtle)] text-[13px]">
          {[
            ['Global route & record search', '⌘K / Ctrl+K'],
            ['Close dialog or drawer', 'Escape'],
            ['Navigate controls', 'Tab / Shift+Tab'],
          ].map(([label, key]) => (
            <div key={label} className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[var(--text-secondary)]">{label}</dt>
              <dd className="font-mono text-[12px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]">
                {key}
              </dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </div>
  );
}
