import pool from '../../config/database';
import type { Conversation, Message, MessageSource, DocumentChunk } from './chatbot.types';

// ── Conversations ─────────────────────────────────────────────────────────────

export async function createConversation(userId: string, title: string): Promise<Conversation> {
  const res = await pool.query(
    `INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING *`,
    [userId, title]
  );
  return res.rows[0];
}

export async function getConversationsByUser(userId: string): Promise<Conversation[]> {
  const res = await pool.query(
    `SELECT * FROM conversations WHERE user_id = $1 ORDER BY updated_at DESC`,
    [userId]
  );
  return res.rows;
}

export async function getConversationById(id: string, userId: string): Promise<Conversation | null> {
  const res = await pool.query(
    `SELECT * FROM conversations WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return res.rows[0] ?? null;
}

export async function updateConversationTitle(id: string, title: string): Promise<void> {
  await pool.query(
    `UPDATE conversations SET title = $1, updated_at = NOW() WHERE id = $2`,
    [title, id]
  );
}

export async function touchConversation(id: string): Promise<void> {
  await pool.query(`UPDATE conversations SET updated_at = NOW() WHERE id = $1`, [id]);
}

export async function deleteConversation(id: string, userId: string): Promise<void> {
  await pool.query(`DELETE FROM conversations WHERE id = $1 AND user_id = $2`, [id, userId]);
}

// ── Messages ──────────────────────────────────────────────────────────────────

export async function createMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  sources: MessageSource[] = []
): Promise<Message> {
  const res = await pool.query(
    `INSERT INTO messages (conversation_id, role, content, sources) VALUES ($1, $2, $3, $4) RETURNING *`,
    [conversationId, role, content, JSON.stringify(sources)]
  );
  return res.rows[0];
}

export async function getMessagesByConversation(conversationId: string): Promise<Message[]> {
  const res = await pool.query(
    `SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC`,
    [conversationId]
  );
  return res.rows;
}

// ── Document chunks ───────────────────────────────────────────────────────────

export async function deleteChunksByDocument(documentId: string): Promise<void> {
  await pool.query(`DELETE FROM document_chunks WHERE document_id = $1`, [documentId]);
}

export async function insertChunks(chunks: {
  documentId: string;
  userId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
}[]): Promise<void> {
  if (chunks.length === 0) return;
  const values = chunks.map((c, i) => {
    const base = i * 5;
    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}::vector)`;
  }).join(', ');
  const params = chunks.flatMap(c => [c.documentId, c.userId, c.chunkIndex, c.content, JSON.stringify(c.embedding)]);
  await pool.query(
    `INSERT INTO document_chunks (document_id, user_id, chunk_index, content, embedding) VALUES ${values}`,
    params
  );
}

export async function similaritySearch(
  userId: string,
  embedding: number[],
  limit = 5
): Promise<(DocumentChunk & { document_title: string; similarity: number })[]> {
  const res = await pool.query(
    `SELECT dc.*, d.title AS document_title,
       1 - (dc.embedding <=> $2::vector) AS similarity
     FROM document_chunks dc
     JOIN documents d ON d.id = dc.document_id
     WHERE dc.user_id = $1
       AND dc.embedding IS NOT NULL
     ORDER BY dc.embedding <=> $2::vector
     LIMIT $3`,
    [userId, JSON.stringify(embedding), limit]
  );
  return res.rows;
}

export async function getChunkCountByDocument(documentId: string): Promise<number> {
  const res = await pool.query(
    `SELECT COUNT(*) FROM document_chunks WHERE document_id = $1`,
    [documentId]
  );
  return parseInt(res.rows[0].count, 10);
}

export async function getUnindexedDocuments(): Promise<{ id: string; user_id: string; extracted_text: string }[]> {
  const res = await pool.query(
    `SELECT d.id, d.user_id, d.extracted_text
     FROM documents d
     LEFT JOIN document_chunks dc ON dc.document_id = d.id
     WHERE d.processing_status = 'completed'
       AND d.extracted_text IS NOT NULL
       AND dc.id IS NULL`
  );
  return res.rows;
}
