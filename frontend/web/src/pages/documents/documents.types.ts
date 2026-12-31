export type ProcessingStatus = 'uploaded' | 'extracting' | 'summarizing' | 'completed' | 'failed';
export type FileType = 'pdf' | 'docx' | 'txt' | 'md';

export interface Document {
  id: string;
  user_id: string;
  title: string;
  original_filename: string;
  file_type: FileType;
  mime_type: string;
  file_size_bytes: number;
  storage_path: string | null;
  processing_status: ProcessingStatus;
  error_message: string | null;
  extracted_text: string | null;
  summary: string | null;
  key_points: string[];
  word_count: number | null;
  page_count: number | null;
  created_at: string;
  updated_at: string;
}
