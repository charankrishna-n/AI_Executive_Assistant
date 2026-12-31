export interface CalendarIntegration {
  id: string;
  user_id: string;
  email_address: string;
  token_expiry: Date | null;
  granted_scopes: string;
  connection_status: 'connected' | 'disconnected' | 'error';
  created_at: Date;
  updated_at: Date;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description: string | null;
  location: string | null;
  start: string;        // ISO 8601
  end: string;          // ISO 8601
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

export interface CreateEventPayload {
  title: string;
  description?: string;
  location?: string;
  start: string;        // ISO 8601
  end: string;          // ISO 8601
  timeZone?: string;
  attendees?: string[]; // email addresses
  addMeetLink?: boolean;
}

export interface UpdateEventPayload {
  title?: string;
  description?: string;
  location?: string;
  start?: string;
  end?: string;
  timeZone?: string;
  attendees?: string[];
}

export interface EventListResponse {
  events: CalendarEvent[];
  nextPageToken?: string;
  timeZone: string;
}

export interface TimeSlot {
  start: string;
  end: string;
}

export interface AvailabilityResponse {
  available: TimeSlot[];
  conflicts: CalendarEvent[];
}
