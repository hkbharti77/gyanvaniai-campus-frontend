import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Filter,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {SavedTableView} from '../../types';
import {buildCsvContent, paginateRecords, sortRecords, type SortDirection} from '../../utils/campusLogic';
import {Button} from './Primitives';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  minWidth?: number;
  defaultWidth?: number;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  sortAccessor?: (row: T) => string | number | boolean | null | undefined;
  csvAccessor?: (row: T) => unknown;
  render: (row: T) => React.ReactNode;
  hideable?: boolean;
  defaultVisible?: boolean;
}

export interface DataTableFilter {
  key: string;
  label: string;
  options: Array<{value: string; label: string}>;
  predicate: (row: never, value: string) => boolean;
}

export interface BulkAction<T> {
  label: string;
  icon?: React.ReactNode;
  variant?: 'default' | 'danger';
  onAction: (selectedRows: T[], clearSelection: () => void) => void;
}

export interface RowAction<T> {
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  onClick: (row: T) => void;
}

interface TablePrefs {
  visibleColumns: string[];
  columnWidths: Record<string, number>;
  pageSize: number;
  sortKey?: string;
  sortDir?: SortDirection;
}

export function DataTable<T extends {id: string}>({
  tableId,
  data,
  columns,
  searchPlaceholder = 'Search records...',
  searchAccessor,
  filters = [],
  bulkActions = [],
  rowActions = [],
  onRowClick,
  exportFileName = 'export.csv',
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search query or clearing active filters.',
  emptyAction,
  loading = false,
}: {
  tableId: string;
  data: T[];
  columns: DataTableColumn<T>[];
  searchPlaceholder?: string;
  searchAccessor: (row: T) => string;
  filters?: Array<{
    key: string;
    label: string;
    options: Array<{value: string; label: string}>;
    predicate: (row: T, value: string) => boolean;
  }>;
  bulkActions?: BulkAction<T>[];
  rowActions?: RowAction<T>[];
  onRowClick?: (row: T) => void;
  exportFileName?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  loading?: boolean;
}) {
  const prefsKey = `gv-table-prefs-${tableId}`;
  const viewsKey = `gv-table-views-${tableId}`;

  const defaultVisible = useMemo(
    () => columns.filter((c) => c.defaultVisible !== false).map((c) => c.key),
    [columns],
  );

  const loadPrefs = (): TablePrefs => {
    try {
      const raw = localStorage.getItem(prefsKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TablePrefs>;
        return {
          visibleColumns:
            Array.isArray(parsed.visibleColumns) && parsed.visibleColumns.length > 0
              ? parsed.visibleColumns
              : defaultVisible,
          columnWidths: parsed.columnWidths ?? {},
          pageSize: typeof parsed.pageSize === 'number' ? parsed.pageSize : 8,
          sortKey: parsed.sortKey,
          sortDir: parsed.sortDir,
        };
      }
    } catch {
      // ignore storage errors
    }
    return {visibleColumns: defaultVisible, columnWidths: {}, pageSize: 8};
  };

  const [prefs, setPrefs] = useState<TablePrefs>(loadPrefs);
  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const [showViewsMenu, setShowViewsMenu] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [newViewName, setNewViewName] = useState('');
  const [savedViews, setSavedViews] = useState<SavedTableView[]>(() => {
    try {
      const raw = localStorage.getItem(viewsKey);
      return raw ? (JSON.parse(raw) as SavedTableView[]) : [];
    } catch {
      return [];
    }
  });

  const colMenuRef = useRef<HTMLDivElement>(null);
  const viewMenuRef = useRef<HTMLDivElement>(null);
  const rowMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(prefsKey, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs, prefsKey]);

  useEffect(() => {
    try {
      localStorage.setItem(viewsKey, JSON.stringify(savedViews));
    } catch {
      // ignore
    }
  }, [savedViews, viewsKey]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) setShowColumnsMenu(false);
      if (viewMenuRef.current && !viewMenuRef.current.contains(e.target as Node)) setShowViewsMenu(false);
      if (rowMenuRef.current && !rowMenuRef.current.contains(e.target as Node)) setOpenRowMenuId(null);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const visibleColumns = useMemo(
    () => columns.filter((col) => prefs.visibleColumns.includes(col.key)),
    [columns, prefs.visibleColumns],
  );

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((row) => {
      if (q && !searchAccessor(row).toLowerCase().includes(q)) return false;
      for (const filter of filters) {
        const val = activeFilters[filter.key];
        if (val && val !== 'all' && !filter.predicate(row, val)) return false;
      }
      return true;
    });
  }, [data, search, searchAccessor, filters, activeFilters]);

  const sortedData = useMemo(() => {
    if (!prefs.sortKey || !prefs.sortDir) return filteredData;
    const col = columns.find((c) => c.key === prefs.sortKey);
    if (!col?.sortAccessor) return filteredData;
    return sortRecords(filteredData, col.sortAccessor, prefs.sortDir);
  }, [filteredData, columns, prefs.sortKey, prefs.sortDir]);

  const pagination = useMemo(
    () => paginateRecords(sortedData, page, prefs.pageSize),
    [sortedData, page, prefs.pageSize],
  );

  useEffect(() => {
    setPage(1);
  }, [search, activeFilters, prefs.pageSize]);

  const activeFilterCount = Object.values(activeFilters).filter((v) => v && v !== 'all').length;

  const pageIds = pagination.items.map((r) => r.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const selectedRows = useMemo(
    () => data.filter((r) => selectedIds.has(r.id)),
    [data, selectedIds],
  );

  const toggleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable) return;
    setPrefs((prev) => {
      if (prev.sortKey !== col.key) return {...prev, sortKey: col.key, sortDir: 'asc'};
      if (prev.sortDir === 'asc') return {...prev, sortKey: col.key, sortDir: 'desc'};
      return {...prev, sortKey: undefined, sortDir: undefined};
    });
  };

  const startResize = (e: React.MouseEvent, col: DataTableColumn<T>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const currentWidth = prefs.columnWidths[col.key] ?? col.defaultWidth ?? 160;
    const minW = col.minWidth ?? 90;

    const onMove = (moveEvent: MouseEvent) => {
      const nextWidth = Math.max(minW, currentWidth + (moveEvent.clientX - startX));
      setPrefs((prev) => ({
        ...prev,
        columnWidths: {...prev.columnWidths, [col.key]: nextWidth},
      }));
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleExportCsv = () => {
    const headers = visibleColumns.map((c) => c.label);
    const rows = sortedData.map((row) =>
      visibleColumns.map((c) => (c.csvAccessor ? c.csvAccessor(row) : (row as Record<string, unknown>)[c.key] ?? '')),
    );
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const saveCurrentView = () => {
    const trimmed = newViewName.trim();
    if (!trimmed) return;
    const next: SavedTableView = {
      id: `view-${Date.now()}`,
      name: trimmed,
      search,
      filters: {...activeFilters},
      sortKey: prefs.sortKey,
      sortDir: prefs.sortDir,
      visibleColumns: [...prefs.visibleColumns],
    };
    setSavedViews((prev) => [next, ...prev]);
    setNewViewName('');
  };

  const applyView = (view: SavedTableView) => {
    setSearch(view.search ?? '');
    setActiveFilters(view.filters ?? {});
    setPrefs((prev) => ({
      ...prev,
      sortKey: view.sortKey,
      sortDir: view.sortDir,
      visibleColumns: view.visibleColumns?.length ? view.visibleColumns : prev.visibleColumns,
    }));
    setShowViewsMenu(false);
  };

  const clearFilters = () => {
    setSearch('');
    setActiveFilters({});
  };

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-[var(--border-default)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full h-9 pl-9 pr-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)]"
            />
          </div>

          {filters.length > 0 && (
            <Button
              variant={showFilters || activeFilterCount > 0 ? 'secondary' : 'ghost'}
              size="sm"
              icon={<Filter className="w-3.5 h-3.5" />}
              onClick={() => setShowFilters((p) => !p)}
              className="h-9"
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Button>
          )}

          {(search || activeFilterCount > 0) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap px-2 py-1"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Saved Views */}
          <div ref={viewMenuRef} className="relative">
            <Button
              variant="secondary"
              size="sm"
              icon={<Bookmark className="w-3.5 h-3.5" />}
              onClick={() => setShowViewsMenu((p) => !p)}
            >
              Views
            </Button>
            {showViewsMenu && (
              <div
                className="absolute right-0 mt-1.5 w-64 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md z-30 p-2"
                style={{boxShadow: 'var(--shadow-popover)'}}
              >
                <p className="px-2 pt-1 pb-2 text-[12px] font-semibold text-[var(--text-secondary)]">
                  Saved views
                </p>
                <div className="flex gap-1.5 mb-2">
                  <input
                    type="text"
                    value={newViewName}
                    onChange={(e) => setNewViewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveCurrentView();
                    }}
                    placeholder="Name current view"
                    className="flex-1 h-8 px-2.5 rounded border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={saveCurrentView}
                    aria-label="Save current view"
                    className="h-8 px-2.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>
                {savedViews.length === 0 ? (
                  <p className="px-2 py-2 text-[12px] text-[var(--text-muted)]">
                    No saved views yet.
                  </p>
                ) : (
                  <ul className="space-y-0.5 max-h-48 overflow-y-auto gv-scroll">
                    {savedViews.map((v) => (
                      <li key={v.id} className="flex items-center justify-between gap-1 group rounded hover:bg-[var(--bg-hover)]">
                        <button
                          type="button"
                          onClick={() => applyView(v)}
                          className="flex-1 text-left px-2 py-1.5 text-[13px] text-[var(--text-primary)] truncate"
                        >
                          {v.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete view ${v.name}`}
                          onClick={() => setSavedViews((prev) => prev.filter((item) => item.id !== v.id))}
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Column Visibility */}
          <div ref={colMenuRef} className="relative">
            <Button
              variant="secondary"
              size="sm"
              icon={<Columns3 className="w-3.5 h-3.5" />}
              onClick={() => setShowColumnsMenu((p) => !p)}
            >
              Columns
            </Button>
            {showColumnsMenu && (
              <div
                className="absolute right-0 mt-1.5 w-56 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md z-30 p-2"
                style={{boxShadow: 'var(--shadow-popover)'}}
              >
                <p className="px-2 pt-1 pb-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">
                  Toggle columns
                </p>
                {columns
                  .filter((c) => c.hideable !== false)
                  .map((col) => {
                    const checked = prefs.visibleColumns.includes(col.key);
                    return (
                      <label
                        key={col.key}
                        className="flex items-center gap-2 px-2 py-1.5 rounded text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setPrefs((prev) => {
                              const next = checked
                                ? prev.visibleColumns.filter((k) => k !== col.key)
                                : [...prev.visibleColumns, col.key];
                              return next.length > 0 ? {...prev, visibleColumns: next} : prev;
                            });
                          }}
                          className="accent-[var(--primary)]"
                        />
                        <span className="truncate">{col.label}</span>
                      </label>
                    );
                  })}
              </div>
            )}
          </div>

          <Button
            variant="secondary"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExportCsv}
          >
            Export
          </Button>
        </div>
      </div>

      {/* Expandable Filter Row */}
      {showFilters && filters.length > 0 && (
        <div className="px-4 py-3 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] flex flex-wrap items-end gap-3">
          {filters.map((filter) => (
            <div key={filter.key} className="min-w-[160px] flex-1 sm:flex-none">
              <label
                htmlFor={`${tableId}-filter-${filter.key}`}
                className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1"
              >
                {filter.label}
              </label>
              <select
                id={`${tableId}-filter-${filter.key}`}
                value={activeFilters[filter.key] ?? 'all'}
                onChange={(e) => setActiveFilters((prev) => ({...prev, [filter.key]: e.target.value}))}
                className="w-full h-8 px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              >
                <option value="all">All</option>
                {filter.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Bulk Action Toolbar */}
      {selectedRows.length > 0 && (
        <div className="px-4 py-2.5 border-b border-[var(--border-default)] bg-[var(--primary-light)] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 text-[13px]">
            <span className="font-semibold text-[var(--primary)] tabular-nums">
              {selectedRows.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {bulkActions.map((act) => (
              <Button
                key={act.label}
                size="sm"
                variant={act.variant === 'danger' ? 'danger' : 'secondary'}
                icon={act.icon}
                onClick={() => act.onAction(selectedRows, () => setSelectedIds(new Set()))}
              >
                {act.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Scrollable Table Viewport */}
      <div className="overflow-x-auto gv-scroll max-h-[560px]">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] border-b border-[var(--border-default)]">
            <tr>
              <th className="w-10 px-4 py-2.5 text-center">
                <input
                  type="checkbox"
                  aria-label="Select all visible rows"
                  checked={allPageSelected}
                  onChange={() => {
                    setSelectedIds((prev) => {
                      const next = new Set(prev);
                      if (allPageSelected) {
                        pageIds.forEach((id) => next.delete(id));
                      } else {
                        pageIds.forEach((id) => next.add(id));
                      }
                      return next;
                    });
                  }}
                  className="accent-[var(--primary)]"
                />
              </th>
              {visibleColumns.map((col) => {
                const width = prefs.columnWidths[col.key] ?? col.defaultWidth;
                const isSorted = prefs.sortKey === col.key;
                const alignClass =
                  col.align === 'right'
                    ? 'text-right justify-end'
                    : col.align === 'center'
                      ? 'text-center justify-center'
                      : 'text-left justify-start';
                return (
                  <th
                    key={col.key}
                    style={{width: width ? `${width}px` : undefined, minWidth: `${col.minWidth ?? 90}px`}}
                    className="relative px-3 py-2.5 text-[12px] font-medium text-[var(--text-secondary)] whitespace-nowrap select-none group"
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className={`w-full inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors ${alignClass}`}
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          prefs.sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-60 shrink-0" />
                        )}
                      </button>
                    ) : (
                      <span className={`flex ${alignClass}`}>{col.label}</span>
                    )}
                    {/* Column Resize Handle */}
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`Resize ${col.label} column`}
                      onMouseDown={(e) => startResize(e, col)}
                      className="hidden sm:block absolute right-0 top-1.5 bottom-1.5 w-1 cursor-col-resize rounded hover:bg-[var(--primary)] opacity-0 group-hover:opacity-70"
                    />
                  </th>
                );
              })}
              {rowActions.length > 0 && (
                <th className="w-12 px-3 py-2.5 text-right text-[12px] font-medium text-[var(--text-secondary)]">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--border-subtle)] text-[13px]">
            {loading ? (
              Array.from({length: 6}).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="px-4 py-3">
                    <div className="w-4 h-4 rounded bg-[var(--bg-hover)] mx-auto" />
                  </td>
                  {visibleColumns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <div className="h-4 rounded bg-[var(--bg-hover)] w-3/4" />
                    </td>
                  ))}
                  {rowActions.length > 0 && <td className="px-3 py-3" />}
                </tr>
              ))
            ) : pagination.items.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + (rowActions.length > 0 ? 2 : 1)} className="px-6 py-14 text-center">
                  <p className="text-[15px] font-semibold text-[var(--text-primary)]">{emptyTitle}</p>
                  <p className="mt-1 text-[13px] text-[var(--text-secondary)] max-w-sm mx-auto">
                    {emptyDescription}
                  </p>
                  <div className="mt-4 flex items-center justify-center gap-2">
                    {(search || activeFilterCount > 0) && (
                      <Button variant="secondary" size="sm" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    )}
                    {emptyAction}
                  </div>
                </td>
              </tr>
            ) : (
              pagination.items.map((row) => {
                const isSelected = selectedIds.has(row.id);
                return (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors ${
                      isSelected ? 'bg-[var(--primary-light)]' : 'hover:bg-[var(--bg-hover)]'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    <td
                      className="px-4 py-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Select row ${row.id}`}
                        checked={isSelected}
                        onChange={() => {
                          setSelectedIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(row.id)) next.delete(row.id);
                            else next.add(row.id);
                            return next;
                          });
                        }}
                        className="accent-[var(--primary)]"
                      />
                    </td>
                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3 py-2.5 text-[var(--text-primary)] ${
                          col.align === 'right'
                            ? 'text-right tabular-nums'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                    {rowActions.length > 0 && (
                      <td
                        className="px-3 py-2.5 text-right relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div ref={openRowMenuId === row.id ? rowMenuRef : undefined} className="inline-block relative">
                          <button
                            type="button"
                            aria-label="Open row actions"
                            aria-expanded={openRowMenuId === row.id}
                            onClick={() => setOpenRowMenuId((prev) => (prev === row.id ? null : row.id))}
                            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                          {openRowMenuId === row.id && (
                            <div
                              className="absolute right-0 mt-1 w-44 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md py-1 z-30 text-left"
                              style={{boxShadow: 'var(--shadow-popover)'}}
                            >
                              {rowActions.map((act) => (
                                <button
                                  key={act.label}
                                  type="button"
                                  onClick={() => {
                                    setOpenRowMenuId(null);
                                    act.onClick(row);
                                  }}
                                  className={`w-full px-3 py-2 text-[13px] flex items-center gap-2 hover:bg-[var(--bg-hover)] ${
                                    act.danger ? 'text-[var(--danger)]' : 'text-[var(--text-primary)]'
                                  }`}
                                >
                                  {act.icon}
                                  <span>{act.label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-[var(--border-default)] bg-[var(--bg-elevated)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="tabular-nums">
            {sortedData.length === 0
              ? '0 results'
              : `Showing ${pagination.startIndex + 1}–${pagination.endIndex} of ${sortedData.length}`}
          </span>
          <label className="inline-flex items-center gap-1.5">
            <span>Rows</span>
            <select
              aria-label="Rows per page"
              value={prefs.pageSize}
              onChange={(e) => setPrefs((prev) => ({...prev, pageSize: Number(e.target.value)}))}
              className="h-7 px-2 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] text-[var(--text-primary)] tabular-nums"
            >
              {[5, 8, 12, 25].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={pagination.currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="h-7 px-2"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
          <span className="px-2 tabular-nums text-[var(--text-primary)] font-medium">
            Page {pagination.currentPage} of {pagination.totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={pagination.currentPage >= pagination.totalPages}
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            aria-label="Next page"
            className="h-7 px-2"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
