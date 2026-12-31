import { Mail, Calendar, CheckSquare, Video, Bot, ArrowRight, Clock, FileText, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import StatCard from '../components/ui/StatCard';
import Card from '../components/ui/Card';
import { api } from '../lib/api';

function useDashboardStats() {
  const [pending, setPending] = useState<number | null>(null);
  const [activeReminders, setActiveReminders] = useState<number | null>(null);

  useEffect(() => {
    api.get<{ success: boolean; data: { pending: number } }>('/tasks/stats')
      .then(r => setPending(r.data.pending))
      .catch(() => {});

    api.get<{ success: boolean; data: Array<{ status: string }> }>('/reminders')
      .then(r => setActiveReminders(
        r.data.filter(rem => rem.status === 'pending' || rem.status === 'snoozed').length
      ))
      .catch(() => {});
  }, []);

  return { pending, activeReminders };
}

const quickActions = [
  { to: '/assistant', icon: Bot, label: 'Ask AI Assistant', sub: 'Chat, voice & document Q&A', gradient: 'linear-gradient(110deg, #3B82F6, #7C3AED)' },
  { to: '/emails', icon: Mail, label: 'Manage Emails', sub: 'Inbox, compose & prioritize', gradient: 'linear-gradient(110deg, #0EA5E9, #3B82F6)' },
  { to: '/calendar', icon: Calendar, label: 'View Calendar', sub: 'Schedule & upcoming events', gradient: 'linear-gradient(110deg, #7C3AED, #9333EA)' },
  { to: '/tasks', icon: CheckSquare, label: 'Manage Tasks', sub: 'Create & track your tasks', gradient: 'linear-gradient(110deg, #F97316, #EF4444)' },
];

const modules = [
  { to: '/meetings', icon: Video, label: 'Meetings', color: '#7C3AED', bg: '#F5F3FF' },
  { to: '/documents', icon: FileText, label: 'Documents', color: '#0EA5E9', bg: '#F0F9FF' },
  { to: '/reminders', icon: Bell, label: 'Reminders', color: '#22C55E', bg: '#F0FDF4' },
  { to: '/calendar', icon: Calendar, label: 'Calendar', color: '#F97316', bg: '#FFF7ED' },
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate() {
  return new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

export default function DashboardPage() {
  const { pending, activeReminders } = useDashboardStats();

  const stats = [
    {
      label: 'Total Emails',
      value: '—',
      icon: Mail,
      iconBg: '#EFF6FF',
      iconColor: '#3B82F6',
      description: 'Connect Gmail to sync',
    },
    {
      label: 'Upcoming Meetings',
      value: '—',
      icon: Video,
      iconBg: '#F5F3FF',
      iconColor: '#7C3AED',
      description: 'Connect Google Calendar',
    },
    {
      label: 'Pending Tasks',
      value: pending !== null ? String(pending) : '—',
      icon: CheckSquare,
      iconBg: '#FFF7ED',
      iconColor: '#F97316',
      description: pending === null ? 'Loading…' : pending === 0 ? 'No tasks created yet' : `${pending} task${pending !== 1 ? 's' : ''} pending`,
    },
    {
      label: 'Active Reminders',
      value: activeReminders !== null ? String(activeReminders) : '—',
      icon: Bell,
      iconBg: '#F0FDF4',
      iconColor: '#22C55E',
      description: activeReminders === null ? 'Loading…' : activeReminders === 0 ? 'No reminders set' : `${activeReminders} active`,
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">

      {/* Hero welcome */}
      <div
        className="relative rounded-2xl p-6 overflow-hidden"
        style={{ background: 'linear-gradient(120deg, #14264D, #20245A, #4C147A)' }}
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm font-medium mb-1" style={{ color: '#93C5FD' }}>{formatDate()}</p>
              <h2 className="text-2xl font-bold text-white mb-1">{getGreeting()} 👋</h2>
              <p className="text-sm" style={{ color: '#CBD5E1' }}>
                Welcome to your AI Executive Assistant. Connect your integrations to get started.
              </p>
            </div>
            <Link
              to="/assistant"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 hover:scale-105 flex-shrink-0"
              style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)' }}
            >
              <Bot size={16} />
              Ask AI Assistant
            </Link>
          </div>
        </div>
        {/* Decorative circles */}
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full opacity-10" style={{ background: '#7C3AED' }} />
        <div className="absolute -right-4 -bottom-8 w-32 h-32 rounded-full opacity-10" style={{ background: '#3B82F6' }} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      {/* Quick actions */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold" style={{ color: '#172033' }}>Quick Actions</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {quickActions.map(({ to, icon: Icon, label, sub, gradient }) => (
            <Link
              key={to}
              to={to}
              className="group relative rounded-2xl p-5 overflow-hidden transition-all hover:shadow-lg hover:-translate-y-0.5"
              style={{ background: gradient }}
            >
              <div className="flex items-start justify-between mb-8">
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white/20">
                  <Icon size={20} className="text-white" />
                </div>
                <ArrowRight size={16} className="text-white/60 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-sm font-bold text-white">{label}</p>
              <p className="text-xs mt-0.5 text-white/70">{sub}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Recent activity empty state */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold" style={{ color: '#172033' }}>Recent Activity</h3>
            <span
              className="text-xs font-medium px-2.5 py-1 rounded-full"
              style={{ background: '#EEF2FF', color: '#3B82F6' }}
            >
              Live
            </span>
          </div>
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div
              className="flex items-center justify-center w-12 h-12 rounded-xl mb-3"
              style={{ background: '#F5F7FB' }}
            >
              <Clock size={22} style={{ color: '#94A3B8' }} />
            </div>
            <p className="text-sm font-medium" style={{ color: '#172033' }}>No activity yet</p>
            <p className="text-xs mt-1 max-w-xs" style={{ color: '#94A3B8' }}>
              Activity will appear here once you connect your email, calendar and other integrations.
            </p>
          </div>
        </Card>

        {/* Module shortcuts */}
        <Card>
          <h3 className="text-sm font-bold mb-4" style={{ color: '#172033' }}>Modules</h3>
          <div className="space-y-2">
            {modules.map(({ to, icon: Icon, label, color, bg }) => (
              <Link
                key={to}
                to={to}
                className="flex items-center gap-3 px-3 py-3 rounded-xl transition-all hover:bg-[#F5F7FB] group"
              >
                <div
                  className="flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0"
                  style={{ background: bg }}
                >
                  <Icon size={17} style={{ color }} />
                </div>
                <span className="text-sm font-medium flex-1" style={{ color: '#172033' }}>{label}</span>
                <ArrowRight size={14} style={{ color: '#CBD5E1' }} className="group-hover:translate-x-0.5 transition-transform" />
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
