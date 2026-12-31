export type ReminderRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type ReminderStatus = 'pending' | 'snoozed' | 'dismissed' | 'completed';

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  note: string | null;
  remind_at: Date;
  recurrence: ReminderRecurrence;
  recurrence_end_at: Date | null;
  status: ReminderStatus;
  snoozed_until: Date | null;
  task_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateReminderPayload {
  title: string;
  note?: string;
  remind_at: string;
  recurrence?: ReminderRecurrence;
  recurrence_end_at?: string | null;
  task_id?: string | null;
}

export interface UpdateReminderPayload {
  title?: string;
  note?: string | null;
  remind_at?: string;
  recurrence?: ReminderRecurrence;
  recurrence_end_at?: string | null;
  status?: ReminderStatus;
  task_id?: string | null;
}
