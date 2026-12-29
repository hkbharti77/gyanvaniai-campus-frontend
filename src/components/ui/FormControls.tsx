import React, {useEffect, useRef, useState} from 'react';
import {Check, ChevronDown, FileText, Search, Upload, X} from 'lucide-react';

export function FormField({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <label
        htmlFor={htmlFor}
        className="text-[13px] font-medium text-[var(--text-primary)] flex items-center gap-1"
      >
        <span>{label}</span>
        {required && (
          <span className="text-[var(--danger)]" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p className="text-[12px] text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-[var(--text-secondary)]">{hint}</p>
      ) : null}
    </div>
  );
}

const controlBase =
  'w-full h-9 px-3 rounded-md border bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] disabled:opacity-60';

export function TextInput({
  error,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {error?: boolean}) {
  return (
    <input
      className={`${controlBase} ${
        error ? 'border-[var(--danger)]' : 'border-[var(--border-default)] focus:border-[var(--primary)]'
      } ${className}`}
      {...props}
    />
  );
}

export function DateInput({
  error,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {error?: boolean}) {
  return (
    <input
      type="date"
      className={`${controlBase} ${
        error ? 'border-[var(--danger)]' : 'border-[var(--border-default)] focus:border-[var(--primary)]'
      } ${className}`}
      {...props}
    />
  );
}

export function TextArea({
  error,
  className = '',
  rows = 3,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {error?: boolean}) {
  return (
    <textarea
      rows={rows}
      className={`w-full px-3 py-2 rounded-md border bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] ${
        error ? 'border-[var(--danger)]' : 'border-[var(--border-default)] focus:border-[var(--primary)]'
      } ${className}`}
      {...props}
    />
  );
}

export function SelectField({
  error,
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {error?: boolean}) {
  return (
    <select
      className={`${controlBase} pr-8 ${
        error ? 'border-[var(--danger)]' : 'border-[var(--border-default)] focus:border-[var(--primary)]'
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export const FieldGroup = FormField;
export const TextAreaField = TextArea;

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select option',
  error,
  disabled,
  ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filtered = options.filter(
    (o) =>
      o.label.toLowerCase().includes(query.toLowerCase()) ||
      (o.sublabel ?? '').toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div ref={ref} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={`${controlBase} flex items-center justify-between gap-2 text-left ${
          error ? 'border-[var(--danger)]' : 'border-[var(--border-default)]'
        }`}
      >
        <span className={`truncate ${selected ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
      </button>

      {open && (
        <div
          className="absolute z-40 mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md overflow-hidden"
          style={{boxShadow: 'var(--shadow-popover)'}}
        >
          <div className="p-2 border-b border-[var(--border-default)] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              autoFocus
              className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto gv-scroll py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-[12px] text-[var(--text-muted)]">No matching options</li>
            ) : (
              filtered.map((opt) => (
                <li key={opt.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={opt.value === value}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-[13px] hover:bg-[var(--bg-hover)] ${
                      opt.value === value ? 'bg-[var(--primary-light)] text-[var(--primary)] font-medium' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate">{opt.label}</p>
                      {opt.sublabel && (
                        <p className="text-[11px] text-[var(--text-secondary)] truncate">{opt.sublabel}</p>
                      )}
                    </div>
                    {opt.value === value && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export function MultiSelect({
  values,
  onChange,
  options,
  placeholder = 'Select items',
}: {
  values: string[];
  onChange: (next: string[]) => void;
  options: string[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggle = (item: string) => {
    if (values.includes(item)) onChange(values.filter((v) => v !== item));
    else onChange([...values, item]);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((p) => !p)}
        className={`${controlBase} h-auto min-h-9 py-1.5 flex items-center justify-between gap-2 text-left border-[var(--border-default)]`}
      >
        <span className={`text-[13px] truncate ${values.length ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
          {values.length ? values.join(' · ') : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
      </button>
      {open && (
        <div
          className="absolute z-40 mt-1 w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-md py-1 max-h-52 overflow-y-auto gv-scroll"
          style={{boxShadow: 'var(--shadow-popover)'}}
        >
          {options.map((opt) => {
            const active = values.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggle(opt)}
                className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-[13px] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
              >
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                      : 'border-[var(--border-default)]'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                </span>
                <span className="truncate">{opt}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function FileUploadDropzone({
  label,
  accept = 'image/*,.pdf',
  multiple = false,
  onFilesSelected,
  previewUrl,
  previewName,
  onClear,
}: {
  label: string;
  accept?: string;
  multiple?: boolean;
  onFilesSelected: (files: Array<{name: string; size: string; dataUrl: string; isImage: boolean}>) => void;
  previewUrl?: string;
  previewName?: string;
  onClear?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    Promise.all(
      files.map(
        (file) =>
          new Promise<{name: string; size: string; dataUrl: string; isImage: boolean}>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const sizeKb = Math.max(1, Math.round(file.size / 1024));
              resolve({
                name: file.name,
                size: sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
                dataUrl: typeof reader.result === 'string' ? reader.result : '',
                isImage: file.type.startsWith('image/'),
              });
            };
            reader.readAsDataURL(file);
          }),
      ),
    ).then(onFilesSelected);
  };

  if (previewUrl) {
    const isImg = previewUrl.startsWith('data:image/') || /\.(jpg|jpeg|png|webp)$/i.test(previewUrl);
    return (
      <div className="flex items-center gap-3 p-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)]">
        {isImg ? (
          <img
            src={previewUrl}
            alt={previewName || 'Uploaded preview'}
            className="w-12 h-12 rounded-md object-cover border border-[var(--border-default)] shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-md bg-[var(--primary-light)] text-[var(--primary)] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
            {previewName || 'Uploaded file'}
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">Ready to submit</p>
        </div>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Remove uploaded file"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`border border-dashed rounded-md p-5 text-center transition-colors ${
        dragging
          ? 'border-[var(--primary)] bg-[var(--primary-light)]'
          : 'border-[var(--border-default)] bg-[var(--bg-elevated)]'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <Upload className="w-5 h-5 mx-auto text-[var(--text-secondary)]" aria-hidden="true" />
      <p className="mt-2 text-[13px] font-medium text-[var(--text-primary)]">{label}</p>
      <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
        Drag and drop here, or{' '}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="text-[var(--primary)] font-medium hover:underline"
        >
          browse files
        </button>
      </p>
    </div>
  );
}
