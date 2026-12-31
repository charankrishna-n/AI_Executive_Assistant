-- Migration: 004_create_documents_tables

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  original_filename VARCHAR(500) NOT NULL,
  file_type VARCHAR(20) NOT NULL CHECK (file_type IN ('pdf','docx','txt','md')),
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  storage_path TEXT,
  processing_status VARCHAR(20) NOT NULL DEFAULT 'uploaded'
    CHECK (processing_status IN ('uploaded','extracting','summarizing','completed','failed')),
  error_message TEXT,
  extracted_text TEXT,
  summary TEXT,
  key_points JSONB NOT NULL DEFAULT '[]',
  word_count INTEGER,
  page_count INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(processing_status);
CREATE INDEX IF NOT EXISTS idx_documents_created_at ON documents(created_at DESC);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
