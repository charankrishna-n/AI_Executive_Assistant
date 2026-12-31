import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { NotificationsProvider } from '../../context/NotificationsContext';

const pageTitles: Record<string, string> = {
  '/': 'Overview',
  '/assistant': 'AI Assistant',
  '/emails': 'Emails',
  '/calendar': 'Calendar',
  '/meetings': 'Meetings',
  '/documents': 'Documents',
  '/tasks': 'Tasks',
  '/reminders': 'Reminders',
  '/settings': 'Settings',
  '/settings/notifications': 'Notification Settings',
  '/help': 'Help & Support',
  '/profile': 'Profile',
};

export default function AppLayout() {
  const { pathname } = useLocation();
  const title = pageTitles[pathname] ?? 'AI Executive Assistant';
  const [collapsed, setCollapsed] = useState(false);

  return (
    <NotificationsProvider>
      <div className="flex h-screen overflow-hidden" style={{ background: '#F5F7FB' }}>
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
        <div className="flex flex-col flex-1 overflow-hidden min-w-0">
          <Topbar title={title} />
          <main className="flex-1 overflow-y-auto p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </NotificationsProvider>
  );
}
