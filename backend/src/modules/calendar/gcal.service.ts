import { calendar } from '@googleapis/calendar';
import type { OAuth2Client } from 'googleapis-common';
import { createCalendarOAuthClient, refreshCalendarToken } from './gcal.oauth';
import { getDecryptedCalendarTokens, updateCalendarAccessToken, setCalendarConnectionStatus } from './calendar.repository';
import type {
  CalendarEvent, EventListResponse, CreateEventPayload,
  UpdateEventPayload, AvailabilityResponse, TimeSlot,
} from './calendar.types';

async function getAuthenticatedClient(userId: string): Promise<OAuth2Client> {
  const tokens = await getDecryptedCalendarTokens(userId);
  if (!tokens) throw Object.assign(new Error('Google Calendar not connected'), { statusCode: 403 });

  const client = createCalendarOAuthClient();
  const expiryBuffer = new Date(Date.now() + 5 * 60 * 1000);

  if (tokens.tokenExpiry <= expiryBuffer) {
    try {
      const refreshed = await refreshCalendarToken(tokens.refreshToken);
      await updateCalendarAccessToken(userId, refreshed.accessToken, refreshed.expiry);
      client.setCredentials({ access_token: refreshed.accessToken, refresh_token: tokens.refreshToken });
    } catch {
      await setCalendarConnectionStatus(userId, 'error');
      throw Object.assign(new Error('Calendar authorization expired — please reconnect'), { statusCode: 401 });
    }
  } else {
    client.setCredentials({ access_token: tokens.accessToken, refresh_token: tokens.refreshToken });
  }

  return client;
}

function mapEvent(e: any, calendarId = 'primary'): CalendarEvent {
  const start = e.start?.dateTime ?? e.start?.date ?? '';
  const end = e.end?.dateTime ?? e.end?.date ?? start; // fallback to start if end missing
  const isAllDay = !e.start?.dateTime;

  const attendees = (e.attendees ?? []).map((a: any) => ({
    email: a.email ?? '',
    displayName: a.displayName ?? null,
    responseStatus: a.responseStatus ?? 'needsAction',
    self: a.self ?? false,
  }));

  const meetingLink =
    e.hangoutLink ??
    e.conferenceData?.entryPoints?.find((ep: any) => ep.entryPointType === 'video')?.uri ??
    null;

  // Ensure meetingLink is a valid https URL
  const safeMeetingLink = meetingLink && meetingLink.startsWith('http') ? meetingLink : meetingLink ? `https://${meetingLink}` : null;

  return {
    id: e.id,
    calendarId,
    title: e.summary ?? '(no title)',
    description: e.description ?? null,
    location: e.location ?? null,
    start,
    end,
    startTimeZone: e.start?.timeZone ?? 'UTC',
    endTimeZone: e.end?.timeZone ?? 'UTC',
    isAllDay,
    attendees,
    meetingLink: safeMeetingLink,
    status: e.status ?? 'confirmed',
    htmlLink: e.htmlLink ?? '',
    recurringEventId: e.recurringEventId ?? null,
  };
}

export async function listEvents(
  userId: string,
  timeMin: string,
  timeMax: string,
  maxResults = 50,
  pageToken?: string
): Promise<EventListResponse> {
  const auth = await getAuthenticatedClient(userId);
  const client = calendar({ version: 'v3', auth });

  const res = await client.events.list({
    calendarId: 'primary',
    timeMin,
    timeMax,
    maxResults,
    singleEvents: true,
    orderBy: 'startTime',
    pageToken,
  });

  const events = (res.data.items ?? []).map((e) => mapEvent(e));
  return {
    events,
    nextPageToken: res.data.nextPageToken ?? undefined,
    timeZone: res.data.timeZone ?? 'UTC',
  };
}

export async function getEvent(userId: string, eventId: string): Promise<CalendarEvent> {
  const auth = await getAuthenticatedClient(userId);
  const res = await calendar({ version: 'v3', auth }).events.get({
    calendarId: 'primary',
    eventId,
  });
  return mapEvent(res.data);
}

export async function createEvent(userId: string, payload: CreateEventPayload): Promise<CalendarEvent> {
  const auth = await getAuthenticatedClient(userId);
  const client = calendar({ version: 'v3', auth });

  const requestBody: any = {
    summary: payload.title,
    description: payload.description,
    location: payload.location,
    start: { dateTime: payload.start, timeZone: payload.timeZone ?? 'UTC' },
    end: { dateTime: payload.end, timeZone: payload.timeZone ?? 'UTC' },
    attendees: payload.attendees?.map((email) => ({ email })),
  };

  if (payload.addMeetLink) {
    requestBody.conferenceData = { createRequest: { requestId: `meet-${Date.now()}` } };
  }

  const res = await client.events.insert({
    calendarId: 'primary',
    requestBody,
    conferenceDataVersion: payload.addMeetLink ? 1 : 0,
    sendUpdates: payload.attendees?.length ? 'all' : 'none',
  });

  return mapEvent(res.data);
}

export async function updateEvent(userId: string, eventId: string, payload: UpdateEventPayload): Promise<CalendarEvent> {
  const auth = await getAuthenticatedClient(userId);
  const client = calendar({ version: 'v3', auth });

  const patch: any = {};
  if (payload.title !== undefined) patch.summary = payload.title;
  if (payload.description !== undefined) patch.description = payload.description;
  if (payload.location !== undefined) patch.location = payload.location;
  if (payload.start !== undefined) patch.start = { dateTime: payload.start, timeZone: payload.timeZone ?? 'UTC' };
  if (payload.end !== undefined) patch.end = { dateTime: payload.end, timeZone: payload.timeZone ?? 'UTC' };
  if (payload.attendees !== undefined) patch.attendees = payload.attendees.map((email) => ({ email }));

  const res = await client.events.patch({
    calendarId: 'primary',
    eventId,
    requestBody: patch,
    sendUpdates: payload.attendees?.length ? 'all' : 'none',
  });

  return mapEvent(res.data);
}

export async function deleteEvent(userId: string, eventId: string): Promise<void> {
  const auth = await getAuthenticatedClient(userId);
  await calendar({ version: 'v3', auth }).events.delete({
    calendarId: 'primary',
    eventId,
    sendUpdates: 'all',
  });
}

export async function getAvailability(
  userId: string,
  timeMin: string,
  timeMax: string,
  slotDurationMinutes = 30
): Promise<AvailabilityResponse> {
  const auth = await getAuthenticatedClient(userId);
  const client = calendar({ version: 'v3', auth });

  const res = await client.freebusy.query({
    requestBody: {
      timeMin,
      timeMax,
      items: [{ id: 'primary' }],
    },
  });

  const busySlots = res.data.calendars?.['primary']?.busy ?? [];
  const conflicts: CalendarEvent[] = [];

  // Fetch full event details for conflicts
  const eventsRes = await client.events.list({
    calendarId: 'primary',
    timeMin,
    timeMax,
    singleEvents: true,
    orderBy: 'startTime',
  });
  const allEvents = (eventsRes.data.items ?? []).map((e) => mapEvent(e));

  // Find available slots
  const available: TimeSlot[] = [];
  let cursor = new Date(timeMin).getTime();
  const end = new Date(timeMax).getTime();
  const slotMs = slotDurationMinutes * 60 * 1000;

  for (const busy of busySlots) {
    const busyStart = new Date(busy.start!).getTime();
    const busyEnd = new Date(busy.end!).getTime();

    while (cursor + slotMs <= busyStart) {
      available.push({
        start: new Date(cursor).toISOString(),
        end: new Date(cursor + slotMs).toISOString(),
      });
      cursor += slotMs;
    }
    cursor = Math.max(cursor, busyEnd);

    // Find matching events for conflict details
    const conflict = allEvents.find(
      (e) => new Date(e.start).getTime() < busyEnd && new Date(e.end).getTime() > busyStart
    );
    if (conflict) conflicts.push(conflict);
  }

  while (cursor + slotMs <= end) {
    available.push({
      start: new Date(cursor).toISOString(),
      end: new Date(cursor + slotMs).toISOString(),
    });
    cursor += slotMs;
  }

  return { available, conflicts };
}
