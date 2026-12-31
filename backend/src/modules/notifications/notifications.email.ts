import { sendEmail } from '../email/gmail.service';
import { getEmailIntegration } from '../email/email.repository';

export interface ReminderEmailPayload {
  userId: string;
  title: string;
  note: string | null;
  scheduledFor: Date;
}

export async function sendReminderEmail(payload: ReminderEmailPayload): Promise<{ ok: boolean; error?: string }> {
  try {
    const integration = await getEmailIntegration(payload.userId);
    if (!integration || integration.connection_status !== 'connected') {
      return { ok: false, error: 'Gmail not connected' };
    }

    const emailAddress = integration.email_address;
    const when = payload.scheduledFor.toLocaleString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: 'numeric', minute: '2-digit',
    });

    const body = [
      `Reminder: ${payload.title}`,
      '',
      payload.note ? `Note: ${payload.note}` : null,
      `Scheduled for: ${when}`,
      '',
      '— AI Executive Assistant',
    ].filter((l): l is string => l !== null).join('\n');

    await sendEmail(payload.userId, {
      to: emailAddress,
      subject: `⏰ Reminder: ${payload.title}`,
      body,
    });

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message ?? 'Unknown error' };
  }
}
