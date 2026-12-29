import React, {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, ChevronRight, Clock, Info, X} from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export function Breadcrumbs({items}: {items: BreadcrumbItem[]}) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />}
            {item.onClick && !isLast ? (
              <button
                type="button"
                onClick={item.onClick}
                className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 rounded focus-visible:outline-[var(--primary)]"
              >
                {item.label}
              </button>
            ) : (
              <span
                className={`whitespace-nowrap truncate max-w-[200px] ${
                  isLast ? 'text-[var(--text-primary)] font-medium' : ''
                }`}
                aria-current={isLast ? 'page' : undefined}
              >
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 disabled:opacity-55 disabled:cursor-not-allowed';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] border border-transparent',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-hover)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent',
    danger:
      'bg-[#DC2626] text-white hover:bg-[#B91C1C] dark:bg-[#EF4444] dark:hover:bg-[#DC2626] border border-transparent',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-8 px-3 text-[13px]',
    md: 'h-9 px-3.5 text-[13px]',
    lg: 'h-10 px-4 text-[14px]',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <span
          className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

export type SemanticTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function StatusText({
  label,
  tone = 'neutral',
  showIcon = true,
}: {
  label: string;
  tone?: SemanticTone;
  showIcon?: boolean;
}) {
  const styles: Record<SemanticTone, string> = {
    success: 'text-[var(--success)]',
    warning: 'text-[var(--warning)]',
    danger: 'text-[var(--danger)]',
    info: 'text-[var(--info)]',
    neutral: 'text-[var(--text-secondary)]',
  };

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? Clock
        : tone === 'danger'
          ? AlertCircle
          : Info;

  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap ${styles[tone]}`}>
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}

export function PageHeader({
  breadcrumbs,
  title,
  description,
  primaryAction,
  secondaryActions,
}: {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  description: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 pb-5 border-b border-[var(--border-default)]">
      {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[24px] sm:text-[26px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--text-primary)] [text-wrap:balance]">
            {title}
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)] max-w-2xl">{description}</p>
        </div>
        {(primaryAction || secondaryActions) && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
            {secondaryActions}
            {primaryAction}
          </div>
        )}
      </div>
    </div>
  );
}

export interface StatItem {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  meta?: string;
}

export function StatStrip({items}: {items: StatItem[]}) {
  const colsClass =
    items.length === 5
      ? 'lg:grid-cols-5'
      : items.length >= 4
        ? 'lg:grid-cols-4'
        : items.length === 3
          ? 'lg:grid-cols-3'
          : 'lg:grid-cols-2';
  return (
    <div
      className={`grid grid-cols-2 ${colsClass} bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden`}
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={`px-5 py-4 min-w-0 ${
            idx > 0 ? 'lg:border-l border-[var(--border-default)]' : ''
          } ${idx % 2 === 1 ? 'border-l border-[var(--border-default)]' : ''} ${
            idx >= 2 ? 'border-t lg:border-t-0 border-[var(--border-default)]' : ''
          }`}
        >
          <p className="text-[12px] font-medium text-[var(--text-secondary)] truncate">{item.label}</p>
          <div className="mt-1.5 flex items-baseline gap-2.5 flex-wrap">
            <span className="text-[22px] leading-tight font-semibold tracking-[-0.02em] tabular-nums text-[var(--text-primary)]">
              {item.value}
            </span>
            {item.delta && (
              <span
                className={`text-[12px] font-medium tabular-nums ${
                  item.deltaTone === 'positive'
                    ? 'text-[var(--success)]'
                    : item.deltaTone === 'negative'
                      ? 'text-[var(--danger)]'
                      : 'text-[var(--text-secondary)]'
                }`}
              >
                {item.delta}
              </span>
            )}
          </div>
          {item.meta && (
            <p className="mt-1 text-[12px] text-[var(--text-muted)] truncate">{item.meta}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass: Record<NonNullable<typeof size>, string> = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-[11px]',
    md: 'w-9 h-9 text-[12px]',
    lg: 'w-11 h-11 text-[14px]',
    xl: 'w-14 h-14 text-[18px]',
  };

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass[size]} rounded-full object-cover shrink-0 border border-[var(--border-default)]`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass[size]} rounded-full bg-[var(--primary-light)] text-[var(--primary)] font-semibold inline-flex items-center justify-center shrink-0 select-none border border-[var(--border-default)]`}
      aria-hidden="true"
    >
      {initials || '?'}
    </span>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  widthClass = 'sm:max-w-[520px]',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${widthClass} h-full bg-[var(--bg-surface)] border-l border-[var(--border-default)] flex flex-col`}
        style={{boxShadow: 'var(--shadow-popover)'}}
      >
        <div className="px-6 py-4 border-b border-[var(--border-default)] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-[13px] text-[var(--text-secondary)] truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto gv-scroll px-6 py-5">{children}</div>
        {footer && (
          <div className="px-6 py-3.5 border-t border-[var(--border-default)] bg-[var(--bg-elevated)] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthClass} bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg flex flex-col max-h-[90vh]`}
        style={{boxShadow: 'var(--shadow-popover)'}}
      >
        <div className="px-5 py-4 border-b border-[var(--border-default)] flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{title}</h2>
            {description && (
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children && <div className="px-5 py-4 overflow-y-auto gv-scroll">{children}</div>}
        {footer && (
          <div className="px-5 py-3 border-t border-[var(--border-default)] bg-[var(--bg-elevated)] rounded-b-lg flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: {id: string; message: string; tone?: 'success' | 'error' | 'info'} | null;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3600);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const toneClass =
    toast.tone === 'error'
      ? 'border-[#DC2626]/40 text-[var(--text-primary)]'
      : toast.tone === 'info'
        ? 'border-[var(--info)]/40 text-[var(--text-primary)]'
        : 'border-[var(--success)]/40 text-[var(--text-primary)]';

  const Icon =
    toast.tone === 'error' ? AlertCircle : toast.tone === 'info' ? Info : CheckCircle2;
  const iconColor =
    toast.tone === 'error'
      ? 'text-[var(--danger)]'
      : toast.tone === 'info'
        ? 'text-[var(--info)]'
        : 'text-[var(--success)]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[60] max-w-sm bg-[var(--bg-surface)] border ${toneClass} rounded-lg px-4 py-3 flex items-center gap-2.5`}
      style={{boxShadow: 'var(--shadow-popover)'}}
    >
      <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
      <span className="text-[13px] font-medium flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
