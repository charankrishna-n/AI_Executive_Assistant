import { useState } from 'react';
import { Bell, Search, Mic, Plus, ChevronDown } from 'lucide-react';
import { useNotificationsContext } from '../../context/NotificationsContext';
import NotificationDropdown from '../notifications/NotificationDropdown';

interface TopbarProps {
  title: string;
}

export default function Topbar({ title }: TopbarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const { notifications, unreadCount, loading, markRead, markAllRead } = useNotificationsContext();

  return (
    <header className="flex items-center justify-between px-6 py-3.5 bg-white flex-shrink-0" style={{ borderBottom: '1px solid #E2E8F0' }}>
      {/* Left: title */}
      <div>
        <h1 className="text-lg font-bold" style={{ color: '#172033' }}>{title}</h1>
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-2.5">
        {/* Search */}
        <div
          className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl w-56 lg:w-72"
          style={{ background: '#F5F7FB', border: '1px solid #E2E8F0' }}
        >
          <Search size={14} style={{ color: '#94A3B8' }} />
          <input
            type="text"
            placeholder="Search anything..."
            className="bg-transparent text-sm outline-none w-full"
            style={{ color: '#172033' }}
          />
        </div>

        {/* Voice */}
        <button
          className="flex items-center justify-center w-9 h-9 rounded-xl transition-all hover:scale-105"
          style={{ background: '#F5F7FB', border: '1px solid #E2E8F0', color: '#64748B' }}
          title="Voice input"
        >
          <Mic size={15} />
        </button>

        {/* Quick action */}
        <button
          className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 hover:scale-105"
          style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
        >
          <Plus size={15} />
          <span>New</span>
        </button>

        {/* Notifications bell */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(v => !v)}
            className="relative flex items-center justify-center w-9 h-9 rounded-xl transition-all hover:scale-105"
            style={{
              background: dropdownOpen ? '#EEF2FF' : '#F5F7FB',
              border: `1px solid ${dropdownOpen ? '#C7D2FE' : '#E2E8F0'}`,
              color: dropdownOpen ? '#3B82F6' : '#64748B',
            }}
            title="Notifications"
          >
            <Bell size={15} />
            {unreadCount > 0 && (
              <span
                className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] rounded-full text-white border-2 border-white"
                style={{ background: '#EF4444', fontSize: '10px', fontWeight: 700, padding: '0 3px' }}
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {dropdownOpen && (
            <NotificationDropdown
              notifications={notifications}
              loading={loading}
              onMarkRead={markRead}
              onMarkAllRead={markAllRead}
              onClose={() => setDropdownOpen(false)}
            />
          )}
        </div>

        {/* Avatar */}
        <button className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-xl transition-all hover:bg-[#F5F7FB]">
          <div
            className="flex items-center justify-center w-8 h-8 rounded-full text-white text-xs font-bold"
            style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
          >
            U
          </div>
          <ChevronDown size={13} style={{ color: '#94A3B8' }} />
        </button>
      </div>
    </header>
  );
}
