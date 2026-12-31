import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar, Plus, ChevronLeft, ChevronRight, ExternalLink,
  LogOut, Loader2, AlertCircle, Clock, MapPin, Users,
  Video, X, Edit2, Trash2, RefreshCw, Check,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import { api } from '../../lib/api';
import {
  useCalendarStatus, useCalendarEvents,
  createEvent, updateEvent, deleteEvent,
} from './useCalendar';
import type { CalendarEvent, CreateEventPayload } from './calendar.types';

// ── Date helpers ──────────────────────────────────────────────────────────────

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

function formatDateLabel(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function monthRange(year: number, month: number): { timeMin: string; timeMax: string } {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0, 23, 59, 59);
  return { timeMin: first.toISOString(), timeMax: last.toISOString() };
}

function weekRange(anchor: Date): { timeMin: string; timeMax: string } {
  const day = anchor.getDay();
  const sun = addDays(anchor, -day);
  const sat = addDays(sun, 6);
  return {
    timeMin: startOfDay(sun).toISOString(),
    timeMax: new Date(sat.getFullYear(), sat.getMonth(), sat.getDate(), 23, 59, 59).toISOString(),
  };
}

function toLocalDateTimeInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToISO(val: string): string {
  return val ? new Date(val).toISOString() : '';
}

// ── Event colour by status ────────────────────────────────────────────────────

function eventColor(e: CalendarEvent): string {
  if (e.status === 'cancelled') return '#94A3B8';
  if (e.meetingLink) return '#7C3AED';
  return '#3B82F6';
}

// ── EventModal ────────────────────────────────────────────────────────────────

interface EventModalProps {
  event?: CalendarEvent | null;
  defaultStart?: string;
  onClose: () => void;
  onSaved: () => void;
}

function EventModal({ event, defaultStart, onClose, onSaved }: EventModalProps) {
  const isEdit = !!event;
  const defaultEnd = defaultStart
    ? new Date(new Date(defaultStart).getTime() + 60 * 60 * 1000).toISOString()
    : '';

  const [form, setForm] = useState<CreateEventPayload>({
    title: event?.title ?? '',
    description: event?.description ?? '',
    location: event?.location ?? '',
    start: event?.start ? toLocalDateTimeInput(event.start) : (defaultStart ? toLocalDateTimeInput(defaultStart) : ''),
    end: event?.end ? toLocalDateTimeInput(event.end) : (defaultEnd ? toLocalDateTimeInput(defaultEnd) : ''),
    timeZone: event?.startTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    attendees: event?.attendees.map(a => a.email) ?? [],
    addMeetLink: !!event?.meetingLink,
  });
  const [attendeeInput, setAttendeeInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set(k: keyof CreateEventPayload, v: any) {
    setForm(f => ({ ...f, [k]: v }));
  }

  function addAttendee() {
    const email = attendeeInput.trim();
    if (!email || form.attendees?.includes(email)) return;
    set('attendees', [...(form.attendees ?? []), email]);
    setAttendeeInput('');
  }

  function removeAttendee(email: string) {
    set('attendees', (form.attendees ?? []).filter(e => e !== email));
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: CreateEventPayload = {
        ...form,
        start: localInputToISO(form.start as string),
        end: localInputToISO(form.end as string),
      };
      if (isEdit) {
        await updateEvent(event!.id, payload);
      } else {
        await createEvent(payload);
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" style={{ border: '1px solid #E2E8F0' }}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: '#E2E8F0' }}>
          <h3 className="text-base font-bold" style={{ color: '#172033' }}>{isEdit ? 'Edit Event' : 'New Event'}</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100"><X size={18} style={{ color: '#64748B' }} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl text-sm" style={{ background: '#FEF2F2', color: '#EF4444' }}>
              <AlertCircle size={15} />{error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>Title *</label>
            <input
              required value={form.title}
              onChange={e => set('title', e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }}
              placeholder="Event title"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>Start *</label>
              <input
                required type="datetime-local" value={form.start as string}
                onChange={e => set('start', e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                style={{ border: '1px solid #E2E8F0', color: '#172033' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>End *</label>
              <input
                required type="datetime-local" value={form.end as string}
                onChange={e => set('end', e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                style={{ border: '1px solid #E2E8F0', color: '#172033' }}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>Location</label>
            <input
              value={form.location ?? ''} onChange={e => set('location', e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }}
              placeholder="Optional location"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>Description</label>
            <textarea
              value={form.description ?? ''} onChange={e => set('description', e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none resize-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }}
              placeholder="Optional description"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>Attendees</label>
            <div className="flex gap-2">
              <input
                value={attendeeInput} onChange={e => setAttendeeInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addAttendee(); } }}
                className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
                style={{ border: '1px solid #E2E8F0', color: '#172033' }}
                placeholder="email@example.com"
              />
              <button type="button" onClick={addAttendee}
                className="px-3 py-2 rounded-xl text-sm font-medium"
                style={{ background: '#EEF2FF', color: '#3B82F6' }}>Add</button>
            </div>
            {(form.attendees ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {(form.attendees ?? []).map(email => (
                  <span key={email} className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs"
                    style={{ background: '#F1F5F9', color: '#475569' }}>
                    {email}
                    <button type="button" onClick={() => removeAttendee(email)}><X size={11} /></button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.addMeetLink ?? false}
              onChange={e => set('addMeetLink', e.target.checked)}
              className="rounded" />
            <span className="text-sm" style={{ color: '#172033' }}>Add Google Meet link</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={{ border: '1px solid #E2E8F0', color: '#64748B' }}>Cancel</button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2"
              style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)', opacity: saving ? 0.7 : 1 }}>
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {isEdit ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── EventDetailModal ──────────────────────────────────────────────────────────

interface EventDetailProps {
  event: CalendarEvent;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
}

function EventDetailModal({ event, onClose, onEdit, onDelete, deleting }: EventDetailProps) {
  const color = eventColor(event);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="bg-white rounded-2xl w-full max-w-md" style={{ border: '1px solid #E2E8F0' }}>
        <div className="flex items-start justify-between p-5 border-b" style={{ borderColor: '#E2E8F0' }}>
          <div className="flex items-start gap-3">
            <div className="w-3 h-3 rounded-full mt-1.5 flex-shrink-0" style={{ background: color }} />
            <div>
              <h3 className="text-base font-bold" style={{ color: '#172033' }}>{event.title}</h3>
              {event.status === 'cancelled' && (
                <span className="text-xs font-medium" style={{ color: '#EF4444' }}>Cancelled</span>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100 flex-shrink-0">
            <X size={18} style={{ color: '#64748B' }} />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm" style={{ color: '#475569' }}>
            <Clock size={15} style={{ color: '#94A3B8' }} />
            <span>
              {event.isAllDay
                ? 'All day'
                : `${formatTime(event.start)} – ${formatTime(event.end)}`}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm" style={{ color: '#475569' }}>
            <Calendar size={15} style={{ color: '#94A3B8' }} />
            <span>{new Date(event.start).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
          {event.location && (
            <div className="flex items-center gap-2 text-sm" style={{ color: '#475569' }}>
              <MapPin size={15} style={{ color: '#94A3B8' }} />
              <span>{event.location}</span>
            </div>
          )}
          {event.meetingLink && (
            <a href={event.meetingLink} target="_blank" rel="noreferrer"
              className="flex items-center gap-2 text-sm font-medium"
              style={{ color: '#7C3AED' }}>
              <Video size={15} />
              Join Google Meet
              <ExternalLink size={12} />
            </a>
          )}
          {event.attendees.length > 0 && (
            <div className="flex items-start gap-2 text-sm" style={{ color: '#475569' }}>
              <Users size={15} style={{ color: '#94A3B8', marginTop: 2 }} />
              <div className="flex flex-wrap gap-1">
                {event.attendees.map(a => (
                  <span key={a.email} className="px-2 py-0.5 rounded-lg text-xs"
                    style={{ background: '#F1F5F9', color: '#475569' }}>
                    {a.displayName ?? a.email}
                    {a.self && ' (you)'}
                  </span>
                ))}
              </div>
            </div>
          )}
          {event.description && (
            <p className="text-sm pt-1" style={{ color: '#64748B' }}>{event.description}</p>
          )}
        </div>
        <div className="flex gap-2 px-5 pb-5">
          <button onClick={onEdit}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium"
            style={{ border: '1px solid #E2E8F0', color: '#64748B' }}>
            <Edit2 size={13} /> Edit
          </button>
          <button onClick={onDelete} disabled={deleting}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium"
            style={{ border: '1px solid #FEE2E2', color: '#EF4444', background: deleting ? '#FEF2F2' : undefined }}>
            {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
            Delete
          </button>
          {event.htmlLink && (
            <a href={event.htmlLink} target="_blank" rel="noreferrer"
              className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium"
              style={{ color: '#3B82F6' }}>
              Open in Google <ExternalLink size={12} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ── MonthView ─────────────────────────────────────────────────────────────────

interface MonthViewProps {
  year: number;
  month: number;
  events: CalendarEvent[];
  onDayClick: (date: Date) => void;
  onEventClick: (e: CalendarEvent) => void;
}

function MonthView({ year, month, events, onDayClick, onEventClick }: MonthViewProps) {
  const today = new Date();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];
  // pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null);

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function eventsForDay(d: Date): CalendarEvent[] {
    return events.filter(e => isSameDay(new Date(e.start), d));
  }

  return (
    <div>
      <div className="grid grid-cols-7 mb-1">
        {DAYS.map(d => (
          <div key={d} className="text-center text-xs font-semibold py-2" style={{ color: '#94A3B8' }}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px" style={{ background: '#E2E8F0' }}>
        {cells.map((date, i) => {
          if (!date) return <div key={i} className="bg-white min-h-[90px]" />;
          const isToday = isSameDay(date, today);
          const dayEvents = eventsForDay(date);
          return (
            <div
              key={i}
              className="bg-white min-h-[90px] p-1.5 cursor-pointer hover:bg-blue-50 transition-colors"
              onClick={() => onDayClick(date)}
            >
              <div className="flex justify-end mb-1">
                <span
                  className="text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full"
                  style={isToday
                    ? { background: '#3B82F6', color: '#fff' }
                    : { color: '#475569' }}
                >
                  {date.getDate()}
                </span>
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map(e => (
                  <button
                    key={e.id}
                    onClick={ev => { ev.stopPropagation(); onEventClick(e); }}
                    className="w-full text-left text-xs px-1.5 py-0.5 rounded truncate font-medium"
                    style={{ background: eventColor(e) + '22', color: eventColor(e) }}
                  >
                    {!e.isAllDay && <span className="mr-1 opacity-70">{formatTime(e.start)}</span>}
                    {e.title}
                  </button>
                ))}
                {dayEvents.length > 3 && (
                  <p className="text-xs pl-1" style={{ color: '#94A3B8' }}>+{dayEvents.length - 3} more</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── WeekView ──────────────────────────────────────────────────────────────────

interface WeekViewProps {
  anchor: Date;
  events: CalendarEvent[];
  onEventClick: (e: CalendarEvent) => void;
  onSlotClick: (date: Date) => void;
}

function WeekView({ anchor, events, onEventClick, onSlotClick }: WeekViewProps) {
  const today = new Date();
  const day = anchor.getDay();
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(addDays(anchor, -day), i));

  function eventsForDay(d: Date) {
    return events.filter(e => isSameDay(new Date(e.start), d));
  }

  return (
    <div className="overflow-x-auto">
      <div className="grid grid-cols-7 gap-px min-w-[600px]" style={{ background: '#E2E8F0' }}>
        {weekDays.map((d, i) => {
          const isToday = isSameDay(d, today);
          const dayEvents = eventsForDay(d);
          return (
            <div key={i} className="bg-white">
              <div
                className="text-center py-2 border-b cursor-pointer hover:bg-blue-50"
                style={{ borderColor: '#E2E8F0' }}
                onClick={() => onSlotClick(d)}
              >
                <p className="text-xs font-semibold" style={{ color: '#94A3B8' }}>
                  {d.toLocaleDateString('en-US', { weekday: 'short' })}
                </p>
                <span
                  className="text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full mx-auto"
                  style={isToday ? { background: '#3B82F6', color: '#fff' } : { color: '#172033' }}
                >
                  {d.getDate()}
                </span>
              </div>
              <div className="p-1 space-y-1 min-h-[200px]">
                {dayEvents.map(e => (
                  <button
                    key={e.id}
                    onClick={() => onEventClick(e)}
                    className="w-full text-left text-xs px-2 py-1.5 rounded-lg"
                    style={{ background: eventColor(e) + '22', color: eventColor(e), border: `1px solid ${eventColor(e)}44` }}
                  >
                    <p className="font-semibold truncate">{e.title}</p>
                    {!e.isAllDay && <p className="opacity-70">{formatTime(e.start)}</p>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── DayView ───────────────────────────────────────────────────────────────────

interface DayViewProps {
  date: Date;
  events: CalendarEvent[];
  onEventClick: (e: CalendarEvent) => void;
  onNewEvent: () => void;
}

function DayView({ date, events, onEventClick, onNewEvent }: DayViewProps) {
  const dayEvents = events
    .filter(e => isSameDay(new Date(e.start), date))
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold" style={{ color: '#172033' }}>{formatDateLabel(date)}</h3>
        <button
          onClick={onNewEvent}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white"
          style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
        >
          <Plus size={13} /> New Event
        </button>
      </div>
      {dayEvents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Calendar size={28} style={{ color: '#CBD5E1' }} className="mb-2" />
          <p className="text-sm font-medium" style={{ color: '#172033' }}>No events</p>
          <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>Click New Event to schedule something</p>
        </div>
      ) : (
        <div className="space-y-2">
          {dayEvents.map(e => (
            <button
              key={e.id}
              onClick={() => onEventClick(e)}
              className="w-full text-left p-3 rounded-xl transition-all hover:shadow-sm"
              style={{ background: eventColor(e) + '11', border: `1px solid ${eventColor(e)}33` }}
            >
              <div className="flex items-start gap-3">
                <div className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: eventColor(e) }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: '#172033' }}>{e.title}</p>
                  <p className="text-xs mt-0.5" style={{ color: '#64748B' }}>
                    {e.isAllDay ? 'All day' : `${formatTime(e.start)} – ${formatTime(e.end)}`}
                  </p>
                  {e.location && <p className="text-xs mt-0.5 truncate" style={{ color: '#94A3B8' }}>{e.location}</p>}
                  {e.meetingLink && (
                    <span className="inline-flex items-center gap-1 text-xs mt-1" style={{ color: '#7C3AED' }}>
                      <Video size={11} /> Google Meet
                    </span>
                  )}
                </div>
                {e.attendees.length > 0 && (
                  <span className="flex items-center gap-1 text-xs flex-shrink-0" style={{ color: '#94A3B8' }}>
                    <Users size={11} /> {e.attendees.length}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── AvailabilityPanel ─────────────────────────────────────────────────────────

interface AvailabilityPanelProps {
  onClose: () => void;
  onSlotSelect: (start: string, end: string) => void;
}

function AvailabilityPanel({ onClose, onSlotSelect }: AvailabilityPanelProps) {
  const now = new Date();
  const defaultMin = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 0, 0).toISOString();
  const defaultMax = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0).toISOString();

  const [timeMin, setTimeMin] = useState(toLocalDateTimeInput(defaultMin));
  const [timeMax, setTimeMax] = useState(toLocalDateTimeInput(defaultMax));
  const [duration, setDuration] = useState(30);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ available: { start: string; end: string }[]; conflicts: CalendarEvent[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        timeMin: localInputToISO(timeMin),
        timeMax: localInputToISO(timeMax),
        slotDuration: String(duration),
      });
      const res = await api.get<{ success: boolean; data: typeof result }>(`/oauth/google/calendar/availability?${params}`);
      setResult(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" style={{ border: '1px solid #E2E8F0' }}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: '#E2E8F0' }}>
          <h3 className="text-base font-bold" style={{ color: '#172033' }}>Find Available Slots</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100"><X size={18} style={{ color: '#64748B' }} /></button>
        </div>
        <div className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl text-sm" style={{ background: '#FEF2F2', color: '#EF4444' }}>
              <AlertCircle size={15} />{error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>From</label>
              <input type="datetime-local" value={timeMin} onChange={e => setTimeMin(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>To</label>
              <input type="datetime-local" value={timeMax} onChange={e => setTimeMax(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm outline-none"
                style={{ border: '1px solid #E2E8F0', color: '#172033' }} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#64748B' }}>Slot duration (minutes)</label>
            <select value={duration} onChange={e => setDuration(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }}>
              {[15, 30, 45, 60, 90, 120].map(m => <option key={m} value={m}>{m} min</option>)}
            </select>
          </div>
          <button onClick={check} disabled={loading}
            className="w-full py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)', opacity: loading ? 0.7 : 1 }}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            Check Availability
          </button>

          {result && (
            <div className="space-y-4">
              {result.conflicts.length > 0 && (
                <div>
                  <p className="text-xs font-semibold mb-2" style={{ color: '#EF4444' }}>
                    Conflicts ({result.conflicts.length})
                  </p>
                  <div className="space-y-1">
                    {result.conflicts.map(e => (
                      <div key={e.id} className="flex items-center gap-2 p-2 rounded-lg text-xs"
                        style={{ background: '#FEF2F2', color: '#EF4444' }}>
                        <AlertCircle size={12} />
                        <span className="font-medium">{e.title}</span>
                        <span className="opacity-70">{formatTime(e.start)} – {formatTime(e.end)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {result.available.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold mb-2" style={{ color: '#22C55E' }}>
                    Available slots ({result.available.length})
                  </p>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {result.available.map((slot, i) => (
                      <button key={i} onClick={() => { onSlotSelect(slot.start, slot.end); onClose(); }}
                        className="w-full flex items-center justify-between p-2 rounded-lg text-xs transition-colors hover:bg-green-50"
                        style={{ background: '#F0FDF4', color: '#16A34A', border: '1px solid #BBF7D0' }}>
                        <span>{new Date(slot.start).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                        <span className="font-semibold">{formatTime(slot.start)} – {formatTime(slot.end)}</span>
                        <span className="opacity-70">Book →</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-center py-4" style={{ color: '#94A3B8' }}>No available slots in this range</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── CalendarPage ──────────────────────────────────────────────────────────────

type ViewMode = 'month' | 'week' | 'day';

export default function CalendarPage() {
  const [searchParams] = useSearchParams();
  const { status, loading: statusLoading, refresh: refreshStatus } = useCalendarStatus();

  const today = new Date();
  const [view, setView] = useState<ViewMode>('month');
  const [anchor, setAnchor] = useState(today);

  // Compute fetch range based on view
  const range = view === 'month'
    ? monthRange(anchor.getFullYear(), anchor.getMonth())
    : view === 'week'
    ? weekRange(anchor)
    : { timeMin: startOfDay(anchor).toISOString(), timeMax: new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate(), 23, 59, 59).toISOString() };

  const { events, loading: eventsLoading, error: eventsError, refetch } = useCalendarEvents(
    range.timeMin, range.timeMax, status?.connected ?? false
  );

  // Modals
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createDefaultStart, setCreateDefaultStart] = useState<string | undefined>();
  const [showAvailability, setShowAvailability] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Handle OAuth callback
  useEffect(() => {
    const connected = searchParams.get('connected');
    const error = searchParams.get('error');
    if (connected === 'true') refreshStatus();
    if (error) alert(`Calendar connection failed: ${decodeURIComponent(error)}`);
  }, [searchParams, refreshStatus]);

  useEffect(() => {
    if (status?.connected) refetch();
  }, [status?.connected, range.timeMin, range.timeMax]);

  // Navigation
  function navigate(dir: 1 | -1) {
    if (view === 'month') {
      setAnchor(d => new Date(d.getFullYear(), d.getMonth() + dir, 1));
    } else if (view === 'week') {
      setAnchor(d => addDays(d, dir * 7));
    } else {
      setAnchor(d => addDays(d, dir));
    }
  }

  function navLabel(): string {
    if (view === 'month') return anchor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (view === 'week') {
      const { timeMin, timeMax } = weekRange(anchor);
      const s = new Date(timeMin);
      const e = new Date(timeMax);
      return `${s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return formatDateLabel(anchor);
  }

  async function handleConnect() {
    try {
      const res = await api.get<{ success: boolean; data: { authUrl: string } }>('/oauth/google/calendar/connect');
      window.location.href = res.data.authUrl;
    } catch (e: any) { alert(e.message); }
  }

  async function handleDisconnect() {
    if (!confirm('Disconnect Google Calendar? This will remove your stored credentials.')) return;
    await api.post('/oauth/google/calendar/disconnect');
    refreshStatus();
  }

  async function handleDelete(eventId: string) {
    if (!confirm('Delete this event? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await deleteEvent(eventId);
      setSelectedEvent(null);
      refetch();
    } catch (e: any) { alert(e.message); }
    finally { setDeleting(false); }
  }

  function handleDayClick(date: Date) {
    setAnchor(date);
    setView('day');
  }

  function handleSlotSelect(start: string, _end: string) {
    setCreateDefaultStart(start);
    setShowCreate(true);
  }

  if (statusLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={24} className="animate-spin" style={{ color: '#3B82F6' }} />
      </div>
    );
  }

  // Not connected
  if (!status?.connected) {
    return (
      <div className="max-w-6xl mx-auto space-y-5">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Calendar</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>Schedule and manage your events</p>
        </div>
        <Card>
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex items-center justify-center w-20 h-20 rounded-2xl mb-6" style={{ background: '#EFF6FF' }}>
              <Calendar size={32} style={{ color: '#3B82F6' }} />
            </div>
            <h3 className="text-xl font-bold mb-2" style={{ color: '#172033' }}>Connect Google Calendar</h3>
            <p className="text-sm mb-8 max-w-sm" style={{ color: '#64748B' }}>
              Connect your Google Calendar to view events, schedule meetings and get intelligent scheduling suggestions.
            </p>
            <button
              onClick={handleConnect}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 hover:scale-105"
              style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
            >
              <ExternalLink size={16} />
              Connect Google Calendar
            </button>
            <p className="text-xs mt-4" style={{ color: '#94A3B8' }}>
              You'll be redirected to Google to authorize access.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Calendar</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>
            Connected as <span className="font-medium" style={{ color: '#3B82F6' }}>{status.emailAddress}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowAvailability(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all hover:bg-[#F5F7FB]"
            style={{ border: '1px solid #E2E8F0', color: '#64748B' }}
          >
            <Clock size={14} /> Find Slots
          </button>
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all hover:bg-[#F5F7FB]"
            style={{ border: '1px solid #E2E8F0', color: '#64748B' }}
          >
            <RefreshCw size={14} className={eventsLoading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            onClick={handleDisconnect}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all hover:bg-red-50 hover:text-red-500"
            style={{ border: '1px solid #E2E8F0', color: '#64748B' }}
          >
            <LogOut size={14} /> Disconnect
          </button>
          <button
            onClick={() => { setCreateDefaultStart(undefined); setShowCreate(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
          >
            <Plus size={15} /> New Event
          </button>
        </div>
      </div>

      <Card padding="p-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate(-1)}
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <ChevronLeft size={18} style={{ color: '#64748B' }} />
            </button>
            <button
              onClick={() => setAnchor(today)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors hover:bg-gray-100"
              style={{ color: '#3B82F6' }}
            >
              Today
            </button>
            <button onClick={() => navigate(1)}
              className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <ChevronRight size={18} style={{ color: '#64748B' }} />
            </button>
            <h3 className="text-sm font-bold ml-1" style={{ color: '#172033' }}>{navLabel()}</h3>
          </div>
          <div className="flex items-center rounded-xl overflow-hidden" style={{ border: '1px solid #E2E8F0' }}>
            {(['month', 'week', 'day'] as ViewMode[]).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="px-3 py-1.5 text-xs font-semibold capitalize transition-colors"
                style={view === v
                  ? { background: '#3B82F6', color: '#fff' }
                  : { color: '#64748B', background: '#fff' }}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {eventsError && (
          <div className="flex items-center gap-2 p-3 mb-4 rounded-xl text-sm" style={{ background: '#FEF2F2', color: '#EF4444' }}>
            <AlertCircle size={15} />{eventsError}
          </div>
        )}

        {/* Loading overlay */}
        {eventsLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={22} className="animate-spin" style={{ color: '#3B82F6' }} />
          </div>
        )}

        {/* Views */}
        {!eventsLoading && view === 'month' && (
          <MonthView
            year={anchor.getFullYear()}
            month={anchor.getMonth()}
            events={events}
            onDayClick={handleDayClick}
            onEventClick={setSelectedEvent}
          />
        )}
        {!eventsLoading && view === 'week' && (
          <WeekView
            anchor={anchor}
            events={events}
            onEventClick={setSelectedEvent}
            onSlotClick={d => { setAnchor(d); setView('day'); }}
          />
        )}
        {!eventsLoading && view === 'day' && (
          <DayView
            date={anchor}
            events={events}
            onEventClick={setSelectedEvent}
            onNewEvent={() => { setCreateDefaultStart(anchor.toISOString()); setShowCreate(true); }}
          />
        )}
      </Card>

      {/* Modals */}
      {selectedEvent && !editingEvent && (
        <EventDetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onEdit={() => { setEditingEvent(selectedEvent); setSelectedEvent(null); }}
          onDelete={() => handleDelete(selectedEvent.id)}
          deleting={deleting}
        />
      )}
      {(showCreate || editingEvent) && (
        <EventModal
          event={editingEvent}
          defaultStart={createDefaultStart}
          onClose={() => { setShowCreate(false); setEditingEvent(null); setCreateDefaultStart(undefined); }}
          onSaved={() => refetch()}
        />
      )}
      {showAvailability && (
        <AvailabilityPanel
          onClose={() => setShowAvailability(false)}
          onSlotSelect={handleSlotSelect}
        />
      )}
    </div>
  );
}
