import { gmail } from '@googleapis/gmail';
import { OAuth2Client } from 'googleapis-common';
import { createOAuthClient, refreshAccessToken } from './gmail.oauth';
import { getDecryptedTokens, updateAccessToken, setConnectionStatus } from './email.repository';
import type { EmailMessage, EmailListItem, EmailListResponse, SendEmailPayload, DraftPayload } from './email.types';

async function getAuthenticatedClient(userId: string): Promise<OAuth2Client> {
  const tokens = await getDecryptedTokens(userId);
  if (!tokens) throw Object.assign(new Error('Gmail not connected'), { statusCode: 403 });

  const client = createOAuthClient();
  // Refresh if token expires within 5 minutes
  const expiryBuffer = new Date(Date.now() + 5 * 60 * 1000);

  if (tokens.tokenExpiry <= expiryBuffer) {
    try {
      const refreshed = await refreshAccessToken(tokens.refreshToken);
      await updateAccessToken(userId, refreshed.accessToken, refreshed.expiry);
      client.setCredentials({ access_token: refreshed.accessToken, refresh_token: tokens.refreshToken });
    } catch (err) {
      await setConnectionStatus(userId, 'error');
      throw Object.assign(new Error('Gmail authorization expired — please reconnect'), { statusCode: 401 });
    }
  } else {
    client.setCredentials({ access_token: tokens.accessToken, refresh_token: tokens.refreshToken });
  }

  return client;
}

function decodeBase64(data: string): string {
  return Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8');
}

function extractBody(payload: any): { text: string; html: string | null } {
  if (!payload) return { text: '', html: null };
  if (payload.mimeType === 'text/plain' && payload.body?.data) return { text: decodeBase64(payload.body.data), html: null };
  if (payload.mimeType === 'text/html' && payload.body?.data) return { text: '', html: decodeBase64(payload.body.data) };
  if (payload.parts) {
    let text = '', html: string | null = null;
    for (const part of payload.parts) {
      const r = extractBody(part);
      if (r.text) text = r.text;
      if (r.html) html = r.html;
    }
    return { text, html };
  }
  return { text: '', html: null };
}

function getHeader(headers: any[], name: string): string {
  return headers?.find((h: any) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? '';
}

export async function listMessages(userId: string, query = '', maxResults = 20, pageToken?: string): Promise<EmailListResponse> {
  const auth = await getAuthenticatedClient(userId);
  const client = gmail({ version: 'v1', auth });

  const res = await client.users.messages.list({ userId: 'me', q: query || 'in:inbox', maxResults, pageToken });
  const messageIds = res.data.messages ?? [];

  // Fetch in chunks of 5 to avoid Gmail API rate limits
  const chunks: typeof messageIds[] = [];
  for (let i = 0; i < messageIds.length; i += 5) chunks.push(messageIds.slice(i, i + 5));

  const messages: EmailListItem[] = [];
  for (const chunk of chunks) {
    const results = await Promise.all(
      chunk.map(async (m: { id?: string | null }) => {
        const msg = await client.users.messages.get({
          userId: 'me', id: m.id!, format: 'metadata',
          metadataHeaders: ['Subject', 'From', 'Date'],
        });
        const headers = msg.data.payload?.headers ?? [];
        return {
          id: msg.data.id!,
          threadId: msg.data.threadId!,
          subject: getHeader(headers, 'Subject') || '(no subject)',
          from: getHeader(headers, 'From'),
          date: getHeader(headers, 'Date'),
          snippet: msg.data.snippet ?? '',
          isUnread: (msg.data.labelIds ?? []).includes('UNREAD'),
        };
      })
    );
    messages.push(...results);
  }

  return { messages, nextPageToken: res.data.nextPageToken ?? undefined, resultSizeEstimate: res.data.resultSizeEstimate ?? 0 };
}

export async function getMessage(userId: string, messageId: string): Promise<EmailMessage> {
  const auth = await getAuthenticatedClient(userId);
  const client = gmail({ version: 'v1', auth });
  const msg = await client.users.messages.get({ userId: 'me', id: messageId, format: 'full' });
  const headers = msg.data.payload?.headers ?? [];
  const { text, html } = extractBody(msg.data.payload);
  const toHeader = getHeader(headers, 'To');
  return {
    id: msg.data.id!,
    threadId: msg.data.threadId!,
    subject: getHeader(headers, 'Subject') || '(no subject)',
    from: getHeader(headers, 'From'),
    to: toHeader ? toHeader.split(',').map((s) => s.trim()) : [],
    date: getHeader(headers, 'Date'),
    snippet: msg.data.snippet ?? '',
    body: text,
    bodyHtml: html,
    isUnread: (msg.data.labelIds ?? []).includes('UNREAD'),
    labels: msg.data.labelIds ?? [],
  };
}

export async function markAsRead(userId: string, messageId: string): Promise<void> {
  const auth = await getAuthenticatedClient(userId);
  await gmail({ version: 'v1', auth }).users.messages.modify({ userId: 'me', id: messageId, requestBody: { removeLabelIds: ['UNREAD'] } });
}

export async function markAsUnread(userId: string, messageId: string): Promise<void> {
  const auth = await getAuthenticatedClient(userId);
  await gmail({ version: 'v1', auth }).users.messages.modify({ userId: 'me', id: messageId, requestBody: { addLabelIds: ['UNREAD'] } });
}

export async function archiveMessage(userId: string, messageId: string): Promise<void> {
  const auth = await getAuthenticatedClient(userId);
  await gmail({ version: 'v1', auth }).users.messages.modify({ userId: 'me', id: messageId, requestBody: { removeLabelIds: ['INBOX'] } });
}

function buildRawEmail(payload: SendEmailPayload | DraftPayload): string {
  const lines = [`To: ${payload.to}`, `Subject: ${payload.subject}`, 'Content-Type: text/plain; charset=utf-8', 'MIME-Version: 1.0'];
  if ('cc' in payload && payload.cc) lines.push(`Cc: ${payload.cc}`);
  if ('bcc' in payload && (payload as SendEmailPayload).bcc) lines.push(`Bcc: ${(payload as SendEmailPayload).bcc}`);
  lines.push('', payload.body);
  return Buffer.from(lines.join('\r\n')).toString('base64url');
}

export async function sendEmail(userId: string, payload: SendEmailPayload): Promise<string> {
  const auth = await getAuthenticatedClient(userId);
  const res = await gmail({ version: 'v1', auth }).users.messages.send({ userId: 'me', requestBody: { raw: buildRawEmail(payload) } });
  return res.data.id!;
}

export async function createDraft(userId: string, payload: DraftPayload): Promise<string> {
  const auth = await getAuthenticatedClient(userId);
  const res = await gmail({ version: 'v1', auth }).users.drafts.create({ userId: 'me', requestBody: { message: { raw: buildRawEmail(payload) } } });
  return res.data.id!;
}
