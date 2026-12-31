import { useState, useRef, useCallback } from 'react';
import {
  Video, Plus, Upload, RefreshCw, Trash2, ChevronRight,
  CheckSquare, AlertCircle, Clock, Mic, X, Edit2, Check,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import {
  useMeetings, useMeetingDetail,
  createMeeting, deleteMeeting, renameMeeting,
  uploadAudio, retryProcessing,
  updateActionItem, deleteActionItem, renameSpeaker,
} from './useMeetings';
import type { Meeting, MeetingActionItem, ProcessingStatus } from './meetings.types';

// ── helpers ──────────────────────────────────────────────────────────────────

const STATUS_COLOR: Record<ProcessingStatus, string> = {
  uploaded: '#F59E0B',
  transcribing: '#3B82F6',
  summarizing: '#8B5CF6',
  extracting_actions: '#06B6D4',
  completed: '#10B981',
  failed: '#EF4444',
};

const STATUS_LABEL: Record<ProcessingStatus, string> = {
  uploaded: 'Uploaded',
  transcribing: 'Transcribing…',
  summarizing: 'Summarizing…',
  extracting_actions: 'Extracting actions…',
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

function formatDuration(secs: number | null) {
  if (!secs) return null;
  const m = Math.floor(secs / 60), s = secs % 60;
  return `${m}m ${s}s`;
}

function PriorityBadge({ priority }: { priority: MeetingActionItem['priority'] }) {
  const map = { low: '#10B981', medium: '#F59E0B', high: '#EF4444' };
  const c = map[priority];
  return (
    <span style={{ background: `${c}18`, color: c, border: `1px solid ${c}40` }}
      className="text-xs font-semibold px-2 py-0.5 rounded-full capitalize">{priority}</span>
  );
}

// ── Upload Modal ──────────────────────────────────────────────────────────────

interface UploadModalProps { onClose: () => void; onDone: () => void; }

function UploadModal({ onClose, onDone }: UploadModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async () => {
    if (!title.trim()) { setError('Title is required'); return; }
    setError(null);
    try {
      const meeting = await createMeeting(title.trim(), description.trim() || undefined);
      if (file) {
        setProgress(0);
        await uploadAudio(meeting.id, file, setProgress);
      }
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
          <h3 className="font-bold text-base" style={{ color: '#172033' }}>New Meeting</h3>
          <button onClick={onClose} disabled={uploading}><X size={18} style={{ color: '#64748B' }} /></button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#64748B' }}>Title *</label>
            <input value={title} onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Q3 Planning Meeting"
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
          </div>
          <div>
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#64748B' }}>Description</label>
            <input value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
          </div>
          <div>
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#64748B' }}>Audio File (optional)</label>
            <div
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-3 px-3 py-3 rounded-xl cursor-pointer transition-colors"
              style={{ border: '2px dashed #C7D2FE', background: '#F8FAFF' }}>
              <Upload size={16} style={{ color: '#3B82F6' }} />
              <span className="text-sm" style={{ color: file ? '#172033' : '#94A3B8' }}>
                {file ? file.name : 'Click to select audio file'}
              </span>
              {file && <button onClick={e => { e.stopPropagation(); setFile(null); }}><X size={14} style={{ color: '#94A3B8' }} /></button>}
            </div>
            <input ref={fileRef} type="file" accept="audio/*,video/*" className="hidden"
              onChange={e => setFile(e.target.files?.[0] ?? null)} />
            <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>MP3, MP4, WAV, M4A, WebM — max 100 MB</p>
          </div>
        </div>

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
          <button onClick={handleSubmit} disabled={uploading || !title.trim()}
            className="flex-1 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            {uploading ? 'Uploading…' : file ? 'Create & Upload' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Meeting List ──────────────────────────────────────────────────────────────

interface MeetingListProps {
  meetings: Meeting[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

function MeetingList({ meetings, selectedId, onSelect, onDelete }: MeetingListProps) {
  if (meetings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg,#EEF2FF,#F3E8FF)' }}>
          <Video size={24} style={{ color: '#7C3AED' }} />
        </div>
        <p className="font-semibold text-sm" style={{ color: '#172033' }}>No meetings yet</p>
        <p className="text-xs text-center max-w-xs" style={{ color: '#94A3B8' }}>
          Create a meeting and upload a recording to get AI-powered transcriptions, summaries and action items.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {meetings.map(m => (
        <div key={m.id}
          onClick={() => onSelect(m.id)}
          className="group flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer transition-all"
          style={{
            background: selectedId === m.id ? '#EEF2FF' : '#F8FAFF',
            border: `1px solid ${selectedId === m.id ? '#C7D2FE' : '#E2E8F0'}`,
          }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#EEF2FF,#F3E8FF)' }}>
            <Mic size={16} style={{ color: '#7C3AED' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: '#172033' }}>{m.title}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs" style={{ color: '#94A3B8' }}>
                {new Date(m.meeting_date).toLocaleDateString()}
              </span>
              {m.duration_seconds && (
                <span className="text-xs" style={{ color: '#94A3B8' }}>· {formatDuration(m.duration_seconds)}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <StatusBadge status={m.processing_status} />
            <button onClick={e => { e.stopPropagation(); onDelete(m.id); }}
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

function MeetingDetailPanel({ id, onClose, onRefreshList }: { id: string; onClose: () => void; onRefreshList: () => void }) {
  const { meeting, loading, error, refresh } = useMeetingDetail(id);
  const [tab, setTab] = useState<'summary' | 'transcript' | 'actions'>('summary');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleVal, setTitleVal] = useState('');
  const [renamingOld, setRenamingOld] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [busy, setBusy] = useState(false);

  const handleRename = async () => {
    if (!titleVal.trim()) return;
    setBusy(true);
    try { await renameMeeting(id, titleVal.trim()); refresh(); onRefreshList(); }
    catch { /* ignore */ }
    finally { setBusy(false); setEditingTitle(false); }
  };

  const handleRetry = async () => {
    setBusy(true);
    try { await retryProcessing(id); refresh(); onRefreshList(); }
    catch { /* ignore */ }
    finally { setBusy(false); }
  };

  const handleSpeakerRename = async () => {
    if (!renamingOld || !renameVal.trim()) return;
    setBusy(true);
    try { await renameSpeaker(id, renamingOld, renameVal.trim()); refresh(); }
    catch { /* ignore */ }
    finally { setBusy(false); setRenamingOld(null); setRenameVal(''); }
  };

  const handleToggleAction = async (item: MeetingActionItem) => {
    const next = item.status === 'completed' ? 'pending' : 'completed';
    try { await updateActionItem(id, item.id, { status: next }); refresh(); }
    catch { /* ignore */ }
  };

  const handleDeleteAction = async (itemId: string) => {
    try { await deleteActionItem(id, itemId); refresh(); }
    catch { /* ignore */ }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <RefreshCw size={20} className="animate-spin" style={{ color: '#3B82F6' }} />
    </div>
  );

  if (error || !meeting) return (
    <div className="flex flex-col items-center justify-center h-64 gap-2">
      <AlertCircle size={20} style={{ color: '#EF4444' }} />
      <p className="text-sm" style={{ color: '#EF4444' }}>{error ?? 'Meeting not found'}</p>
    </div>
  );

  const isProcessing = !['completed', 'failed'].includes(meeting.processing_status);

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
              <h3 className="font-bold text-base truncate" style={{ color: '#172033' }}>{meeting.title}</h3>
              <button onClick={() => { setTitleVal(meeting.title); setEditingTitle(true); }}>
                <Edit2 size={13} style={{ color: '#94A3B8' }} />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 mt-1">
            <StatusBadge status={meeting.processing_status} />
            {meeting.duration_seconds && (
              <span className="text-xs flex items-center gap-1" style={{ color: '#94A3B8' }}>
                <Clock size={11} />{formatDuration(meeting.duration_seconds)}
              </span>
            )}
          </div>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg flex-shrink-0">
          <X size={18} style={{ color: '#64748B' }} />
        </button>
      </div>

      {/* Processing state */}
      {isProcessing && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
          <RefreshCw size={15} className="animate-spin" style={{ color: '#3B82F6' }} />
          <p className="text-sm" style={{ color: '#3B82F6' }}>
            {STATUS_LABEL[meeting.processing_status]} — this may take a minute.
          </p>
          <button onClick={refresh} className="ml-auto text-xs font-semibold" style={{ color: '#3B82F6' }}>Refresh</button>
        </div>
      )}

      {meeting.processing_status === 'failed' && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
          <AlertCircle size={15} style={{ color: '#EF4444' }} />
          <p className="text-sm flex-1" style={{ color: '#EF4444' }}>
            {meeting.error_message ?? 'Processing failed.'}
          </p>
          <button onClick={handleRetry} disabled={busy}
            className="text-xs font-semibold px-3 py-1 rounded-lg"
            style={{ background: '#EF4444', color: '#fff' }}>
            Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      {meeting.processing_status === 'completed' && (
        <>
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#F5F7FB' }}>
            {(['summary', 'transcript', 'actions'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all"
                style={{
                  background: tab === t ? '#fff' : 'transparent',
                  color: tab === t ? '#172033' : '#64748B',
                  boxShadow: tab === t ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}>
                {t === 'actions' ? 'Action Items' : t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          {/* Summary tab */}
          {tab === 'summary' && meeting.summary && (
            <div className="space-y-4">
              {meeting.summary.overview && (
                <div>
                  <p className="text-xs font-semibold mb-1" style={{ color: '#64748B' }}>OVERVIEW</p>
                  <p className="text-sm leading-relaxed" style={{ color: '#172033' }}>{meeting.summary.overview}</p>
                </div>
              )}
              {meeting.summary.key_points.length > 0 && (
                <div>
                  <p className="text-xs font-semibold mb-2" style={{ color: '#64748B' }}>KEY POINTS</p>
                  <ul className="space-y-1">
                    {meeting.summary.key_points.map((p, i) => (
                      <li key={i} className="flex gap-2 text-sm" style={{ color: '#172033' }}>
                        <span style={{ color: '#3B82F6' }}>•</span>{p}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {meeting.summary.decisions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold mb-2" style={{ color: '#64748B' }}>DECISIONS</p>
                  <ul className="space-y-1">
                    {meeting.summary.decisions.map((d, i) => (
                      <li key={i} className="flex gap-2 text-sm" style={{ color: '#172033' }}>
                        <span style={{ color: '#10B981' }}>✓</span>{d}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {meeting.summary.unresolved_issues.length > 0 && (
                <div>
                  <p className="text-xs font-semibold mb-2" style={{ color: '#64748B' }}>UNRESOLVED</p>
                  <ul className="space-y-1">
                    {meeting.summary.unresolved_issues.map((u, i) => (
                      <li key={i} className="flex gap-2 text-sm" style={{ color: '#172033' }}>
                        <span style={{ color: '#F59E0B' }}>?</span>{u}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Transcript tab */}
          {tab === 'transcript' && (
            <div className="space-y-3">
              {meeting.segments.length > 0 ? (
                <>
                  {/* Speaker rename UI */}
                  {renamingOld ? (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
                      style={{ background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
                      <span className="text-xs" style={{ color: '#64748B' }}>Rename "{renamingOld}" to:</span>
                      <input value={renameVal} onChange={e => setRenameVal(e.target.value)}
                        className="flex-1 px-2 py-1 rounded-lg text-xs outline-none"
                        style={{ border: '1px solid #C7D2FE' }}
                        autoFocus onKeyDown={e => e.key === 'Enter' && handleSpeakerRename()} />
                      <button onClick={handleSpeakerRename} disabled={busy}><Check size={14} style={{ color: '#10B981' }} /></button>
                      <button onClick={() => setRenamingOld(null)}><X size={14} style={{ color: '#94A3B8' }} /></button>
                    </div>
                  ) : null}
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {meeting.segments.map(seg => (
                      <div key={seg.id} className="flex gap-3">
                        <button
                          onClick={() => { setRenamingOld(seg.speaker_label); setRenameVal(seg.speaker_label); }}
                          className="text-xs font-bold flex-shrink-0 mt-0.5 hover:underline"
                          style={{ color: '#7C3AED', minWidth: 72 }}>
                          {seg.speaker_label}
                        </button>
                        <div className="flex-1">
                          <p className="text-sm leading-relaxed" style={{ color: '#172033' }}>{seg.text}</p>
                          <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>
                            {Math.floor(seg.start_time / 60)}:{String(Math.floor(seg.start_time % 60)).padStart(2, '0')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : meeting.transcript ? (
                <div className="max-h-96 overflow-y-auto">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: '#172033' }}>
                    {meeting.transcript.transcript_text}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-center py-8" style={{ color: '#94A3B8' }}>No transcript available.</p>
              )}
            </div>
          )}

          {/* Action items tab */}
          {tab === 'actions' && (
            <div className="space-y-2">
              {meeting.action_items.length === 0 ? (
                <p className="text-sm text-center py-8" style={{ color: '#94A3B8' }}>No action items extracted.</p>
              ) : meeting.action_items.map(item => (
                <div key={item.id} className="flex items-start gap-3 px-3 py-3 rounded-xl"
                  style={{ background: '#F8FAFF', border: '1px solid #E2E8F0' }}>
                  <button onClick={() => handleToggleAction(item)} className="mt-0.5 flex-shrink-0">
                    <CheckSquare size={16} style={{ color: item.status === 'completed' ? '#10B981' : '#CBD5E1' }} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold" style={{
                      color: '#172033',
                      textDecoration: item.status === 'completed' ? 'line-through' : 'none',
                    }}>{item.task_title}</p>
                    {item.description && <p className="text-xs mt-0.5" style={{ color: '#64748B' }}>{item.description}</p>}
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <PriorityBadge priority={item.priority} />
                      {item.assigned_to && <span className="text-xs" style={{ color: '#94A3B8' }}>→ {item.assigned_to}</span>}
                      {item.deadline && <span className="text-xs" style={{ color: '#94A3B8' }}>{item.deadline}</span>}
                    </div>
                  </div>
                  <button onClick={() => handleDeleteAction(item.id)} className="flex-shrink-0">
                    <Trash2 size={13} style={{ color: '#CBD5E1' }} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function MeetingsPage() {
  const { meetings, loading, error, refresh } = useMeetings();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const handleDelete = useCallback(async (id: string) => {
    if (!confirm('Delete this meeting and all its data?')) return;
    try {
      await deleteMeeting(id);
      if (selectedId === id) setSelectedId(null);
      refresh();
    } catch { /* ignore */ }
  }, [selectedId, refresh]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Meetings</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>Transcription, summaries and action items</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refresh} className="p-2 rounded-xl transition-colors hover:bg-slate-100">
            <RefreshCw size={15} style={{ color: '#64748B' }} />
          </button>
          <button
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            <Plus size={15} /> New Meeting
          </button>
        </div>
      </div>

      {/* Body */}
      <div className={`grid gap-5 ${selectedId ? 'grid-cols-[1fr_420px]' : 'grid-cols-1'}`}>
        {/* List */}
        <Card>
          {loading ? (
            <div className="flex items-center justify-center py-16 gap-2">
              <RefreshCw size={16} className="animate-spin" style={{ color: '#3B82F6' }} />
              <span className="text-sm" style={{ color: '#64748B' }}>Loading meetings…</span>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-16 gap-2">
              <AlertCircle size={16} style={{ color: '#EF4444' }} />
              <span className="text-sm" style={{ color: '#EF4444' }}>{error}</span>
            </div>
          ) : (
            <MeetingList
              meetings={meetings}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onDelete={handleDelete}
            />
          )}
        </Card>

        {/* Detail panel */}
        {selectedId && (
          <Card>
            <MeetingDetailPanel
              id={selectedId}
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
