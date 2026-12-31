export interface EmailIntegration {
  id: string;
  user_id: string;
  provider: 'gmail';
  email_address: string;
  token_expiry: Date | null;
  granted_scopes: string;
  connection_status: 'connected' | 'disconnected' | 'error';
  created_at: Date;
  updated_at: Date;
}

export interface EmailMessage {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string[];
  date: string;
  snippet: string;
  body: string;
  bodyHtml: string | null;
  isUnread: boolean;
  labels: string[];
}

export interface EmailListItem {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  isUnread: boolean;
}

export interface SendEmailPayload {
  to: string;
  subject: string;
  body: string;
  cc?: string;
  bcc?: string;
}

export interface DraftPayload {
  to: string;
  subject: string;
  body: string;
  cc?: string;
}

export interface EmailListResponse {
  messages: EmailListItem[];
  nextPageToken?: string;
  resultSizeEstimate: number;
}
