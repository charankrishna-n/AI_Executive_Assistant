import { useEffect, useRef } from 'react';
import { Bell, Check, CheckCheck, Clock, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { AppNotification } from '../../hooks/useNotifications';

interface Props {
  notifications: AppNotification[];
  loading: boolean;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClose: () => void;
}

function formatTime(dt: string): string {
  const d = new Date(dt);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1)  return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24)  return `${diffHrs}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function NotificationDropdown({ notifications, loading, onMarkRead, onMarkAllRead, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  const handleNotificationClick = (n: AppNotification) => {
    onMarkRead(n.id);
    navigate('/reminders');
    onClose();
  };

  return (
    <div
      ref={ref}
      className="absolute right-0 top-12 z-50 w-80 rounded-2xl shadow-xl overflow-hidden"
      style={{ background: '#fff', border: '1px solid #E2E8F0' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid #F1F5F9' }}>
        <div className="flex items-center gap-2">
          <Bell size={15} style={{ color: '#172033' }} />
          <span className="text-sm font-bold" style={{ color: '#172033' }}>Notifications</span>
          {notifications.length > 0 && (
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full"
              style={{ background: '#EEF2FF', color: '#3B82F6' }}>
              {notifications.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {notifications.length > 0 && (
            <button
              onClick={onMarkAllRead}
              className="flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg hover:bg-slate-50 transition-colors"
              style={{ color: '#3B82F6' }}
              title="Mark all as read"
            >
              <CheckCheck size={13} /> All read
            </button>
          )}
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100">
            <X size={14} style={{ color: '#94A3B8' }} />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="max-h-96 overflow-y-auto">
        {loading && notifications.length === 0 ? (
          <div className="flex items-center justify-center py-10 gap-2">
            <div className="w-4 h-4 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
            <span className="text-xs" style={{ color: '#94A3B8' }}>Loading…</span>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: '#F5F7FB' }}>
              <Bell size={18} style={{ color: '#CBD5E1' }} />
            </div>
            <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>No new notifications</p>
          </div>
        ) : (
          <div>
            {notifications.map(n => (
              <div
                key={n.id}
                onClick={() => handleNotificationClick(n)}
                className="group flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-slate-50"
                style={{ borderBottom: '1px solid #F8FAFF' }}
              >
                {/* Unread dot */}
                <div className="mt-1.5 w-2 h-2 rounded-full flex-shrink-0"
                  style={{ background: '#3B82F6' }} />

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold leading-snug" style={{ color: '#172033' }}>
                    {n.title}
                  </p>
                  {n.body && (
                    <p className="text-xs mt-0.5 line-clamp-2" style={{ color: '#64748B' }}>{n.body}</p>
                  )}
                  <div className="flex items-center gap-1 mt-1">
                    <Clock size={10} style={{ color: '#94A3B8' }} />
                    <span className="text-xs" style={{ color: '#94A3B8' }}>
                      {formatTime(n.scheduled_for)}
                    </span>
                  </div>
                </div>

                {/* Mark read button */}
                <button
                  onClick={e => { e.stopPropagation(); onMarkRead(n.id); }}
                  className="flex-shrink-0 p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-green-50"
                  title="Mark as read"
                >
                  <Check size={13} style={{ color: '#10B981' }} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {notifications.length > 0 && (
        <div className="px-4 py-2.5" style={{ borderTop: '1px solid #F1F5F9' }}>
          <button
            onClick={() => { navigate('/reminders'); onClose(); }}
            className="w-full text-xs font-semibold py-1.5 rounded-lg transition-colors hover:bg-slate-50"
            style={{ color: '#3B82F6' }}
          >
            View all reminders →
          </button>
        </div>
      )}
    </div>
  );
}
