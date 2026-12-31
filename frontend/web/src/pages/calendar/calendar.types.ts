export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description: string | null;
  location: string | null;
  start: string;
  end: string;
  startTimeZone: string;
  endTimeZone: string;
  isAllDay: boolean;
  attendees: EventAttendee[];
  meetingLink: string | null;
  status: string;
  htmlLink: string;
  recurringEventId: string | null;
}

export interface EventAttendee {
  email: string;
  displayName: string | null;
  responseStatus: 'accepted' | 'declined' | 'tentative' | 'needsAction';
  self: boolean;
}

export interface EventListResponse {
  events: CalendarEvent[];
  nextPageToken?: string;
  timeZone: string;
}

export interface AvailabilityResponse {
  available: { start: string; end: string }[];
  conflicts: CalendarEvent[];
}

export interface CreateEventPayload {
  title: string;
  description?: string;
  location?: string;
  start: string;
  end: string;
  timeZone?: string;
  attendees?: string[];
  addMeetLink?: boolean;
}
