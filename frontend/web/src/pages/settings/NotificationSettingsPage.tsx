import { useState, useEffect, useCallback } from 'react';
import { Bell, Monitor, Mail, Smartphone, Moon, RefreshCw, Check, AlertCircle } from 'lucide-react';
import Card from '../../components/ui/Card';
import { api } from '../../lib/api';
import { useBrowserPush } from '../../hooks/useBrowserPush';

interface Preferences {
  inapp_enabled: boolean;
  browser_enabled: boolean;
  email_enabled: boolean;
  mobile_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  timezone: string;
}

const TIMEZONES = [
  'UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Toronto', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Athens',
  'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney',
];

function Toggle({ enabled, onChange, disabled }: { enabled: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      onClick={() => !disabled && onChange(!enabled)}
      disabled={disabled}
      className="relative inline-flex w-11 h-6 rounded-full transition-colors duration-200 flex-shrink-0 disabled:opacity-40"
      style={{ background: enabled ? '#3B82F6' : '#E2E8F0' }}
    >
      <span
        className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200"
        style={{ transform: enabled ? 'translateX(20px)' : 'translateX(0)' }}
      />
    </button>
  );
}

export default function NotificationSettingsPage() {
  const [prefs, setPrefs] = useState<Preferences>({
    inapp_enabled: true, browser_enabled: false, email_enabled: false,
    mobile_enabled: false, quiet_hours_start: null, quiet_hours_end: null, timezone: 'UTC',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const { permission, subscribed, loading: pushLoading, error: pushError, subscribe, unsubscribe } = useBrowserPush();

  const loadPrefs = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await api.get<{ success: boolean; data: Preferences }>('/notifications/preferences');
      setPrefs(res.data);
    } catch (e: any) {
      setFetchError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPrefs(); }, [loadPrefs]);

  const save = async (updated: Preferences) => {
    setSaving(true);
    setSaved(false);
    try {
      await api.patch('/notifications/preferences', updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { /* ignore */ } finally {
      setSaving(false);
    }
  };

  const update = (key: keyof Preferences, value: unknown) => {
    const updated = { ...prefs, [key]: value } as Preferences;
    setPrefs(updated);
    save(updated);
  };

  const handleBrowserToggle = async (enable: boolean) => {
    if (enable) {
      await subscribe();
      update('browser_enabled', true);
    } else {
      await unsubscribe();
      update('browser_enabled', false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 gap-2">
        <RefreshCw size={16} className="animate-spin" style={{ color: '#3B82F6' }} />
        <span className="text-sm" style={{ color: '#64748B' }}>Loading preferences…</span>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Notification Settings</h2>
          <p className="text-sm" style={{ color: '#64748B' }}>Control how and when you receive notifications</p>
        </div>
        {saved && (
          <span className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
            style={{ background: '#F0FDF4', color: '#10B981', border: '1px solid #BBF7D0' }}>
            <Check size={12} /> Saved
          </span>
        )}
        {saving && (
          <RefreshCw size={14} className="animate-spin" style={{ color: '#94A3B8' }} />
        )}
      </div>

      {fetchError && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl"
          style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
          <AlertCircle size={14} style={{ color: '#EF4444' }} />
          <span className="text-sm" style={{ color: '#EF4444' }}>{fetchError}</span>
        </div>
      )}

      {/* Channels */}
      <Card>
        <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: '#94A3B8' }}>
          Notification Channels
        </p>
        <div className="space-y-4">

          {/* In-app */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: '#EEF2FF' }}>
                <Bell size={16} style={{ color: '#3B82F6' }} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: '#172033' }}>In-App Notifications</p>
                <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>
                  Bell icon in the top bar. Always available when the app is open.
                </p>
              </div>
            </div>
            <Toggle enabled={prefs.inapp_enabled} onChange={v => update('inapp_enabled', v)} />
          </div>

          <div style={{ borderTop: '1px solid #F1F5F9' }} />

          {/* Browser */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: '#F0FDF4' }}>
                <Monitor size={16} style={{ color: '#10B981' }} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: '#172033' }}>Browser Notifications</p>
                <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>
                  Desktop notifications when the browser is open.
                  {permission === 'denied' && (
                    <span className="ml-1 font-semibold" style={{ color: '#EF4444' }}>
                      Permission denied — enable in browser settings.
                    </span>
                  )}
                  {permission === 'unsupported' && (
                    <span className="ml-1 font-semibold" style={{ color: '#F59E0B' }}>
                      Not supported in this browser.
                    </span>
                  )}
                </p>
                {pushError && (
                  <p className="text-xs mt-1" style={{ color: '#EF4444' }}>{pushError}</p>
                )}
                {subscribed && (
                  <p className="text-xs mt-1 font-semibold" style={{ color: '#10B981' }}>
                    ✓ This browser is subscribed
                  </p>
                )}
              </div>
            </div>
            <Toggle
              enabled={prefs.browser_enabled && subscribed}
              onChange={handleBrowserToggle}
              disabled={pushLoading || permission === 'denied' || permission === 'unsupported'}
            />
          </div>

          <div style={{ borderTop: '1px solid #F1F5F9' }} />

          {/* Email */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: '#FFF7ED' }}>
                <Mail size={16} style={{ color: '#F97316' }} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: '#172033' }}>Email Notifications</p>
                <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>
                  Sends reminder emails to your connected Gmail address. Requires Gmail to be connected.
                </p>
              </div>
            </div>
            <Toggle enabled={prefs.email_enabled} onChange={v => update('email_enabled', v)} />
          </div>

          <div style={{ borderTop: '1px solid #F1F5F9' }} />

          {/* Mobile */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: '#F5F3FF' }}>
                <Smartphone size={16} style={{ color: '#7C3AED' }} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: '#172033' }}>Mobile Push Notifications</p>
                <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>
                  Push notifications to the mobile app. Requires the mobile app to be installed and logged in.
                </p>
                <span className="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: '#F1F5F9', color: '#94A3B8' }}>
                  Coming soon
                </span>
              </div>
            </div>
            <Toggle enabled={false} onChange={() => {}} disabled />
          </div>
        </div>
      </Card>

      {/* Quiet Hours */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <Moon size={15} style={{ color: '#7C3AED' }} />
          <p className="text-sm font-bold" style={{ color: '#172033' }}>Quiet Hours</p>
        </div>
        <p className="text-xs mb-4" style={{ color: '#94A3B8' }}>
          Browser and email notifications are suppressed during quiet hours. In-app notifications are always delivered.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Start</label>
            <input
              type="time"
              value={prefs.quiet_hours_start ?? ''}
              onChange={e => update('quiet_hours_start', e.target.value || null)}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }}
            />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>End</label>
            <input
              type="time"
              value={prefs.quiet_hours_end ?? ''}
              onChange={e => update('quiet_hours_end', e.target.value || null)}
              className="w-full px-3 py-2 rounded-xl text-sm outline-none"
              style={{ border: '1px solid #E2E8F0', color: '#172033' }}
            />
          </div>
        </div>
        <div className="mt-4">
          <label className="text-xs font-semibold block mb-1" style={{ color: '#64748B' }}>Timezone</label>
          <select
            value={prefs.timezone}
            onChange={e => update('timezone', e.target.value)}
            className="w-full px-3 py-2 rounded-xl text-sm outline-none"
            style={{ border: '1px solid #E2E8F0', color: '#172033', background: '#fff' }}
          >
            {TIMEZONES.map(tz => (
              <option key={tz} value={tz}>{tz}</option>
            ))}
          </select>
        </div>
      </Card>
    </div>
  );
}
