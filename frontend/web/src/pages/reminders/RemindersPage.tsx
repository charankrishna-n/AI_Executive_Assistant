import { useState, useCallback, useEffect, useRef } from 'react';
import {
  Bell, Plus, X, Clock, RefreshCw, AlertCircle,
  Check, AlarmClock, Trash2, Edit2, Repeat,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import {
  useReminders, createReminder, updateReminder,
  snoozeReminder, dismissReminder, completeReminder, deleteReminder,
} from './useReminders';
import type { Reminder, ReminderRecurrence, ReminderStatus } from './reminders.types';

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<ReminderStatus, { label: string; color: string; bg: string }> = {
  pending:   { label: 'Pending',   color: '#3B82F6', bg: '#EFF6FF' },
  snoozed:   { label: 'Snoozed',   color: '#F59E0B', bg: '#FFFBEB' },
  dismissed: { label: 'Dismissed', color: '#94A3B8', bg: '#F1F5F9' },
  completed: { label: 'Completed', color: '#10B981', bg: '#F0FDF4' },
};

const RECURRENCE_LABELS: Record<ReminderRecurrence, string> = {
  none: 'One-time', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly',
};

const SNOOZE_OPTIONS = [
  { label: '5 min',  minutes: 5 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function isOverdue(r: Reminder): boolean {
  return r.status === 'pending' && new Date(r.remind_at) < new Date();
}

/** ISO string → "YYYY-MM-DDTHH:mm" in local time for datetime-local input */
function isoToLocalDatetime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local gives "YYYY-MM-DDTHH:mm" with no timezone — treat as local */
function localDatetimeToISO(value: string): string {
  const [datePart, timePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

function formatDateTime(dt: string): string {
  return new Date(dt).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

function groupReminders(reminders: Reminder[]) {
  const overdue: Reminder[] = [];
  const upcoming: Reminder[] = [];
  const snoozed: Reminder[] = [];
  const done: Reminder[] = [];

  for (const r of reminders) {
    if (r.status === 'completed' || r.status === 'dismissed') { done.push(r); continue; }
    if (r.status === 'snoozed') { snoozed.push(r); continue; }
    if (isOverdue(r)) { overdue.push(r); continue; }
    upcoming.push(r);
  }
  return { overdue, upcoming, snoozed, done };
}

// ── Reminder Form Dialog ──────────────────────────────────────────────────────

interface ReminderFormProps {
  initial?: Reminder | null;
  onClose: () => void;
  onSaved: () => void;
}

function ReminderFormDialog({ initial, onClose, onSaved }: ReminderFormProps) {
  const editing = !!initial;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [remindAt, setRemindAt] = useState(
    initial?.remind_at ? isoToLocalDatetime(initial.remind_at) : ''
  );
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>(initial?.recurrence ?? 'none');
  const [recurrenceEnd, setRecurrenceEnd] = useState(
    initial?.recurrence_end_at ? isoToLocalDatetime(initial.recurrence_end_at) : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!title.trim()) { setError('Title is required'); return; }
    if (!remindAt)     { setError('Remind date & time is required'); return; }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        note: note || undefined,
        remind_at: localDatetimeToISO(remindAt),
        recurrence,
        recurrence_end_at: recurrenceEnd ? localDatetimeToISO(recurrenceEnd) : null,
      };
      if (editing && initial) {
        await updateReminder(initial.id, payload);
      } else {
        await createReminder(payload);
      }
      onSaved();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="w-full max-w-md rounded-2xl p-6 space-y-4"
        style={{ background: '#fff', border: '1px solid #E2E8F0' }}>

        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base" style={{ color: '#172033' }}>
            {editing ? 'Edit Reminder' : 'New Reminder'}
          </h3>
          <button onClick={onClose}><X size={18} style={{ color: '#64748B' }} /></button>
        </div>

        {/* Title */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Title *</label>
          <input value={title} onChange={e => setTitle(e.target.value)}
            placeholder="Reminder title" autoFocus
            className="w-full px-3 py-2 rounded-xl text-sm outline-none"
            style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
        </div>

        {/* Note */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Note</label>
          <textarea value={note} onChange={e => setNote(e.target.value)}
            placeholder="Optional note" rows={2}
            className="w-full px-3 py-2 rounded-xl text-sm outline-none resize-none"
            style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
        </div>

        {/* Date & time */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Remind At *</label>
          <input type="datetime-local" value={remindAt} onChange={e => setRemindAt(e.target.value)}
            className="w-full px-3 py-2 rounded-xl text-sm outline-none"
            style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
        </div>

        {/* Recurrence */}
        <div>
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Recurrence</label>
          <div className="grid grid-cols-4 gap-1.5">
            {(['none', 'daily', 'weekly', 'monthly'] as ReminderRecurrence[]).map(r => (
              <button key={r} onClick={() => setRecurrence(r)}
                className="py-1.5 rounded-xl text-xs font-semibold transition-all"
                style={{
                  background: recurrence === r ? '#EEF2FF' : '#F5F7FB',
                  color: recurrence === r ? '#3B82F6' : '#64748B',
                  border: `1px solid ${recurrence === r ? '#C7D2FE' : '#E2E8F0'}`,
                }}>
                {RECURRENCE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>

        {/* Recurrence end */}
        {recurrence !== 'none' && (
          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>
              Recurrence End Date (optional)
            </label>
            <input type="datetime-local" value={recurrenceEnd} onChange={e => setRecurrenceEnd(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
          </div>
        )}

        {error && <p className="text-xs" style={{ color: '#EF4444' }}>{error}</p>}

        <div className="flex gap-2 pt-1">
          <button onClick={onClose}
            className="flex-1 py-2 rounded-xl text-sm font-semibold"
            style={{ background: '#F5F7FB', color: '#64748B', border: '1px solid #E2E8F0' }}>
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex-1 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Reminder'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Snooze Popover ────────────────────────────────────────────────────────────

function SnoozeMenu({ id, onDone, onClose }: { id: string; onDone: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  const handleSnooze = async (minutes: number) => {
    setBusy(true);
    try { await snoozeReminder(id, minutes); onDone(); }
    catch { /* ignore */ }
    finally { setBusy(false); }
  };

  return (
    <div ref={ref} className="absolute right-0 top-8 z-20 rounded-xl shadow-lg py-1"
      style={{ background: '#fff', border: '1px solid #E2E8F0', minWidth: 120 }}>
      {SNOOZE_OPTIONS.map(({ label, minutes }) => (
        <button key={minutes} onClick={() => handleSnooze(minutes)} disabled={busy}
          className="w-full text-left px-4 py-2 text-xs font-medium hover:bg-slate-50 transition-colors"
          style={{ color: '#172033' }}>
          {label}
        </button>
      ))}
    </div>
  );
}

// ── Reminder Card ─────────────────────────────────────────────────────────────

function ReminderCard({ reminder, onEdit, onRefresh }: {
  reminder: Reminder;
  onEdit: (r: Reminder) => void;
  onRefresh: () => void;
}) {
  const [showSnooze, setShowSnooze] = useState(false);
  const overdue = isOverdue(reminder);
  const sc = STATUS_CONFIG[reminder.status];
  const isActive = reminder.status === 'pending' || reminder.status === 'snoozed';

  const handle = async (fn: () => Promise<unknown>) => {
    try { await fn(); onRefresh(); } catch { /* ignore */ }
  };

  return (
    <div className="group relative flex items-start gap-3 px-4 py-3 rounded-xl transition-all"
      style={{
        border: `1px solid ${overdue ? '#FECACA' : '#E2E8F0'}`,
        background: overdue ? '#FFF5F5' : '#FAFAFA',
      }}>

      {/* Status dot */}
      <div className="mt-1 w-2 h-2 rounded-full flex-shrink-0"
        style={{ background: sc.color }} />

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold" style={{ color: '#172033' }}>{reminder.title}</p>
        {reminder.note && (
          <p className="text-xs mt-0.5 line-clamp-1" style={{ color: '#94A3B8' }}>{reminder.note}</p>
        )}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ color: sc.color, background: sc.bg }}>
            {sc.label}
          </span>
          <span className="flex items-center gap-1 text-xs" style={{ color: overdue ? '#EF4444' : '#64748B' }}>
            <Clock size={11} />
            {reminder.status === 'snoozed' && reminder.snoozed_until
              ? `Snoozed until ${formatDateTime(reminder.snoozed_until)}`
              : formatDateTime(reminder.remind_at)}
          </span>
          {reminder.recurrence !== 'none' && (
            <span className="flex items-center gap-1 text-xs" style={{ color: '#7C3AED' }}>
              <Repeat size={10} />{RECURRENCE_LABELS[reminder.recurrence]}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        {isActive && (
          <>
            <button onClick={() => handle(() => completeReminder(reminder.id))}
              className="p-1.5 rounded-lg hover:bg-green-50" title="Mark complete">
              <Check size={14} style={{ color: '#10B981' }} />
            </button>
            <div className="relative">
              <button onClick={() => setShowSnooze(v => !v)}
                className="p-1.5 rounded-lg hover:bg-yellow-50" title="Snooze">
                <AlarmClock size={14} style={{ color: '#F59E0B' }} />
              </button>
              {showSnooze && (
                <SnoozeMenu
                  id={reminder.id}
                  onDone={() => { setShowSnooze(false); onRefresh(); }}
                  onClose={() => setShowSnooze(false)}
                />
              )}
            </div>
            <button onClick={() => handle(() => dismissReminder(reminder.id))}
              className="p-1.5 rounded-lg hover:bg-slate-100" title="Dismiss">
              <X size={14} style={{ color: '#94A3B8' }} />
            </button>
          </>
        )}
        <button onClick={() => onEdit(reminder)} className="p-1.5 rounded-lg hover:bg-slate-100">
          <Edit2 size={14} style={{ color: '#64748B' }} />
        </button>
        <button onClick={() => handle(() => deleteReminder(reminder.id))}
          className="p-1.5 rounded-lg hover:bg-red-50">
          <Trash2 size={14} style={{ color: '#EF4444' }} />
        </button>
      </div>
    </div>
  );
}

// ── Section ───────────────────────────────────────────────────────────────────

function Section({ title, reminders, color, onEdit, onRefresh }: {
  title: string; reminders: Reminder[]; color: string;
  onEdit: (r: Reminder) => void; onRefresh: () => void;
}) {
  if (reminders.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color }}>
        {title} ({reminders.length})
      </p>
      <div className="space-y-2">
        {reminders.map(r => (
          <ReminderCard key={r.id} reminder={r} onEdit={onEdit} onRefresh={onRefresh} />
        ))}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function RemindersPage() {
  const { reminders, loading, error, refresh } = useReminders();
  const [showForm, setShowForm] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);

  const handleEdit = useCallback((r: Reminder) => {
    setEditingReminder(r);
    setShowForm(true);
  }, []);

  const { overdue, upcoming, snoozed, done } = groupReminders(reminders);
  const activeCount = overdue.length + upcoming.length + snoozed.length;

  return (
    <div className="max-w-3xl mx-auto space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Reminders</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>
            {activeCount > 0 ? `${activeCount} active reminder${activeCount !== 1 ? 's' : ''}` : 'Smart reminders tied to your schedule'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={refresh} className="p-2 rounded-xl hover:bg-slate-100 transition-colors">
            <RefreshCw size={15} style={{ color: '#64748B' }} />
          </button>
          <button
            onClick={() => { setEditingReminder(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(110deg,#3B82F6,#7C3AED)' }}>
            <Plus size={15} /> Add Reminder
          </button>
        </div>
      </div>

      {/* Content */}
      <Card>
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2">
            <RefreshCw size={16} className="animate-spin" style={{ color: '#3B82F6' }} />
            <span className="text-sm" style={{ color: '#64748B' }}>Loading reminders…</span>
          </div>
        ) : error ? (
          <div className="flex items-center justify-center py-16 gap-2">
            <AlertCircle size={16} style={{ color: '#EF4444' }} />
            <span className="text-sm" style={{ color: '#EF4444' }}>{error}</span>
          </div>
        ) : reminders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 space-y-3">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg,#EEF2FF,#F3E8FF)' }}>
              <Bell size={24} style={{ color: '#7C3AED' }} />
            </div>
            <p className="font-semibold text-sm" style={{ color: '#172033' }}>No reminders set</p>
            <p className="text-xs text-center max-w-xs" style={{ color: '#94A3B8' }}>
              Set smart reminders that integrate with your calendar and tasks.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <Section title="Overdue"  reminders={overdue}   color="#EF4444" onEdit={handleEdit} onRefresh={refresh} />
            <Section title="Upcoming" reminders={upcoming}  color="#3B82F6" onEdit={handleEdit} onRefresh={refresh} />
            <Section title="Snoozed"  reminders={snoozed}   color="#F59E0B" onEdit={handleEdit} onRefresh={refresh} />
            <Section title="Done"     reminders={done}      color="#94A3B8" onEdit={handleEdit} onRefresh={refresh} />
          </div>
        )}
      </Card>

      {/* Form dialog */}
      {showForm && (
        <ReminderFormDialog
          initial={editingReminder}
          onClose={() => { setShowForm(false); setEditingReminder(null); }}
          onSaved={() => { setShowForm(false); setEditingReminder(null); refresh(); }}
        />
      )}
    </div>
  );
}
