import { randomBytes } from 'crypto';
import { generateAuthUrl, exchangeCodeForTokens } from './gmail.oauth';
import {
  upsertEmailIntegration,
  getEmailIntegration,
  deleteEmailIntegration,
} from './email.repository';
import * as gmailService from './gmail.service';
import type { SendEmailPayload, DraftPayload } from './email.types';

// In-memory state store (replace with Redis/DB in production)
const oauthStateStore = new Map<string, { userId: string; expiresAt: number }>();

export function initiateOAuth(userId: string): string {
  const state = randomBytes(32).toString('hex');
  oauthStateStore.set(state, { userId, expiresAt: Date.now() + 10 * 60 * 1000 });
  return generateAuthUrl(state);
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

export async function handleOAuthCallback(state: string, code: string): Promise<string> {
  const userId = validateAndConsumeState(state);
  if (!userId) throw Object.assign(new Error('Invalid or expired OAuth state'), { statusCode: 400 });

  const tokens = await exchangeCodeForTokens(code);

  await upsertEmailIntegration({
    userId,
    emailAddress: tokens.email,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    tokenExpiry: tokens.expiry,
    grantedScopes: 'gmail.readonly gmail.modify gmail.send',
  });

  return userId;
}

export async function getConnectionStatus(userId: string) {
  const integration = await getEmailIntegration(userId);
  if (!integration) return { connected: false };
  return {
    connected: integration.connection_status === 'connected',
    emailAddress: integration.email_address,
    status: integration.connection_status,
    connectedAt: integration.created_at,
  };
}

export async function disconnect(userId: string): Promise<void> {
  await deleteEmailIntegration(userId);
}

export const listMessages = gmailService.listMessages;
export const getMessage = gmailService.getMessage;
export const markAsRead = gmailService.markAsRead;
export const markAsUnread = gmailService.markAsUnread;
export const archiveMessage = gmailService.archiveMessage;
export const sendEmail = gmailService.sendEmail;
export const createDraft = gmailService.createDraft;
