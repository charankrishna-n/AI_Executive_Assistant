import { generateEmbedding } from './chatbot.ollama';
import {
  deleteChunksByDocument, insertChunks, similaritySearch, getChunkCountByDocument,
} from './chatbot.repository';
import type { MessageSource } from './chatbot.types';

const CHUNK_SIZE = 500;      // characters
const CHUNK_OVERLAP = 100;   // characters
const MIN_SIMILARITY = 0.3;

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + CHUNK_SIZE, text.length);
    const chunk = text.slice(start, end).trim();
    if (chunk.length > 50) chunks.push(chunk);
    start += CHUNK_SIZE - CHUNK_OVERLAP;
  }
  return chunks;
}

export async function indexDocument(
  documentId: string,
  userId: string,
  text: string
): Promise<void> {
  // Remove old chunks first (re-index support)
  await deleteChunksByDocument(documentId);

  const chunks = chunkText(text);
  if (chunks.length === 0) return;

  const chunkData: { documentId: string; userId: string; chunkIndex: number; content: string; embedding: number[] }[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const embedding = await generateEmbedding(chunks[i]);
    chunkData.push({ documentId, userId, chunkIndex: i, content: chunks[i], embedding });
  }

  await insertChunks(chunkData);
  console.log(`[RAG] Indexed ${chunks.length} chunks for document ${documentId}`);
}

export async function retrieveContext(
  userId: string,
  query: string,
  limit = 5
): Promise<MessageSource[]> {
  const embedding = await generateEmbedding(query);
  const results = await similaritySearch(userId, embedding, limit);

  return results
    .filter(r => r.similarity >= MIN_SIMILARITY)
    .map(r => ({
      type: 'document' as const,
      document_id: r.document_id,
      document_title: r.document_title,
      chunk_content: r.content,
      similarity: Math.round(r.similarity * 100) / 100,
    }));
}

export async function isDocumentIndexed(documentId: string): Promise<boolean> {
  const count = await getChunkCountByDocument(documentId);
  return count > 0;
}

export { deleteChunksByDocument };
