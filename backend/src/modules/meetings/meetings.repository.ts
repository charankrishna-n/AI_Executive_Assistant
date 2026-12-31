import pool from '../../config/database';
import type {
  Meeting, MeetingTranscript, MeetingSegment,
  MeetingSummary, MeetingActionItem, MeetingDetail,
  ProcessingStatus, UpdateActionItemPayload,
} from './meetings.types';

export async function createMeeting(params: {
  userId: string;
  title: string;
  description?: string;
  meetingDate?: string;
}): Promise<Meeting> {
  const res = await pool.query(
    `INSERT INTO meetings (user_id, title, description, meeting_date)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [params.userId, params.title, params.description ?? null, params.meetingDate ?? new Date()]
  );
  return res.rows[0];
}

export async function getMeetingsByUser(userId: string): Promise<Meeting[]> {
  const res = await pool.query(
    `SELECT * FROM meetings WHERE user_id = $1 ORDER BY meeting_date DESC`,
    [userId]
  );
  return res.rows;
}

export async function getMeetingById(id: string, userId: string): Promise<Meeting | null> {
  const res = await pool.query(
    `SELECT * FROM meetings WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return res.rows[0] ?? null;
}

export async function getMeetingDetail(id: string, userId: string): Promise<MeetingDetail | null> {
  const meeting = await getMeetingById(id, userId);
  if (!meeting) return null;

  const [transcriptRes, segmentsRes, summaryRes, actionsRes] = await Promise.all([
    pool.query(`SELECT * FROM meeting_transcripts WHERE meeting_id = $1`, [id]),
    pool.query(`SELECT * FROM meeting_segments WHERE meeting_id = $1 ORDER BY segment_order`, [id]),
    pool.query(`SELECT * FROM meeting_summaries WHERE meeting_id = $1`, [id]),
    pool.query(`SELECT * FROM meeting_action_items WHERE meeting_id = $1 ORDER BY created_at`, [id]),
  ]);

  return {
    ...meeting,
    transcript: transcriptRes.rows[0] ?? null,
    segments: segmentsRes.rows,
    summary: summaryRes.rows[0] ?? null,
    action_items: actionsRes.rows,
  };
}

export async function updateMeetingStatus(
  id: string,
  status: ProcessingStatus,
  errorMessage?: string
): Promise<void> {
  await pool.query(
    `UPDATE meetings SET processing_status = $1, error_message = $2, updated_at = NOW() WHERE id = $3`,
    [status, errorMessage ?? null, id]
  );
}

export async function updateMeetingAudio(
  id: string,
  storagePath: string,
  mimeType: string,
  durationSeconds?: number
): Promise<void> {
  await pool.query(
    `UPDATE meetings SET audio_storage_path = $1, audio_mime_type = $2, duration_seconds = $3, updated_at = NOW() WHERE id = $4`,
    [storagePath, mimeType, durationSeconds ?? null, id]
  );
}

export async function updateMeetingTitle(id: string, userId: string, title: string): Promise<void> {
  await pool.query(
    `UPDATE meetings SET title = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
    [title, id, userId]
  );
}

export async function deleteMeeting(id: string, userId: string): Promise<void> {
  await pool.query(`DELETE FROM meetings WHERE id = $1 AND user_id = $2`, [id, userId]);
}

export async function upsertTranscript(params: {
  meetingId: string;
  userId: string;
  transcriptText: string;
  language: string;
}): Promise<MeetingTranscript> {
  await pool.query(`DELETE FROM meeting_transcripts WHERE meeting_id = $1`, [params.meetingId]);
  const res = await pool.query(
    `INSERT INTO meeting_transcripts (meeting_id, user_id, transcript_text, language)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [params.meetingId, params.userId, params.transcriptText, params.language]
  );
  return res.rows[0];
}

export async function upsertSegments(meetingId: string, segments: Omit<MeetingSegment, 'id' | 'meeting_id'>[]): Promise<void> {
  await pool.query(`DELETE FROM meeting_segments WHERE meeting_id = $1`, [meetingId]);
  if (!segments.length) return;
  for (const [i, seg] of segments.entries()) {
    await pool.query(
      `INSERT INTO meeting_segments (meeting_id, speaker_label, start_time, end_time, text, segment_order)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [meetingId, seg.speaker_label, seg.start_time, seg.end_time, seg.text, i]
    );
  }
}

export async function upsertSummary(params: {
  meetingId: string;
  userId: string;
  overview: string;
  detailedSummary: string;
  keyPoints: string[];
  decisions: string[];
  unresolvedIssues: string[];
}): Promise<void> {
  await pool.query(`DELETE FROM meeting_summaries WHERE meeting_id = $1`, [params.meetingId]);
  await pool.query(
    `INSERT INTO meeting_summaries
       (meeting_id, user_id, overview, detailed_summary, key_points, decisions, unresolved_issues)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      params.meetingId, params.userId, params.overview, params.detailedSummary,
      JSON.stringify(params.keyPoints), JSON.stringify(params.decisions),
      JSON.stringify(params.unresolvedIssues),
    ]
  );
}

export async function insertActionItems(meetingId: string, userId: string, items: {
  task_title: string;
  description?: string;
  assigned_to?: string;
  deadline?: string;
  priority: 'low' | 'medium' | 'high';
}[]): Promise<void> {
  await pool.query(`DELETE FROM meeting_action_items WHERE meeting_id = $1`, [meetingId]);
  for (const item of items) {
    await pool.query(
      `INSERT INTO meeting_action_items (meeting_id, user_id, task_title, description, assigned_to, deadline, priority)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [meetingId, userId, item.task_title, item.description ?? null, item.assigned_to ?? null, item.deadline ?? null, item.priority]
    );
  }
}

export async function updateActionItem(
  id: string, userId: string, payload: UpdateActionItemPayload
): Promise<MeetingActionItem | null> {
  const fields: string[] = [];
  const values: any[] = [];
  let idx = 1;

  if (payload.task_title !== undefined) { fields.push(`task_title = $${idx++}`); values.push(payload.task_title); }
  if (payload.description !== undefined) { fields.push(`description = $${idx++}`); values.push(payload.description); }
  if (payload.assigned_to !== undefined) { fields.push(`assigned_to = $${idx++}`); values.push(payload.assigned_to); }
  if (payload.deadline !== undefined) { fields.push(`deadline = $${idx++}`); values.push(payload.deadline); }
  if (payload.priority !== undefined) { fields.push(`priority = $${idx++}`); values.push(payload.priority); }
  if (payload.status !== undefined) { fields.push(`status = $${idx++}`); values.push(payload.status); }

  if (!fields.length) return null;
  fields.push(`updated_at = NOW()`);
  values.push(id, userId);

  const res = await pool.query(
    `UPDATE meeting_action_items SET ${fields.join(', ')}
     WHERE id = $${idx++} AND user_id = $${idx} RETURNING *`,
    values
  );
  return res.rows[0] ?? null;
}

export async function deleteActionItem(id: string, userId: string): Promise<void> {
  await pool.query(`DELETE FROM meeting_action_items WHERE id = $1 AND user_id = $2`, [id, userId]);
}

export async function updateSegmentSpeaker(
  meetingId: string, oldLabel: string, newLabel: string
): Promise<void> {
  await pool.query(
    `UPDATE meeting_segments SET speaker_label = $1 WHERE meeting_id = $2 AND speaker_label = $3`,
    [newLabel, meetingId, oldLabel]
  );
}
