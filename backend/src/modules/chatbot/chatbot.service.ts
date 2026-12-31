import * as repo from './chatbot.repository';
import { gatherContext } from './chatbot.context';
import { indexDocument, deleteChunksByDocument } from './chatbot.rag';
import { chatCompletion, chatCompletionStream } from './chatbot.ollama';
import type { MessageSource } from './chatbot.types';

const SYSTEM_PROMPT = `You are an AI Executive Assistant with access to the user's documents, emails, and Google Calendar.
When context is provided, answer based strictly on that context and cite sources by number like [1], [2].
Keep responses short and direct. Do not mention privacy policies or your LLM limitations.
If no relevant context is found, say so clearly instead of guessing.`;

function buildPrompt(userMessage: string, sources: MessageSource[]): string {
  if (sources.length === 0) return userMessage;

  const docSources = sources.filter(s => s.type === 'document');
  const emailSources = sources.filter(s => s.type === 'email');
  const calSources = sources.filter(s => s.type === 'calendar');

  const sections: string[] = [];
  let idx = 1;

  if (docSources.length > 0) {
    sections.push('--- DOCUMENTS ---');
    for (const s of docSources) {
      sections.push(`[${idx++}] From document "${s.document_title}":\n${s.chunk_content}`);
    }
  }

  if (emailSources.length > 0) {
    sections.push('--- EMAILS ---');
    for (const s of emailSources) {
      sections.push(`[${idx++}] Email from ${s.email_from} on ${s.email_date}\nSubject: ${s.email_subject}\n${s.email_snippet}`);
    }
  }

  if (calSources.length > 0) {
    sections.push('--- CALENDAR EVENTS ---');
    for (const s of calSources) {
      const loc = s.event_location ? `\nLocation: ${s.event_location}` : '';
      const desc = s.event_description ? `\nDescription: ${s.event_description}` : '';
      const attendees = s.event_attendees?.length ? `\nAttendees: ${s.event_attendees.join(', ')}` : '';
      sections.push(`[${idx++}] ${s.event_title}\nStarts: ${s.event_start}\nEnds: ${s.event_end}${loc}${desc}${attendees}`);
    }
  }

  return `Use the following context to answer the question. Cite sources by number when relevant.\n\n${sections.join('\n\n')}\n\nQuestion: ${userMessage}`;
}

export async function listConversations(userId: string) {
  return repo.getConversationsByUser(userId);
}

export async function createConversation(userId: string, firstMessage?: string) {
  const title = firstMessage
    ? firstMessage.slice(0, 60) + (firstMessage.length > 60 ? '…' : '')
    : 'New Conversation';
  return repo.createConversation(userId, title);
}

export async function deleteConversation(userId: string, conversationId: string) {
  const conv = await repo.getConversationById(conversationId, userId);
  if (!conv) throw Object.assign(new Error('Conversation not found'), { statusCode: 404 });
  await repo.deleteConversation(conversationId, userId);
}

export async function getMessages(userId: string, conversationId: string) {
  const conv = await repo.getConversationById(conversationId, userId);
  if (!conv) throw Object.assign(new Error('Conversation not found'), { statusCode: 404 });
  return repo.getMessagesByConversation(conversationId);
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  userMessage: string
) {
  const conv = await repo.getConversationById(conversationId, userId);
  if (!conv) throw Object.assign(new Error('Conversation not found'), { statusCode: 404 });

  await repo.createMessage(conversationId, 'user', userMessage);

  let sources: MessageSource[] = [];
  try { sources = await gatherContext(userId, userMessage); } catch { }

  const history = await repo.getMessagesByConversation(conversationId);
  const isFirstMessage = history.length === 1;
  const recentHistory = history.slice(-10).map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  const messages = [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    ...recentHistory.slice(0, -1),
    { role: 'user' as const, content: buildPrompt(userMessage, sources) },
  ];

  const aiContent = await chatCompletion(messages);
  const assistantMsg = await repo.createMessage(conversationId, 'assistant', aiContent, sources);

  await repo.touchConversation(conversationId);
  if (isFirstMessage) await repo.updateConversationTitle(conversationId, userMessage.slice(0, 60));

  return { message: assistantMsg, sources };
}

export async function sendMessageStream(
  userId: string,
  conversationId: string,
  userMessage: string,
  onToken: (token: string) => void
): Promise<void> {
  const conv = await repo.getConversationById(conversationId, userId);
  if (!conv) throw Object.assign(new Error('Conversation not found'), { statusCode: 404 });

  await repo.createMessage(conversationId, 'user', userMessage);

  let sources: MessageSource[] = [];
  try { sources = await gatherContext(userId, userMessage); } catch { }

  const history = await repo.getMessagesByConversation(conversationId);
  const isFirstMessage = history.length === 1;
  const recentHistory = history.slice(-10).map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  const messages = [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    ...recentHistory.slice(0, -1),
    { role: 'user' as const, content: buildPrompt(userMessage, sources) },
  ];

  // Send sources first so frontend can display them immediately
  onToken(`data: ${JSON.stringify({ type: 'sources', sources })}\n\n`);

  const aiContent = await chatCompletionStream(messages, token => {
    onToken(`data: ${JSON.stringify({ type: 'token', token })}\n\n`);
  });

  const assistantMsg = await repo.createMessage(conversationId, 'assistant', aiContent, sources);

  await repo.touchConversation(conversationId);
  if (isFirstMessage) await repo.updateConversationTitle(conversationId, userMessage.slice(0, 60));

  onToken(`data: ${JSON.stringify({ type: 'done', message: assistantMsg })}\n\n`);
}

export async function indexDocumentForRag(
  documentId: string,
  userId: string,
  extractedText: string
) {
  await indexDocument(documentId, userId, extractedText);
}

export async function removeDocumentFromRag(documentId: string) {
  await deleteChunksByDocument(documentId);
}

export async function indexAllUnindexedDocuments(): Promise<void> {
  const docs = await repo.getUnindexedDocuments();
  if (docs.length === 0) return;
  console.log(`[RAG] Auto-indexing ${docs.length} unindexed document(s)…`);
  for (const doc of docs) {
    try {
      await indexDocument(doc.id, doc.user_id, doc.extracted_text);
      console.log(`[RAG] Indexed: ${doc.id}`);
    } catch (err: any) {
      console.warn(`[RAG] Failed to index ${doc.id}:`, err.message);
    }
  }
}
