import pool from '../../config/database';
import { encrypt, decrypt } from '../../utils/encryption';
import type { EmailIntegration } from './email.types';

export async function upsertEmailIntegration(params: {
  userId: string;
  emailAddress: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: Date;
  grantedScopes: string;
}): Promise<void> {
  const encryptedAccess = encrypt(params.accessToken);
  const encryptedRefresh = encrypt(params.refreshToken);

  await pool.query(
    `INSERT INTO email_integrations
       (user_id, provider, email_address, encrypted_access_token, encrypted_refresh_token,
        token_expiry, granted_scopes, connection_status)
     VALUES ($1, 'gmail', $2, $3, $4, $5, $6, 'connected')
     ON CONFLICT (user_id, provider)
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
      encryptedAccess,
      encryptedRefresh,
      params.tokenExpiry,
      params.grantedScopes,
    ]
  );
}

export async function getEmailIntegration(userId: string): Promise<EmailIntegration | null> {
  const result = await pool.query(
    `SELECT id, user_id, provider, email_address, token_expiry,
            granted_scopes, connection_status, created_at, updated_at
     FROM email_integrations
     WHERE user_id = $1 AND provider = 'gmail'`,
    [userId]
  );
  return result.rows[0] ?? null;
}

export async function getDecryptedTokens(userId: string): Promise<{
  accessToken: string;
  refreshToken: string;
  tokenExpiry: Date;
} | null> {
  const result = await pool.query(
    `SELECT encrypted_access_token, encrypted_refresh_token, token_expiry
     FROM email_integrations
     WHERE user_id = $1 AND provider = 'gmail' AND connection_status = 'connected'`,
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

export async function updateAccessToken(userId: string, accessToken: string, expiry: Date): Promise<void> {
  await pool.query(
    `UPDATE email_integrations
     SET encrypted_access_token = $1, token_expiry = $2, updated_at = NOW()
     WHERE user_id = $3 AND provider = 'gmail'`,
    [encrypt(accessToken), expiry, userId]
  );
}

export async function setConnectionStatus(userId: string, status: 'connected' | 'disconnected' | 'error'): Promise<void> {
  await pool.query(
    `UPDATE email_integrations SET connection_status = $1, updated_at = NOW()
     WHERE user_id = $2 AND provider = 'gmail'`,
    [status, userId]
  );
}

export async function deleteEmailIntegration(userId: string): Promise<void> {
  await pool.query(
    `DELETE FROM email_integrations WHERE user_id = $1 AND provider = 'gmail'`,
    [userId]
  );
}
