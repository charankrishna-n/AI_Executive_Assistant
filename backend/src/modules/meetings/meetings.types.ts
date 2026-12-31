export type ProcessingStatus =
  | 'uploaded'
  | 'transcribing'
  | 'summarizing'
  | 'extracting_actions'
  | 'completed'
  | 'failed';

export interface Meeting {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  audio_storage_path: string | null;
  audio_mime_type: string | null;
  duration_seconds: number | null;
  meeting_date: Date;
  processing_status: ProcessingStatus;
  error_message: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface MeetingTranscript {
  id: string;
  meeting_id: string;
  user_id: string;
  transcript_text: string;
  language: string;
  created_at: Date;
}

export interface MeetingSegment {
  id: string;
  meeting_id: string;
  speaker_label: string;
  start_time: number;
  end_time: number;
  text: string;
  segment_order: number;
}

export interface MeetingSummary {
  id: string;
  meeting_id: string;
  user_id: string;
  overview: string | null;
  detailed_summary: string | null;
  key_points: string[];
  decisions: string[];
  unresolved_issues: string[];
  created_at: Date;
}

export interface MeetingActionItem {
  id: string;
  meeting_id: string;
  user_id: string;
  task_title: string;
  description: string | null;
  assigned_to: string | null;
  deadline: string | null;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'completed';
  created_at: Date;
  updated_at: Date;
}

export interface MeetingDetail extends Meeting {
  transcript: MeetingTranscript | null;
  segments: MeetingSegment[];
  summary: MeetingSummary | null;
  action_items: MeetingActionItem[];
}

export interface CreateMeetingPayload {
  title: string;
  description?: string;
  meeting_date?: string;
}

export interface UpdateActionItemPayload {
  task_title?: string;
  description?: string;
  assigned_to?: string;
  deadline?: string;
  priority?: 'low' | 'medium' | 'high';
  status?: 'pending' | 'in_progress' | 'completed';
}
