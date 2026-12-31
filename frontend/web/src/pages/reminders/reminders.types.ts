export type ReminderRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type ReminderStatus = 'pending' | 'snoozed' | 'dismissed' | 'completed';

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  note: string | null;
  remind_at: string;
  recurrence: ReminderRecurrence;
  recurrence_end_at: string | null;
  status: ReminderStatus;
  snoozed_until: string | null;
  task_id: string | null;
  created_at: string;
  updated_at: string;
}
