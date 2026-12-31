import { OAuth2Client } from 'googleapis-common';
import { randomBytes } from 'crypto';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/userinfo.email',
];

export function createCalendarOAuthClient(): OAuth2Client {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_CALENDAR_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error('Google Calendar OAuth environment variables are not configured');
  }

  return new OAuth2Client({ clientId, clientSecret, redirectUri });
}

export function generateCalendarAuthUrl(state: string): string {
  const client = createCalendarOAuthClient();
  return client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    state,
    prompt: 'consent',
  });
}

export function generateOAuthState(): string {
  return randomBytes(32).toString('hex');
}

export async function exchangeCalendarCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiry: Date;
  email: string;
}> {
  const client = createCalendarOAuthClient();
  const { tokens } = await client.getToken(code);

  if (!tokens.access_token || !tokens.refresh_token) {
    throw new Error('Incomplete tokens received from Google');
  }

  client.setCredentials(tokens);

  // Use oauth2 userinfo endpoint directly — covered by userinfo.email scope
  const accessToken = tokens.access_token;
  const resp = await fetch(`https://www.googleapis.com/oauth2/v2/userinfo?access_token=${accessToken}`);
  const userinfo = await resp.json() as { email?: string };
  const email = userinfo.email ?? '';

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiry: new Date(tokens.expiry_date ?? Date.now() + 3600 * 1000),
    email,
  };
}

export async function refreshCalendarToken(refreshToken: string): Promise<{
  accessToken: string;
  expiry: Date;
}> {
  const client = createCalendarOAuthClient();
  client.setCredentials({ refresh_token: refreshToken });
  const { credentials } = await client.refreshAccessToken();

  if (!credentials.access_token) {
    throw new Error('Failed to refresh Calendar access token');
  }

  return {
    accessToken: credentials.access_token,
    expiry: new Date(credentials.expiry_date ?? Date.now() + 3600 * 1000),
  };
}
