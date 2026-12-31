import { useState, useRef, useCallback } from 'react';
import {
  FileText, Upload, Trash2, RefreshCw, AlertCircle,
  X, Edit2, Check, Download, ChevronRight, RotateCcw, Brain,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import {
  useDocuments, uploadDocument, deleteDocument,
  renameDocument, retryProcessing, getDownloadUrl, indexForRag,
} from './useDocuments';
import type { Document, ProcessingStatus } from './documents.types';

// ── helpers ───────────────────────────────────────────────────────────────────

const STATUS_COLOR: Record<ProcessingStatus, string> = {
  uploaded: '#F59E0B',
  extracting: '#3B82F6',
  summarizing: '#8B5CF6',
  completed: '#10B981',
  failed: '#EF4444',
};

const STATUS_LABEL: Record<ProcessingStatus, string> = {
  uploaded: 'Uploaded',
  extracting: 'Extracting…',
  summarizing: 'Summarizing…',
  completed: 'Completed',
  failed: 'Failed',
};

function StatusBadge({ status }: { status: ProcessingStatus }) {
  const color = STATUS_COLOR[status];
  return (
    <span style={{ background: `${color}18`, color, border: `1px solid ${color}40` }}
      className="text-xs font-semibold px-2 py-0.5 rounded-full">
      {STATUS_LABEL[status]}
    </span>
  );
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const FILE_ICON_COLOR: Record<string, string> = {
  pdf: '#EF4444', docx: '#3B82F6', txt: '#64748B', md: '#8B5CF6',
};

// ── Upload Modal ──────────────────────────────────────────────────────────────

interface UploadModalProps { onClose: () => void; onDone: () => void; }

function UploadModal({ onClose, onDone }: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async () => {
    if (!file) { setError('Please select a file'); return; }
    setError(null);
    setProgress(0);
    try {
      await uploadDocument(file, setProgress);
      onDone();
    } catch (e: any) {
      setError(e.message);
      setProgress(null);
    }
  };

  const uploading = progress !== null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="w-full max-w-md rounded-2xl p-6 space-y-4"
        style={{ background: '#fff', border: '1px solid #E2E8F0' }}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base" style={{ color: '#172033' }}>Upload Document</h3>
          <button onClick={onClose} disabled={uploading}><X size={18} style={{ color: '#64748B' }} /></button>
        </div>

        <div
          onClick={() => fileRef.current?.click()}
          className="flex flex-col items-center gap-3 px-4 py-8 rounded-xl cursor-pointer transition-colors"
          style={{ border: '2px dashed #C7D2FE', background: '#F8FAFF' }}>
          <Upload size={24} style={{ color: '#3B82F6' }} />
          {file ? (
            <div className="text-center">
              <p className="text-sm font-semibold" style={{ color: '#172033' }}>{file.name}</p>
              <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{formatSize(file.size)}</p>
            </div>
          ) : (
            <div className="text-center">
              <p className="text-sm font-semibold" style={{ color: '#172033' }}>Click to select a file</p>
              <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>PDF, DOCX, TXT, MD — max 20 MB</p>
            </div>
          )}
          {file && (
            <button onClick={e => { e.stopPropagation(); setFile(null); }}
              className="text-xs px-2 py-1 rounded-lg" style={{ color: '#EF4444', background: '#FEF2F2' }}>
              Remove
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden"
          onChange={e => setFile(e.target.files?.[0] ?? null)} />

        {uploading && (
          <div>
            <div className="flex justify-between text-xs mb-1" style={{ color: '#64748B' }}>
              <span>Uploading…</span><span>{progress}%</span>
            </div>
            <div className="w-full rounded-full h-1.5" style={{ background: '#E2E8F0' }}>
              <div className="h-1.5 rounded-full transition-all"
                style={{ width: `${progress}%`, background: 'linear-gradient(90deg,#3B82F6,#7C3AED)' }} />
            </div>
          </div>
        )}

        {error && <p className="text-xs" style={{ color: '#EF4444' }}>{error}</p>}

        <div className="flex gap-2 pt-1">
          <button onClick={onClose} disabled={uploading}
            className="flex-1 py-2 rounded-xl text-sm font-semibold"
            style={{ background: '#F5F7FB', color: '#64748B', border: '1px solid #E2E8F0' }}>
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={uploading || !file}
            className="flex-1 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            {uploading ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Document List ─────────────────────────────────────────────────────────────

interface DocListProps {
  documents: Document[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

function DocumentList({ documents, selectedId, onSelect, onDelete }: DocListProps) {
  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg,#EEF2FF,#F3E8FF)' }}>
          <FileText size={24} style={{ color: '#7C3AED' }} />
        </div>
        <p className="font-semibold text-sm" style={{ color: '#172033' }}>No documents yet</p>
        <p className="text-xs text-center max-w-xs" style={{ color: '#94A3B8' }}>
          Upload PDFs, Word documents, text files or Markdown. The AI will extract and summarize the content.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {documents.map(doc => (
        <div key={doc.id}
          onClick={() => onSelect(doc.id)}
          className="group flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer transition-all"
          style={{
            background: selectedId === doc.id ? '#EEF2FF' : '#F8FAFF',
            border: `1px solid ${selectedId === doc.id ? '#C7D2FE' : '#E2E8F0'}`,
          }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: `${FILE_ICON_COLOR[doc.file_type] ?? '#64748B'}18` }}>
            <FileText size={16} style={{ color: FILE_ICON_COLOR[doc.file_type] ?? '#64748B' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: '#172033' }}>{doc.title}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs uppercase font-bold" style={{ color: FILE_ICON_COLOR[doc.file_type] ?? '#64748B' }}>
                {doc.file_type}
              </span>
              <span className="text-xs" style={{ color: '#94A3B8' }}>· {formatSize(doc.file_size_bytes)}</span>
              {doc.word_count && <span className="text-xs" style={{ color: '#94A3B8' }}>· {doc.word_count.toLocaleString()} words</span>}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <StatusBadge status={doc.processing_status} />
            <button onClick={e => { e.stopPropagation(); onDelete(doc.id); }}
              className="p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50">
              <Trash2 size={14} style={{ color: '#EF4444' }} />
            </button>
            <ChevronRight size={14} style={{ color: '#94A3B8' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Detail Panel ──────────────────────────────────────────────────────────────

function DocumentDetailPanel({ doc, onClose, onRefreshList }: {
  doc: Document; onClose: () => void; onRefreshList: () => void;
}) {
  const [tab, setTab] = useState<'summary' | 'text'>('summary');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleVal, setTitleVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [indexDone, setIndexDone] = useState(false);

  const handleRename = async () => {
    if (!titleVal.trim()) return;
    setBusy(true);
    try { await renameDocument(doc.id, titleVal.trim()); onRefreshList(); }
    catch { /* ignore */ }
    finally { setBusy(false); setEditingTitle(false); }
  };

  const handleRetry = async () => {
    setBusy(true);
    try { await retryProcessing(doc.id); onRefreshList(); }
    catch { /* ignore */ }
    finally { setBusy(false); }
  };

  const handleDownload = async () => {
    try {
      const url = await getDownloadUrl(doc.id);
      window.open(url, '_blank');
    } catch { /* ignore */ }
  };

  const handleIndex = async () => {
    setIndexing(true);
    try { await indexForRag(doc.id); setIndexDone(true); }
    catch { /* ignore */ }
    finally { setIndexing(false); }
  };

  const isProcessing = !['completed', 'failed'].includes(doc.processing_status);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {editingTitle ? (
            <div className="flex items-center gap-2">
              <input value={titleVal} onChange={e => setTitleVal(e.target.value)}
                className="flex-1 px-2 py-1 rounded-lg text-sm font-bold outline-none"
                style={{ border: '1px solid #C7D2FE', color: '#172033' }}
                autoFocus onKeyDown={e => e.key === 'Enter' && handleRename()} />
              <button onClick={handleRename} disabled={busy}><Check size={16} style={{ color: '#10B981' }} /></button>
              <button onClick={() => setEditingTitle(false)}><X size={16} style={{ color: '#94A3B8' }} /></button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base truncate" style={{ color: '#172033' }}>{doc.title}</h3>
              <button onClick={() => { setTitleVal(doc.title); setEditingTitle(true); }}>
                <Edit2 size={13} style={{ color: '#94A3B8' }} />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <StatusBadge status={doc.processing_status} />
            <span className="text-xs uppercase font-bold" style={{ color: FILE_ICON_COLOR[doc.file_type] ?? '#64748B' }}>
              {doc.file_type}
            </span>
            <span className="text-xs" style={{ color: '#94A3B8' }}>{formatSize(doc.file_size_bytes)}</span>
            {doc.page_count && <span className="text-xs" style={{ color: '#94A3B8' }}>{doc.page_count} pages</span>}
            {doc.word_count && <span className="text-xs" style={{ color: '#94A3B8' }}>{doc.word_count.toLocaleString()} words</span>}
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {doc.processing_status === 'completed' && (
            <button onClick={handleIndex} disabled={indexing}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-80 disabled:opacity-50"
              style={{ background: indexDone ? '#F0FDF4' : '#EEF2FF', color: indexDone ? '#10B981' : '#7C3AED', border: `1px solid ${indexDone ? '#BBF7D0' : '#C7D2FE'}` }}
              title="Index for AI chat">
              {indexing ? <RefreshCw size={12} className="animate-spin" /> : <Brain size={12} />}
              {indexDone ? 'Indexed' : 'Index for AI'}
            </button>
          )}
          <button onClick={handleDownload} className="p-1.5 rounded-lg hover:bg-slate-100">
            <Download size={15} style={{ color: '#64748B' }} />
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X size={18} style={{ color: '#64748B' }} />
          </button>
        </div>
      </div>

      {/* Processing banner */}
      {isProcessing && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
          <RefreshCw size={15} className="animate-spin" style={{ color: '#3B82F6' }} />
          <p className="text-sm" style={{ color: '#3B82F6' }}>
            {STATUS_LABEL[doc.processing_status]} — this may take a moment.
          </p>
        </div>
      )}

      {/* Failed banner */}
      {doc.processing_status === 'failed' && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
          <AlertCircle size={15} style={{ color: '#EF4444' }} />
          <p className="text-sm flex-1" style={{ color: '#EF4444' }}>
            {doc.error_message ?? 'Processing failed.'}
          </p>
          <button onClick={handleRetry} disabled={busy}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-lg"
            style={{ background: '#EF4444', color: '#fff' }}>
            <RotateCcw size={12} /> Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      {doc.processing_status === 'completed' && (
        <>
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#F5F7FB' }}>
            {(['summary', 'text'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all"
                style={{
                  background: tab === t ? '#fff' : 'transparent',
                  color: tab === t ? '#172033' : '#64748B',
                  boxShadow: tab === t ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}>
                {t === 'text' ? 'Extracted Text' : 'Summary'}
              </button>
            ))}
          </div>

          {/* Summary tab */}
          {tab === 'summary' && (
            <div className="space-y-4">
              {doc.summary ? (
                <>
                  <div>
                    <p className="text-xs font-semibold mb-1" style={{ color: '#64748B' }}>SUMMARY</p>
                    <p className="text-sm leading-relaxed" style={{ color: '#172033' }}>{doc.summary}</p>
                  </div>
                  {doc.key_points.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold mb-2" style={{ color: '#64748B' }}>KEY POINTS</p>
                      <ul className="space-y-1">
                        {doc.key_points.map((p, i) => (
                          <li key={i} className="flex gap-2 text-sm" style={{ color: '#172033' }}>
                            <span style={{ color: '#3B82F6' }}>•</span>{p}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-center py-8" style={{ color: '#94A3B8' }}>No summary available.</p>
              )}
            </div>
          )}

          {/* Extracted text tab */}
          {tab === 'text' && (
            <div className="max-h-96 overflow-y-auto">
              {doc.extracted_text ? (
                <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: '#172033' }}>
                  {doc.extracted_text}
                </p>
              ) : (
                <p className="text-sm text-center py-8" style={{ color: '#94A3B8' }}>No extracted text available.</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function DocumentsPage() {
  const { documents, loading, error, refresh } = useDocuments();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const selectedDoc = documents.find(d => d.id === selectedId) ?? null;

  const handleDelete = useCallback(async (id: string) => {
    if (!confirm('Delete this document permanently?')) return;
    try {
      await deleteDocument(id);
      if (selectedId === id) setSelectedId(null);
      refresh();
    } catch { /* ignore */ }
  }, [selectedId, refresh]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Documents</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>Upload, extract and summarize documents with AI</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refresh} className="p-2 rounded-xl transition-colors hover:bg-slate-100">
            <RefreshCw size={15} style={{ color: '#64748B' }} />
          </button>
          <button
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            <Upload size={15} /> Upload
          </button>
        </div>
      </div>

      {/* Body */}
      <div className={`grid gap-5 ${selectedDoc ? 'grid-cols-[1fr_420px]' : 'grid-cols-1'}`}>
        <Card>
          {loading ? (
            <div className="flex items-center justify-center py-16 gap-2">
              <RefreshCw size={16} className="animate-spin" style={{ color: '#3B82F6' }} />
              <span className="text-sm" style={{ color: '#64748B' }}>Loading documents…</span>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-16 gap-2">
              <AlertCircle size={16} style={{ color: '#EF4444' }} />
              <span className="text-sm" style={{ color: '#EF4444' }}>{error}</span>
            </div>
          ) : (
            <DocumentList
              documents={documents}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onDelete={handleDelete}
            />
          )}
        </Card>

        {selectedDoc && (
          <Card>
            <DocumentDetailPanel
              doc={selectedDoc}
              onClose={() => setSelectedId(null)}
              onRefreshList={refresh}
            />
          </Card>
        )}
      </div>

      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onDone={() => { setShowUpload(false); refresh(); }}
        />
      )}
    </div>
  );
}
