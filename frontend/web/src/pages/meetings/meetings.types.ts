export type ProcessingStatus =
  | 'uploaded'
  | 'transcribing'
  | 'summarizing'
  | 'extracting_actions'
  | 'completed'
  | 'failed';

export interface Meeting {
  id: string;
  title: string;
  description: string | null;
  duration_seconds: number | null;
  meeting_date: string;
  processing_status: ProcessingStatus;
  error_message: string | null;
  created_at: string;
}

export interface MeetingSegment {
  id: string;
  speaker_label: string;
  start_time: number;
  end_time: number;
  text: string;
  segment_order: number;
}

export interface MeetingSummary {
  overview: string | null;
  detailed_summary: string | null;
  key_points: string[];
  decisions: string[];
  unresolved_issues: string[];
}

export interface MeetingActionItem {
  id: string;
  task_title: string;
  description: string | null;
  assigned_to: string | null;
  deadline: string | null;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'completed';
}

export interface MeetingDetail extends Meeting {
  transcript: { transcript_text: string; language: string } | null;
  segments: MeetingSegment[];
  summary: MeetingSummary | null;
  action_items: MeetingActionItem[];
}
