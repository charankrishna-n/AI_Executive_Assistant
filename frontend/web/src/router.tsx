import { createBrowserRouter } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './pages/DashboardPage';
import AssistantPage from './pages/assistant/AssistantPage';
import EmailsPage from './pages/emails/EmailsPage';
import CalendarPage from './pages/calendar/CalendarPage';
import MeetingsPage from './pages/meetings/MeetingsPage';
import DocumentsPage from './pages/documents/DocumentsPage';
import TasksPage from './pages/tasks/TasksPage';
import RemindersPage from './pages/reminders/RemindersPage';
import { SettingsPage } from './pages/index.tsx';
import NotificationSettingsPage from './pages/settings/NotificationSettingsPage';
import PlaceholderPage from './components/ui/PlaceholderPage';
import { User, HelpCircle } from 'lucide-react';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'assistant', element: <AssistantPage /> },
      { path: 'emails', element: <EmailsPage /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'meetings', element: <MeetingsPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      { path: 'tasks', element: <TasksPage /> },
      { path: 'reminders', element: <RemindersPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/notifications', element: <NotificationSettingsPage /> },
      {
        path: 'profile',
        element: <PlaceholderPage icon={User} title="Profile" description="Manage your account details, avatar and preferences." />,
      },
      {
        path: 'help',
        element: <PlaceholderPage icon={HelpCircle} title="Help & Support" description="Documentation, FAQs and support resources for AI Executive Assistant." />,
      },
    ],
  },
]);
