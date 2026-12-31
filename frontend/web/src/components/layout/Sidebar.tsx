import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Bot, Mail, Calendar, Video,
  FileText, CheckSquare, Bell, Settings, HelpCircle,
  LogOut, ChevronLeft, ChevronRight, Zap, User,
} from 'lucide-react';

const mainNav = [
  { to: '/', icon: LayoutDashboard, label: 'Overview' },
  { to: '/assistant', icon: Bot, label: 'AI Assistant' },
  { to: '/emails', icon: Mail, label: 'Emails' },
  { to: '/calendar', icon: Calendar, label: 'Calendar' },
  { to: '/meetings', icon: Video, label: 'Meetings' },
  { to: '/documents', icon: FileText, label: 'Documents' },
  { to: '/tasks', icon: CheckSquare, label: 'Tasks' },
  { to: '/reminders', icon: Bell, label: 'Reminders' },
];

const bottomNav = [
  { to: '/settings', icon: Settings, label: 'Settings' },
  { to: '/help', icon: HelpCircle, label: 'Help & Support' },
  { to: '/profile', icon: User, label: 'Profile' },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const w = collapsed ? 'w-[68px]' : 'w-64';

  return (
    <aside
      className={`relative flex flex-col ${w} min-h-screen transition-all duration-300 ease-in-out flex-shrink-0`}
      style={{ background: 'linear-gradient(180deg, #111B3C 0%, #172554 100%)' }}
    >
      {/* Toggle button */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-20 z-10 flex items-center justify-center w-6 h-6 rounded-full bg-white border border-[#E2E8F0] shadow-md text-[#64748B] hover:text-[#3B82F6] transition-colors"
        aria-label="Toggle sidebar"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>

      {/* Logo */}
      <div
        className="flex items-center gap-3 px-4 py-5 flex-shrink-0"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div
          className="flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0"
          style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
        >
          <Zap size={17} className="text-white" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="text-sm font-700 text-white leading-tight whitespace-nowrap font-bold">AI Executive</p>
            <p className="text-[11px] leading-tight whitespace-nowrap" style={{ color: '#94A3B8' }}>Assistant</p>
          </div>
        )}
      </div>

      {/* Main nav */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
        {!collapsed && (
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest" style={{ color: '#475569' }}>
            Main Menu
          </p>
        )}
        {mainNav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group ${
                isActive
                  ? 'text-white shadow-lg'
                  : 'text-[#94A3B8] hover:text-white hover:bg-white/8'
              } ${collapsed ? 'justify-center' : ''}`
            }
            style={({ isActive }) =>
              isActive
                ? { background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }
                : {}
            }
            title={collapsed ? label : undefined}
          >
            <Icon size={18} className="flex-shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Bottom nav */}
      <div
        className="px-2 py-3 space-y-0.5 flex-shrink-0"
        style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}
      >
        {bottomNav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                isActive ? 'text-white bg-white/10' : 'text-[#94A3B8] hover:text-white hover:bg-white/8'
              } ${collapsed ? 'justify-center' : ''}`
            }
            title={collapsed ? label : undefined}
          >
            <Icon size={17} className="flex-shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}

        {/* Logout */}
        <button
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10 transition-all duration-150 ${collapsed ? 'justify-center' : ''}`}
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut size={17} className="flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>

        {/* User chip */}
        {!collapsed && (
          <div
            className="flex items-center gap-3 px-3 py-3 mt-2 rounded-xl"
            style={{ background: 'rgba(255,255,255,0.06)' }}
          >
            <div
              className="flex items-center justify-center w-8 h-8 rounded-full text-white text-xs font-bold flex-shrink-0"
              style={{ background: 'linear-gradient(110deg, #3B82F6, #7C3AED)' }}
            >
              U
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-white truncate">User</p>
              <p className="text-[11px] truncate" style={{ color: '#64748B' }}>user@example.com</p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
