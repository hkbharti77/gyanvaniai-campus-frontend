import React, {useMemo, useRef, useState} from 'react';
import {
  Edit3,
  Eye,
  FileText,
  Globe,
  Info,
  MessageSquarePlus,
  Plus,
  Power,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AiKnowledgeCategory,
  AiKnowledgeSource,
  AiProcessingState,
  AiSourceType,
} from '../../types/aiAssistant';
import {extractLocalDocumentText} from '../../utils/aiAssistantLogic';
import {FormField, SelectField, TextArea, TextInput} from '../ui/FormControls';
import {Button, Dialog, Drawer, PageHeader, StatusText} from '../ui/Primitives';

export function processingTone(state: AiProcessingState): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
  if (state === 'Local Extracted') return 'success';
  if (state === 'Local Demo Ready (No Vector DB)') return 'info';
  if (state === 'Metadata Only (Binary)') return 'warning';
  if (state === 'Error') return 'danger';
  return 'neutral';
}

export function AiKnowledgeBaseView({
  categories,
  onCategoriesChange,
  sources,
  onSourcesChange,
  documentsOnly = false,
  onNotify,
}: {
  categories: AiKnowledgeCategory[];
  onCategoriesChange: (next: AiKnowledgeCategory[]) => void;
  sources: AiKnowledgeSource[];
  onSourcesChange: (next: AiKnowledgeSource[]) => void;
  documentsOnly?: boolean;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | AiSourceType>(documentsOnly ? 'Document' : 'ALL');
  const [search, setSearch] = useState('');

  // Dialogs & drawers
  const [catOpen, setCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const [sourceDrawerOpen, setSourceDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceDraft, setSourceDraft] = useState<{
    sourceType: AiSourceType;
    title: string;
    category: string;
    question: string;
    url: string;
    content: string;
  }>({
    sourceType: 'FAQ',
    title: '',
    category: categories[0]?.name ?? 'Admission',
    question: '',
    url: '',
    content: '',
  });

  const [previewSource, setPreviewSource] = useState<AiKnowledgeSource | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredSources = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sources.filter((s) => {
      if (documentsOnly && s.sourceType === 'FAQ') return false;
      if (selectedCat !== 'ALL' && s.category !== selectedCat) return false;
      if (!documentsOnly && typeFilter !== 'ALL' && s.sourceType !== typeFilter) return false;
      if (!q) return true;
      return `${s.title} ${s.category} ${s.question ?? ''} ${s.content} ${s.fileName ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [sources, documentsOnly, selectedCat, typeFilter, search]);

  const openAddSource = (kind: AiSourceType) => {
    setEditingId(null);
    setSourceDraft({
      sourceType: kind,
      title: '',
      category: selectedCat !== 'ALL' ? selectedCat : (categories[0]?.name ?? 'Admission'),
      question: '',
      url: '',
      content: '',
    });
    setSourceDrawerOpen(true);
  };

  const openEditSource = (src: AiKnowledgeSource) => {
    setEditingId(src.id);
    setSourceDraft({
      sourceType: src.sourceType,
      title: src.title,
      category: src.category,
      question: src.question ?? '',
      url: src.url ?? '',
      content: src.content,
    });
    setSourceDrawerOpen(true);
  };

  const saveSource = () => {
    if (!sourceDraft.title.trim() || !sourceDraft.content.trim()) {
      onNotify('Title and content/answer are required.', 'error');
      return;
    }
    const nowDate = new Date().toISOString().slice(0, 10);
    if (editingId) {
      onSourcesChange(
        sources.map((s) =>
          s.id === editingId
            ? {
                ...s,
                title: sourceDraft.title.trim(),
                category: sourceDraft.category,
                sourceType: sourceDraft.sourceType,
                question: sourceDraft.question.trim() || undefined,
                url: sourceDraft.url.trim() || undefined,
                content: sourceDraft.content.trim(),
                updatedAt: nowDate,
              }
            : s,
        ),
      );
      onNotify(`Updated "${sourceDraft.title.trim()}".`);
    } else {
      const next: AiKnowledgeSource = {
        id: `kb-${Date.now()}`,
        title: sourceDraft.title.trim(),
        category: sourceDraft.category,
        sourceType: sourceDraft.sourceType,
        fileFormat:
          sourceDraft.sourceType === 'FAQ'
            ? 'FAQ'
            : sourceDraft.sourceType === 'URL'
              ? 'URL'
              : 'TEXT',
        question: sourceDraft.sourceType === 'FAQ' ? sourceDraft.question.trim() : undefined,
        url: sourceDraft.sourceType === 'URL' ? sourceDraft.url.trim() : undefined,
        content: sourceDraft.content.trim(),
        processingState:
          sourceDraft.sourceType === 'Plain Text'
            ? 'Local Extracted'
            : 'Local Demo Ready (No Vector DB)',
        enabled: true,
        updatedAt: nowDate,
      };
      onSourcesChange([next, ...sources]);
      onNotify(`Added "${next.title}" to local knowledge sources.`);
    }
    setSourceDrawerOpen(false);
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const nowDate = new Date().toISOString().slice(0, 10);
    const added: AiKnowledgeSource[] = [];

    for (const file of Array.from(fileList)) {
      try {
        const extracted = await extractLocalDocumentText(file);
        added.push({
          id: `kb-doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          title: file.name.replace(/\.[^.]+$/, ''),
          category: selectedCat !== 'ALL' ? selectedCat : 'Frequently Asked Questions',
          sourceType: 'Document',
          fileName: file.name,
          fileFormat: extracted.format,
          fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          content: extracted.content,
          processingState: extracted.processingState,
          enabled: true,
          updatedAt: nowDate,
        });
      } catch {
        onNotify(`Could not read "${file.name}".`, 'error');
      }
    }
    if (added.length > 0) {
      onSourcesChange([...added, ...sources]);
      const extractedCount = added.filter((a) => a.processingState === 'Local Extracted').length;
      onNotify(
        `Added ${added.length} document(s) (${extractedCount} locally text-extracted, ${added.length - extractedCount} metadata-only binary).`,
      );
    }
    e.target.value = '';
  };

  const createCategory = () => {
    const clean = newCatName.trim();
    if (!clean) {
      onNotify('Enter a category name.', 'error');
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      onNotify('That category already exists.', 'error');
      return;
    }
    onCategoriesChange([
      ...categories,
      {
        id: `cat-${Date.now()}`,
        name: clean,
        description: newCatDesc.trim() || 'Custom knowledge category.',
        isDefault: false,
      },
    ]);
    setNewCatName('');
    setNewCatDesc('');
    setCatOpen(false);
    onNotify(`Created category "${clean}".`);
  };

  const toggleEnabled = (src: AiKnowledgeSource) => {
    const nextEnabled = !src.enabled;
    onSourcesChange(
      sources.map((s) => (s.id === src.id ? {...s, enabled: nextEnabled} : s)),
    );
    onNotify(`${nextEnabled ? 'Enabled' : 'Disabled'} "${src.title}".`, 'info');
  };

  const removeSource = (src: AiKnowledgeSource) => {
    onSourcesChange(sources.filter((s) => s.id !== src.id));
    onNotify(`Removed "${src.title}".`, 'info');
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.csv,.xlsx"
        className="hidden"
        onChange={handleUploadFiles}
      />

      <PageHeader
        breadcrumbs={[{label: 'AI Assistant'}, {label: documentsOnly ? 'Document Library' : 'Knowledge Base'}]}
        title={documentsOnly ? 'Document Library' : 'Knowledge Base'}
        description={
          documentsOnly
            ? 'Uploaded campus files (PDF, DOCX, TXT, CSV, XLSX) with transparent local extraction states.'
            : 'Manage FAQs, extracted documents, URL references, and plain text sources for the local demo assistant.'
        }
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            {!documentsOnly && (
              <>
                <Button variant="secondary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setCatOpen(true)}>
                  Category
                </Button>
                <Button variant="secondary" size="sm" icon={<MessageSquarePlus className="w-3.5 h-3.5" />} onClick={() => openAddSource('FAQ')}>
                  Manual FAQ
                </Button>
                <Button variant="secondary" size="sm" icon={<Globe className="w-3.5 h-3.5" />} onClick={() => openAddSource('URL')}>
                  Website URL
                </Button>
                <Button variant="secondary" size="sm" icon={<FileText className="w-3.5 h-3.5" />} onClick={() => openAddSource('Plain Text')}>
                  Plain Text
                </Button>
              </>
            )}
          </div>
        }
        primaryAction={
          <Button variant="primary" icon={<Upload className="w-4 h-4" />} onClick={() => fileInputRef.current?.click()}>
            Upload Document
          </Button>
        }
      />

      <div className="p-3.5 rounded-lg border border-[var(--info)]/40 bg-[var(--bg-surface)] flex items-start gap-2.5 text-[12px]">
        <Info className="w-4 h-4 text-[var(--info)] shrink-0 mt-0.5" />
        <p className="text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">Accurate Processing Disclosure:</strong> TXT, CSV, and XLSX files undergo real local text extraction in the browser. PDF and DOCX files are saved as <em>Metadata Only (Binary)</em>. None of these sources are indexed by an external vector database in demo mode.
        </p>
      </div>

      <div className={`flex flex-col ${documentsOnly ? '' : 'lg:flex-row'} gap-5 items-start`}>
        {!documentsOnly && (
          <aside className="w-full lg:w-[210px] shrink-0 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-hidden h-fit">
            <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between">
              <h2 className="text-[13px] font-semibold">Categories ({categories.length})</h2>
              <button
                type="button"
                onClick={() => setCatOpen(true)}
                className="text-[11px] font-medium text-[var(--primary)] hover:underline"
              >
                + New
              </button>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] max-h-[540px] overflow-y-auto gv-scroll">
              <button
                type="button"
                onClick={() => setSelectedCat('ALL')}
                className={`w-full px-4 py-2.5 text-left text-[13px] flex items-center justify-between ${
                  selectedCat === 'ALL' ? 'bg-[var(--primary-light)]/60 font-semibold text-[var(--primary)]' : 'hover:bg-[var(--bg-hover)]'
                }`}
              >
                <span>All Categories</span>
                <span className="font-mono text-[11px]">{sources.length}</span>
              </button>
              {categories.map((cat) => {
                const count = sources.filter((s) => s.category === cat.name).length;
                const active = selectedCat === cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCat(cat.name)}
                    className={`w-full px-4 py-2.5 text-left text-[13px] flex items-center justify-between gap-2 ${
                      active ? 'bg-[var(--primary-light)]/60 font-semibold text-[var(--primary)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <span className="font-mono text-[11px] shrink-0 text-[var(--text-muted)]">{count}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        <div className="flex-1 min-w-0 w-full space-y-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3.5 flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <TextInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search titles, questions, content, or file names..."
              />
            </div>
            {!documentsOnly && (
              <div className="w-full sm:w-44">
                <SelectField value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'ALL' | AiSourceType)}>
                  <option value="ALL">All Types</option>
                  <option value="FAQ">FAQ</option>
                  <option value="Document">Document</option>
                  <option value="URL">Website URL</option>
                  <option value="Plain Text">Plain Text</option>
                </SelectField>
              </div>
            )}
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)] text-[12px] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5">Source</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Format</th>
                  <th className="px-3 py-2.5">Processing State</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredSources.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      No knowledge sources found. Upload a document or add a manual FAQ.
                    </td>
                  </tr>
                ) : (
                  filteredSources.map((src) => (
                    <tr key={src.id} className={src.enabled ? '' : 'opacity-60'}>
                      <td className="px-3 py-2.5 max-w-[230px]">
                        <p className="font-medium text-[var(--text-primary)] truncate">{src.title}</p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {src.question ? `Q: ${src.question}` : src.fileName ?? src.url ?? src.content.slice(0, 60)}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-[var(--text-secondary)] whitespace-nowrap">{src.category}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {src.fileFormat ?? src.sourceType}{src.fileSize ? ` · ${src.fileSize}` : ''}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] leading-snug whitespace-nowrap" title={src.processingState}>
                        <StatusText
                          label={
                            src.processingState === 'Local Demo Ready (No Vector DB)'
                              ? 'Local Demo Ready'
                              : src.processingState === 'Metadata Only (Binary)'
                                ? 'Metadata Only'
                                : src.processingState
                          }
                          tone={processingTone(src.processingState)}
                          showIcon={false}
                        />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <StatusText label={src.enabled ? 'Enabled' : 'Disabled'} tone={src.enabled ? 'success' : 'neutral'} />
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button size="sm" variant="ghost" title="Preview" aria-label="Preview" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setPreviewSource(src)} />
                          <Button size="sm" variant="ghost" title="Edit" aria-label="Edit" icon={<Edit3 className="w-3.5 h-3.5" />} onClick={() => openEditSource(src)} />
                          <Button size="sm" variant="ghost" title={src.enabled ? 'Disable' : 'Enable'} aria-label={src.enabled ? 'Disable' : 'Enable'} icon={<Power className="w-3.5 h-3.5" />} onClick={() => toggleEnabled(src)} />
                          <Button size="sm" variant="ghost" title="Remove" aria-label="Remove" icon={<Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />} onClick={() => removeSource(src)} />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create Category Dialog */}
      <Dialog
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title="Create Knowledge Category"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCatOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={createCategory}>Create Category</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Category Name" required>
            <TextInput value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="e.g. Hostel & Mess Rules" />
          </FormField>
          <FormField label="Description">
            <TextArea rows={2} value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} />
          </FormField>
        </div>
      </Dialog>

      {/* Add/Edit Source Drawer */}
      <Drawer
        open={sourceDrawerOpen}
        onClose={() => setSourceDrawerOpen(false)}
        title={editingId ? 'Edit Knowledge Source' : `Add ${sourceDraft.sourceType}`}
        subtitle="Stored locally for demo retrieval (no external vector database)."
        footer={
          <>
            <Button variant="secondary" onClick={() => setSourceDrawerOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={saveSource}>Save Source</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Source Type">
              <SelectField
                value={sourceDraft.sourceType}
                onChange={(e) => setSourceDraft({...sourceDraft, sourceType: e.target.value as AiSourceType})}
              >
                <option value="FAQ">FAQ</option>
                <option value="Plain Text">Plain Text</option>
                <option value="URL">Website URL</option>
                <option value="Document">Document</option>
              </SelectField>
            </FormField>
            <FormField label="Category">
              <SelectField
                value={sourceDraft.category}
                onChange={(e) => setSourceDraft({...sourceDraft, category: e.target.value})}
              >
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </SelectField>
            </FormField>
          </div>

          <FormField label="Title" required>
            <TextInput value={sourceDraft.title} onChange={(e) => setSourceDraft({...sourceDraft, title: e.target.value})} placeholder="e.g. Hostel Check-In Guidelines" />
          </FormField>

          {sourceDraft.sourceType === 'FAQ' && (
            <FormField label="Question">
              <TextInput value={sourceDraft.question} onChange={(e) => setSourceDraft({...sourceDraft, question: e.target.value})} placeholder="What time does the hostel gate close?" />
            </FormField>
          )}

          {sourceDraft.sourceType === 'URL' && (
            <FormField label="Website URL">
              <TextInput value={sourceDraft.url} onChange={(e) => setSourceDraft({...sourceDraft, url: e.target.value})} placeholder="https://campus.example/handbook" />
            </FormField>
          )}

          <FormField label={sourceDraft.sourceType === 'FAQ' ? 'Answer' : 'Extracted / Reference Content'} required>
            <TextArea rows={6} value={sourceDraft.content} onChange={(e) => setSourceDraft({...sourceDraft, content: e.target.value})} />
          </FormField>
        </div>
      </Drawer>

      {/* Preview Document Drawer */}
      <Drawer
        open={Boolean(previewSource)}
        onClose={() => setPreviewSource(null)}
        title={previewSource?.title ?? 'Document Preview'}
        subtitle={previewSource ? `${previewSource.category} · ${previewSource.processingState}` : ''}
      >
        {previewSource && (
          <div className="space-y-4 text-[13px]">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)]">
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Source Type</p>
                <p className="font-medium">{previewSource.sourceType}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Format / Size</p>
                <p className="font-mono text-[12px]">{previewSource.fileFormat ?? 'TEXT'}{previewSource.fileSize ? ` · ${previewSource.fileSize}` : ''}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Updated</p>
                <p className="font-mono text-[12px]">{previewSource.updatedAt}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Status</p>
                <StatusText label={previewSource.enabled ? 'Enabled' : 'Disabled'} tone={previewSource.enabled ? 'success' : 'neutral'} />
              </div>
            </div>
            {previewSource.question && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1">Question</p>
                <p className="font-medium">{previewSource.question}</p>
              </div>
            )}
            {previewSource.url && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1">Reference URL</p>
                <p className="font-mono text-[12px] text-[var(--primary)] break-all">{previewSource.url}</p>
              </div>
            )}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1">Content Preview</p>
              <div className="p-3.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] whitespace-pre-wrap font-mono text-[12px] max-h-96 overflow-y-auto gv-scroll">
                {previewSource.content}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
