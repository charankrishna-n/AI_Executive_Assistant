import * as repo from './documents.repository';
import * as storage from './documents.storage';
import { runDocumentPipeline } from './documents.processing';
import type { FileType } from './documents.types';

const ALLOWED_MIME: Record<string, FileType> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'text/x-markdown': 'md',
};

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

export function validateFile(mimeType: string, sizeBytes: number): FileType {
  const fileType = ALLOWED_MIME[mimeType];
  if (!fileType) throw Object.assign(
    new Error(`Unsupported file type: ${mimeType}. Allowed: PDF, DOCX, TXT, MD`),
    { statusCode: 400 }
  );
  if (sizeBytes > MAX_FILE_SIZE) throw Object.assign(
    new Error(`File too large: ${(sizeBytes / 1024 / 1024).toFixed(1)} MB. Maximum is 20 MB`),
    { statusCode: 400 }
  );
  return fileType;
}

export async function uploadDocument(
  userId: string,
  buffer: Buffer,
  mimeType: string,
  originalFilename: string,
  title: string
) {
  const fileType = validateFile(mimeType, buffer.length);

  const doc = await repo.createDocument(userId, {
    title: title || originalFilename,
    original_filename: originalFilename,
    file_type: fileType,
    mime_type: mimeType,
    file_size_bytes: buffer.length,
  });

  const ext = originalFilename.split('.').pop()?.toLowerCase() ?? fileType;
  const storagePath = await storage.uploadDocument(userId, doc.id, buffer, mimeType, ext);
  await repo.updateDocumentStorage(doc.id, storagePath);

  // Run pipeline async — HTTP returns immediately
  runDocumentPipeline(doc.id, buffer, fileType, userId).catch(err => {
    console.error(`[Documents] Pipeline error for ${doc.id}:`, err.message);
  });

  return { ...doc, storage_path: storagePath };
}

export async function listDocuments(userId: string) {
  return repo.getDocumentsByUser(userId);
}

export async function getDocument(userId: string, documentId: string) {
  const doc = await repo.getDocumentById(documentId, userId);
  if (!doc) throw Object.assign(new Error('Document not found'), { statusCode: 404 });
  return doc;
}

export async function deleteDocument(userId: string, documentId: string) {
  const doc = await repo.getDocumentById(documentId, userId);
  if (!doc) throw Object.assign(new Error('Document not found'), { statusCode: 404 });
  if (doc.storage_path) await storage.deleteDocument(doc.storage_path).catch(() => {});
  await repo.deleteDocument(documentId, userId);
}

export async function renameDocument(userId: string, documentId: string, title: string) {
  const doc = await repo.getDocumentById(documentId, userId);
  if (!doc) throw Object.assign(new Error('Document not found'), { statusCode: 404 });
  await repo.updateDocumentTitle(documentId, userId, title);
}

export async function getDownloadUrl(userId: string, documentId: string): Promise<string> {
  const doc = await repo.getDocumentById(documentId, userId);
  if (!doc) throw Object.assign(new Error('Document not found'), { statusCode: 404 });
  if (!doc.storage_path) throw Object.assign(new Error('No file stored for this document'), { statusCode: 404 });
  return storage.getDocumentSignedUrl(doc.storage_path);
}

export async function retryProcessing(userId: string, documentId: string) {
  const doc = await repo.getDocumentById(documentId, userId);
  if (!doc) throw Object.assign(new Error('Document not found'), { statusCode: 404 });
  if (!doc.storage_path) throw Object.assign(new Error('No file uploaded'), { statusCode: 400 });
  if (doc.processing_status === 'extracting' || doc.processing_status === 'summarizing') {
    throw Object.assign(new Error('Processing already in progress'), { statusCode: 409 });
  }

  // Re-download from storage and re-run
  const signedUrl = await storage.getDocumentSignedUrl(doc.storage_path);
  const res = await fetch(signedUrl);
  if (!res.ok) throw new Error('Failed to retrieve document for retry');
  const buffer = Buffer.from(await res.arrayBuffer());

  runDocumentPipeline(doc.id, buffer, doc.file_type, doc.user_id).catch(err => {
    console.error(`[Documents] Retry error for ${doc.id}:`, err.message);
  });
}

export async function indexForRag(userId: string, documentId: string) {
  const doc = await repo.getDocumentById(documentId, userId);
  if (!doc) throw Object.assign(new Error('Document not found'), { statusCode: 404 });
  if (!doc.extracted_text) throw Object.assign(new Error('Document has no extracted text — process it first'), { statusCode: 400 });

  const { indexDocumentForRag } = await import('../chatbot/chatbot.service');
  indexDocumentForRag(documentId, userId, doc.extracted_text).catch(err => {
    console.error(`[RAG] Manual index error for ${documentId}:`, err.message);
  });
}
