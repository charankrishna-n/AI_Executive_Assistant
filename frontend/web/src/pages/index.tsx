import { Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import PlaceholderPage from '../components/ui/PlaceholderPage';
import Card from '../components/ui/Card';
export function SettingsPage() {
  const sections = [
    { label: 'Notifications', description: 'Configure how and when you receive alerts', href: '/settings/notifications' },
    { label: 'Account', description: 'Manage your profile and account details', href: null },
    { label: 'Integrations', description: 'Connect Gmail, Google Calendar and other services', href: null },
    { label: 'AI Preferences', description: 'Customize AI assistant behaviour and responses', href: null },
    { label: 'Security', description: 'Password, two-factor authentication and sessions', href: null },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h2 className="text-lg font-bold" style={{ color: '#172033' }}>Settings</h2>
        <p className="text-sm" style={{ color: '#64748B' }}>Configure your assistant and integrations</p>
      </div>
      <div className="space-y-3">
        {sections.map(({ label, description, href }) => (
          <Card key={label} padding="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold" style={{ color: '#172033' }}>{label}</p>
                <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{description}</p>
              </div>
              {href ? (
                <Link
                  to={href}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all hover:opacity-80"
                  style={{ background: '#EEF2FF', color: '#3B82F6' }}
                >
                  Configure
                </Link>
              ) : (
                <button
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all hover:opacity-80"
                  style={{ background: '#EEF2FF', color: '#3B82F6' }}
                >
                  Configure
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>
      <Card>
        <PlaceholderPage
          icon={Settings}
          title="Settings coming soon"
          description="Full settings configuration will be available in Phase 3 alongside authentication."
        />
      </Card>
    </div>
  );
}
