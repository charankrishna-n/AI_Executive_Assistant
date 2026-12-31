import { listMessages, getMessage } from '../email/gmail.service';
import { getEmailIntegration } from '../email/email.repository';
import { listEvents, getAvailability } from '../calendar/gcal.service';
import { getCalendarIntegration } from '../calendar/calendar.repository';
import { retrieveContext } from './chatbot.rag';
import type { MessageSource } from './chatbot.types';

// ── Intent detection ──────────────────────────────────────────────────────────

const EMAIL_KEYWORDS = [
  'email', 'mail', 'inbox', 'message', 'sender', 'subject', 'sent', 'received',
  'newsletter', 'reply', 'forward', 'attachment', 'unread', 'wrote',
];

const CALENDAR_KEYWORDS = [
  'meeting', 'calendar', 'event', 'schedule', 'appointment', 'available', 'availability',
  'busy', 'free', 'today', 'tomorrow', 'this week', 'next week', 'monday', 'tuesday',
  'wednesday', 'thursday', 'friday', 'weekend', 'when is', 'do i have', 'attendee',
  'attending', 'overlapping',
];

const DOCUMENT_KEYWORDS = [
  'document', 'file', 'pdf', 'report', 'summary', 'uploaded', 'attachment',
  'contract', 'invoice', 'notes', 'according to', 'in the document', 'the file',
];

const AVAILABILITY_KEYWORDS = ['free', 'busy', 'available', 'availability', 'overlapping', 'overlap'];

function detectIntent(query: string): { useDocuments: boolean; useEmail: boolean; useCalendar: boolean; useAvailability: boolean } {
  const q = query.toLowerCase();
  const hasEmail = EMAIL_KEYWORDS.some(k => q.includes(k));
  const hasCalendar = CALENDAR_KEYWORDS.some(k => q.includes(k));
  const hasDocument = DOCUMENT_KEYWORDS.some(k => q.includes(k));
  const hasAvailability = AVAILABILITY_KEYWORDS.some(k => q.includes(k));

  // Only fan out to all sources for substantive queries (not greetings/meta questions)
  const isSubstantive = q.split(/\s+/).length >= 3;
  const tryAll = isSubstantive && !hasEmail && !hasCalendar && !hasDocument;

  return {
    useDocuments: hasDocument || tryAll,
    useEmail: hasEmail || tryAll,
    useCalendar: hasCalendar || tryAll,
    useAvailability: hasAvailability && hasCalendar,
  };
}

// ── Date range helpers ────────────────────────────────────────────────────────

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function getDateRange(query: string): { timeMin: string; timeMax: string } {
  const q = query.toLowerCase();
  const now = new Date();

  if (q.includes('today')) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setHours(23, 59, 59, 999);
    return { timeMin: start.toISOString(), timeMax: end.toISOString() };
  }

  if (q.includes('tomorrow')) {
    const start = new Date(now);
    start.setDate(now.getDate() + 1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setHours(23, 59, 59, 999);
    return { timeMin: start.toISOString(), timeMax: end.toISOString() };
  }

  if (q.includes('next week')) {
    const start = new Date(now);
    // Next Monday
    start.setDate(now.getDate() + ((8 - now.getDay()) % 7 || 7));
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { timeMin: start.toISOString(), timeMax: end.toISOString() };
  }

  if (q.includes('this week')) {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay() + 1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { timeMin: start.toISOString(), timeMax: end.toISOString() };
  }

  // "next monday", "next friday", etc.
  for (const [i, day] of WEEKDAYS.entries()) {
    if (q.includes(`next ${day}`)) {
      const start = new Date(now);
      const daysUntil = ((i - now.getDay() + 7) % 7) || 7;
      start.setDate(now.getDate() + daysUntil);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setHours(23, 59, 59, 999);
      return { timeMin: start.toISOString(), timeMax: end.toISOString() };
    }
  }

  // Default: today + next 7 days
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  end.setHours(23, 59, 59, 999);
  return { timeMin: start.toISOString(), timeMax: end.toISOString() };
}

// ── Gmail query builder ──────────────────────────────────────────────────────

// Words that carry no search value when passed to Gmail
const GMAIL_FILLER = new Set([
  'find', 'show', 'get', 'give', 'tell', 'me', 'my', 'the', 'a', 'an',
  'latest', 'recent', 'last', 'new', 'any', 'all', 'some', 'what', 'which',
  'did', 'do', 'does', 'have', 'has', 'is', 'are', 'was', 'were',
  'email', 'emails', 'mail', 'mails', 'inbox', 'message', 'messages',
  'i', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'with', 'about',
  'regarding', 'related', 'concerning', 'sent', 'received', 'got',
]);

function buildGmailQuery(query: string): string {
  const q = query.toLowerCase();
  const parts: string[] = [];

  // Detect "from <name/team>" pattern and convert to Gmail from: operator
  const fromMatch = query.match(/\bfrom\s+(?:the\s+)?([\w\s]+?)(?:\s+(?:team|group|department|company))?(?:\s*$|\s+(?:about|regarding|email|mail|message|that|which|who|in|on|at))/i);
  if (fromMatch) {
    const sender = fromMatch[1].trim();
    parts.push(`from:${sender}`);
  }

  // Detect "about <topic>" or "regarding <topic>" patterns
  const aboutMatch = query.match(/\b(?:about|regarding|concerning|related to|re:)\s+([\w\s]+?)(?:\s*$|\s+(?:from|in|on|at|email|mail))/i);
  if (aboutMatch) {
    const topic = aboutMatch[1].trim();
    // Add topic words as plain search terms
    topic.split(/\s+/).filter(w => !GMAIL_FILLER.has(w.toLowerCase()) && w.length > 2).forEach(w => parts.push(w));
  }

  // Detect date hints
  if (q.includes('today')) parts.push('newer_than:1d');
  else if (q.includes('this week') || q.includes('recent') || q.includes('latest')) parts.push('newer_than:7d');
  else if (q.includes('this month')) parts.push('newer_than:30d');

  // If we built a structured query, use it
  if (parts.length > 0) return parts.join(' ');

  // Fallback: strip filler words and use remaining meaningful terms
  const meaningful = query
    .split(/\s+/)
    .filter(w => !GMAIL_FILLER.has(w.toLowerCase()) && w.length > 2)
    .join(' ');

  return meaningful || query;
}

// ── Gmail context ─────────────────────────────────────────────────────────────

async function getEmailContext(userId: string, query: string): Promise<MessageSource[]> {
  const integration = await getEmailIntegration(userId);
  if (!integration || integration.connection_status !== 'connected') return [];

  try {
    const gmailQuery = buildGmailQuery(query);
    const result = await listMessages(userId, gmailQuery, 5);

    if (result.messages.length === 0) return [];

    // Fetch full body for top 3 results
    const sources: MessageSource[] = [];
    for (const item of result.messages.slice(0, 3)) {
      try {
        const full = await getMessage(userId, item.id);
        sources.push({
          type: 'email',
          email_id: full.id,
          email_subject: full.subject,
          email_from: full.from,
          email_date: full.date,
          email_snippet: full.body?.slice(0, 500) || full.snippet,
        });
      } catch {
        // If full fetch fails, use snippet
        sources.push({
          type: 'email',
          email_id: item.id,
          email_subject: item.subject,
          email_from: item.from,
          email_date: item.date,
          email_snippet: item.snippet,
        });
      }
    }
    return sources;
  } catch {
    return [];
  }
}

// ── Calendar context ──────────────────────────────────────────────────────────

async function getCalendarContext(userId: string, query: string, useAvailability: boolean): Promise<MessageSource[]> {
  const integration = await getCalendarIntegration(userId);
  if (!integration || integration.connection_status !== 'connected') return [];

  try {
    const { timeMin, timeMax } = getDateRange(query);

    if (useAvailability) {
      const avail = await getAvailability(userId, timeMin, timeMax);
      // Return conflict events as sources; the AI will reason about free/busy from them
      return avail.conflicts.map(event => ({
        type: 'calendar' as const,
        event_id: event.id,
        event_title: event.title,
        event_start: event.start,
        event_end: event.end,
        event_location: event.location,
        event_description: event.description,
        event_attendees: event.attendees.map(a => a.displayName ?? a.email),
      }));
    }

    const result = await listEvents(userId, timeMin, timeMax, 10);
    return result.events.map(event => ({
      type: 'calendar' as const,
      event_id: event.id,
      event_title: event.title,
      event_start: event.start,
      event_end: event.end,
      event_location: event.location,
      event_description: event.description,
      event_attendees: event.attendees.map(a => a.displayName ?? a.email),
    }));
  } catch {
    return [];
  }
}

// ── Document context ──────────────────────────────────────────────────────────

async function getDocumentContext(userId: string, query: string): Promise<MessageSource[]> {
  try {
    const results = await retrieveContext(userId, query);
    return results.map(r => ({ ...r, type: 'document' as const }));
  } catch {
    return [];
  }
}

// ── Main orchestrator ─────────────────────────────────────────────────────────

export async function gatherContext(userId: string, query: string): Promise<MessageSource[]> {
  const { useDocuments, useEmail, useCalendar, useAvailability } = detectIntent(query);

  const fetchers: Promise<MessageSource[]>[] = [];
  if (useDocuments) fetchers.push(getDocumentContext(userId, query));
  if (useEmail) fetchers.push(getEmailContext(userId, query));
  if (useCalendar) fetchers.push(getCalendarContext(userId, query, useAvailability));

  const results = await Promise.allSettled(fetchers);
  return results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
}

export { detectIntent };
