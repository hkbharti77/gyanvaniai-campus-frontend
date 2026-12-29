import {getAccessibleTabs, type ModuleSection, type UserRole} from '../../config/routes';

export function ModuleTabBar({
  section,
  currentPath,
  role,
  onNavigate,
}: {
  section: ModuleSection;
  currentPath: string;
  role: UserRole;
  onNavigate: (path: string) => void;
}) {
  const tabs = getAccessibleTabs(section, role);
  if (tabs.length <= 1) return null;

  return (
    <div className="-mt-2 mb-5 border-b border-[var(--border-default)] overflow-x-auto gv-scroll">
      <nav aria-label={`${section} navigation`} className="flex items-center gap-0.5 min-w-max">
        {tabs.map((tab) => {
          const isActive =
            currentPath === tab.path ||
            (tab.path === '/students' && currentPath.startsWith('/students/') && !tabs.some((t) => t.path !== '/students' && currentPath === t.path)) ||
            (tab.path === '/faculty' && currentPath.startsWith('/faculty/') && !tabs.some((t) => t.path !== '/faculty' && currentPath === t.path));
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => onNavigate(tab.path)}
              aria-current={isActive ? 'page' : undefined}
              className={`px-3.5 py-2.5 text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-[var(--primary)] text-[var(--primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
