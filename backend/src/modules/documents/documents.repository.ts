import pool from '../../config/database';
import type { Document, CreateDocumentPayload, ProcessingStatus } from './documents.types';

export async function createDocument(userId: string, payload: CreateDocumentPayload): Promise<Document> {
  const res = await pool.query(
    `INSERT INTO documents (user_id, title, original_filename, file_type, mime_type, file_size_bytes)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [userId, payload.title, payload.original_filename, payload.file_type, payload.mime_type, payload.file_size_bytes]
  );
  return res.rows[0];
}

export async function getDocumentsByUser(userId: string): Promise<Document[]> {
  const res = await pool.query(
    `SELECT * FROM documents WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  return res.rows;
}

export async function getDocumentById(id: string, userId: string): Promise<Document | null> {
  const res = await pool.query(
    `SELECT * FROM documents WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return res.rows[0] ?? null;
}

export async function updateDocumentStorage(id: string, storagePath: string): Promise<void> {
  await pool.query(
    `UPDATE documents SET storage_path = $1, updated_at = NOW() WHERE id = $2`,
    [storagePath, id]
  );
}

export async function updateDocumentStatus(
  id: string, status: ProcessingStatus, errorMessage?: string
): Promise<void> {
  await pool.query(
    `UPDATE documents SET processing_status = $1, error_message = $2, updated_at = NOW() WHERE id = $3`,
    [status, errorMessage ?? null, id]
  );
}

export async function updateDocumentExtraction(id: string, params: {
  extractedText: string;
  wordCount: number;
  pageCount?: number;
}): Promise<void> {
  await pool.query(
    `UPDATE documents SET extracted_text = $1, word_count = $2, page_count = $3, updated_at = NOW() WHERE id = $4`,
    [params.extractedText, params.wordCount, params.pageCount ?? null, id]
  );
}

export async function updateDocumentSummary(id: string, summary: string, keyPoints: string[]): Promise<void> {
  await pool.query(
    `UPDATE documents SET summary = $1, key_points = $2, updated_at = NOW() WHERE id = $3`,
    [summary, JSON.stringify(keyPoints), id]
  );
}

export async function updateDocumentTitle(id: string, userId: string, title: string): Promise<void> {
  await pool.query(
    `UPDATE documents SET title = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
    [title, id, userId]
  );
}

export async function deleteDocument(id: string, userId: string): Promise<void> {
  await pool.query(`DELETE FROM documents WHERE id = $1 AND user_id = $2`, [id, userId]);
}
