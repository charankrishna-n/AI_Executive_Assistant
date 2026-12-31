import { randomBytes } from 'crypto';
import { generateCalendarAuthUrl, exchangeCalendarCode } from './gcal.oauth';
import { upsertCalendarIntegration, getCalendarIntegration, deleteCalendarIntegration } from './calendar.repository';
import * as gcalService from './gcal.service';
import type { CreateEventPayload, UpdateEventPayload } from './calendar.types';

const oauthStateStore = new Map<string, { userId: string; expiresAt: number }>();

export function initiateOAuth(userId: string): string {
  const state = randomBytes(32).toString('hex');
  oauthStateStore.set(state, { userId, expiresAt: Date.now() + 10 * 60 * 1000 });
  return generateCalendarAuthUrl(state);
}

export function validateAndConsumeState(state: string): string | null {
  const entry = oauthStateStore.get(state);
  if (!entry || entry.expiresAt < Date.now()) {
    oauthStateStore.delete(state);
    return null;
  }
  oauthStateStore.delete(state);
  return entry.userId;
}

export async function handleOAuthCallback(state: string, code: string): Promise<void> {
  const userId = validateAndConsumeState(state);
  if (!userId) throw Object.assign(new Error('Invalid or expired OAuth state'), { statusCode: 400 });

  const tokens = await exchangeCalendarCode(code);
  await upsertCalendarIntegration({
    userId,
    emailAddress: tokens.email,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    tokenExpiry: tokens.expiry,
    grantedScopes: 'calendar calendar.events',
  });
}

export async function getConnectionStatus(userId: string) {
  const integration = await getCalendarIntegration(userId);
  if (!integration) return { connected: false };
  return {
    connected: integration.connection_status === 'connected',
    emailAddress: integration.email_address,
    status: integration.connection_status,
    connectedAt: integration.created_at,
  };
}

export async function disconnect(userId: string): Promise<void> {
  await deleteCalendarIntegration(userId);
}

export const listEvents = gcalService.listEvents;
export const getEvent = gcalService.getEvent;
export const createEvent = gcalService.createEvent;
export const updateEvent = gcalService.updateEvent;
export const deleteEvent = gcalService.deleteEvent;
export const getAvailability = gcalService.getAvailability;
