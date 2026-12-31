-- Migration: 001_create_users_and_email_integrations
-- Run this in your Supabase SQL editor or psql

-- Users table (minimal — full auth in Phase 3)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  display_name VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Email integrations table
CREATE TABLE IF NOT EXISTS email_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL DEFAULT 'gmail',
  email_address VARCHAR(255) NOT NULL,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT NOT NULL,
  token_expiry TIMESTAMPTZ,
  granted_scopes TEXT NOT NULL DEFAULT '',
  connection_status VARCHAR(20) NOT NULL DEFAULT 'connected'
    CHECK (connection_status IN ('connected', 'disconnected', 'error')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, provider)
);

-- Index for fast user lookups
CREATE INDEX IF NOT EXISTS idx_email_integrations_user_id ON email_integrations(user_id);

-- Row Level Security (enable in Supabase)
ALTER TABLE email_integrations ENABLE ROW LEVEL SECURITY;

-- Policy: users can only access their own integrations
-- (Supabase auth.uid() — adjust if using custom JWT)
-- CREATE POLICY "Users own their integrations"
--   ON email_integrations FOR ALL
--   USING (user_id::text = auth.uid()::text);
