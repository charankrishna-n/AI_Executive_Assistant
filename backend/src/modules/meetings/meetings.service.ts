import * as repo from './meetings.repository';
import * as storage from './meetings.storage';
import { runProcessingPipeline } from './meetings.processing';
import type { CreateMeetingPayload, UpdateActionItemPayload } from './meetings.types';

export async function createMeeting(userId: string, payload: CreateMeetingPayload) {
  return repo.createMeeting({
    userId,
    title: payload.title,
    description: payload.description,
    meetingDate: payload.meeting_date,
  });
}

export async function listMeetings(userId: string) {
  return repo.getMeetingsByUser(userId);
}

export async function getMeeting(userId: string, meetingId: string) {
  const meeting = await repo.getMeetingDetail(meetingId, userId);
  if (!meeting) throw Object.assign(new Error('Meeting not found'), { statusCode: 404 });
  return meeting;
}

export async function deleteMeeting(userId: string, meetingId: string) {
  const meeting = await repo.getMeetingById(meetingId, userId);
  if (!meeting) throw Object.assign(new Error('Meeting not found'), { statusCode: 404 });

  if (meeting.audio_storage_path) {
    await storage.deleteAudio(meeting.audio_storage_path).catch(() => {});
  }
  await repo.deleteMeeting(meetingId, userId);
}

export async function renameMeeting(userId: string, meetingId: string, title: string) {
  await repo.updateMeetingTitle(meetingId, userId, title);
}

export async function uploadAudioAndProcess(
  userId: string,
  meetingId: string,
  buffer: Buffer,
  mimeType: string,
  originalName: string
): Promise<void> {
  const meeting = await repo.getMeetingById(meetingId, userId);
  if (!meeting) throw Object.assign(new Error('Meeting not found'), { statusCode: 404 });

  const ext = originalName.split('.').pop()?.toLowerCase() ?? 'wav';
  const storagePath = await storage.uploadAudio(userId, meetingId, buffer, mimeType, ext);
  await repo.updateMeetingAudio(meetingId, storagePath, mimeType);

  // Run pipeline asynchronously — do not await so HTTP response returns immediately
  runProcessingPipeline(meetingId, userId, buffer, mimeType).catch(err => {
    console.error(`[Meetings] Pipeline failed for ${meetingId}:`, err.message);
  });
}

export async function retryProcessing(userId: string, meetingId: string): Promise<void> {
  const meeting = await repo.getMeetingById(meetingId, userId);
  if (!meeting) throw Object.assign(new Error('Meeting not found'), { statusCode: 404 });
  if (!meeting.audio_storage_path) throw Object.assign(new Error('No audio uploaded for this meeting'), { statusCode: 400 });
  if (meeting.processing_status === 'transcribing' || meeting.processing_status === 'summarizing') {
    throw Object.assign(new Error('Processing already in progress'), { statusCode: 409 });
  }

  // Re-download audio from storage and re-run pipeline
  const signedUrl = await storage.getAudioSignedUrl(meeting.audio_storage_path);
  const audioRes = await fetch(signedUrl);
  if (!audioRes.ok) throw new Error('Failed to retrieve audio for retry');
  const buffer = Buffer.from(await audioRes.arrayBuffer());

  runProcessingPipeline(meetingId, userId, buffer, meeting.audio_mime_type ?? 'audio/wav').catch(err => {
    console.error(`[Meetings] Retry pipeline failed for ${meetingId}:`, err.message);
  });
}

export async function getAudioUrl(userId: string, meetingId: string): Promise<string> {
  const meeting = await repo.getMeetingById(meetingId, userId);
  if (!meeting) throw Object.assign(new Error('Meeting not found'), { statusCode: 404 });
  if (!meeting.audio_storage_path) throw Object.assign(new Error('No audio for this meeting'), { statusCode: 404 });
  return storage.getAudioSignedUrl(meeting.audio_storage_path);
}

export async function updateActionItem(userId: string, itemId: string, payload: UpdateActionItemPayload) {
  const item = await repo.updateActionItem(itemId, userId, payload);
  if (!item) throw Object.assign(new Error('Action item not found'), { statusCode: 404 });
  return item;
}

export async function deleteActionItem(userId: string, itemId: string) {
  await repo.deleteActionItem(itemId, userId);
}

export async function renameSpeaker(userId: string, meetingId: string, oldLabel: string, newLabel: string) {
  const meeting = await repo.getMeetingById(meetingId, userId);
  if (!meeting) throw Object.assign(new Error('Meeting not found'), { statusCode: 404 });
  await repo.updateSegmentSpeaker(meetingId, oldLabel, newLabel);
}
