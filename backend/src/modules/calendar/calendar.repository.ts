import pool from '../../config/database';
import { encrypt, decrypt } from '../../utils/encryption';
import type { CalendarIntegration } from './calendar.types';

export async function upsertCalendarIntegration(params: {
  userId: string;
  emailAddress: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: Date;
  grantedScopes: string;
}): Promise<void> {
  await pool.query(
    `INSERT INTO calendar_integrations
       (user_id, email_address, encrypted_access_token, encrypted_refresh_token,
        token_expiry, granted_scopes, connection_status)
     VALUES ($1, $2, $3, $4, $5, $6, 'connected')
     ON CONFLICT (user_id)
     DO UPDATE SET
       email_address = EXCLUDED.email_address,
       encrypted_access_token = EXCLUDED.encrypted_access_token,
       encrypted_refresh_token = EXCLUDED.encrypted_refresh_token,
       token_expiry = EXCLUDED.token_expiry,
       granted_scopes = EXCLUDED.granted_scopes,
       connection_status = 'connected',
       updated_at = NOW()`,
    [
      params.userId,
      params.emailAddress,
      encrypt(params.accessToken),
      encrypt(params.refreshToken),
      params.tokenExpiry,
      params.grantedScopes,
    ]
  );
}

export async function getCalendarIntegration(userId: string): Promise<CalendarIntegration | null> {
  const result = await pool.query(
    `SELECT id, user_id, email_address, token_expiry, granted_scopes,
            connection_status, created_at, updated_at
     FROM calendar_integrations WHERE user_id = $1`,
    [userId]
  );
  return result.rows[0] ?? null;
}

export async function getDecryptedCalendarTokens(userId: string): Promise<{
  accessToken: string;
  refreshToken: string;
  tokenExpiry: Date;
} | null> {
  const result = await pool.query(
    `SELECT encrypted_access_token, encrypted_refresh_token, token_expiry
     FROM calendar_integrations
     WHERE user_id = $1 AND connection_status = 'connected'`,
    [userId]
  );
  if (!result.rows[0]) return null;
  const row = result.rows[0];
  return {
    accessToken: decrypt(row.encrypted_access_token),
    refreshToken: decrypt(row.encrypted_refresh_token),
    tokenExpiry: new Date(row.token_expiry),
  };
}

export async function updateCalendarAccessToken(userId: string, accessToken: string, expiry: Date): Promise<void> {
  await pool.query(
    `UPDATE calendar_integrations
     SET encrypted_access_token = $1, token_expiry = $2, updated_at = NOW()
     WHERE user_id = $3`,
    [encrypt(accessToken), expiry, userId]
  );
}

export async function setCalendarConnectionStatus(userId: string, status: 'connected' | 'disconnected' | 'error'): Promise<void> {
  await pool.query(
    `UPDATE calendar_integrations SET connection_status = $1, updated_at = NOW() WHERE user_id = $2`,
    [status, userId]
  );
}

export async function deleteCalendarIntegration(userId: string): Promise<void> {
  await pool.query(`DELETE FROM calendar_integrations WHERE user_id = $1`, [userId]);
}
