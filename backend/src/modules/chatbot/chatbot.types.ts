export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export type SourceType = 'document' | 'email' | 'calendar';

export interface MessageSource {
  type: SourceType;
  // Document fields
  document_id?: string;
  document_title?: string;
  chunk_content?: string;
  similarity?: number;
  // Email fields
  email_id?: string;
  email_subject?: string;
  email_from?: string;
  email_date?: string;
  email_snippet?: string;
  // Calendar fields
  event_id?: string;
  event_title?: string;
  event_start?: string;
  event_end?: string;
  event_location?: string | null;
  event_description?: string | null;
  event_attendees?: string[];
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  sources: MessageSource[];
  created_at: string;
}

export interface DocumentChunk {
  id: string;
  document_id: string;
  user_id: string;
  chunk_index: number;
  content: string;
  embedding: number[] | null;
  created_at: string;
}

export interface ChatRequest {
  message: string;
}
