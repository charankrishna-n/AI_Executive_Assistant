import type { LucideIcon } from 'lucide-react';

interface PlaceholderPageProps {
  icon: LucideIcon;
  title: string;
  description: string;
  comingSoon?: boolean;
}

export default function PlaceholderPage({ icon: Icon, title, description, comingSoon = true }: PlaceholderPageProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div
        className="flex items-center justify-center w-20 h-20 rounded-2xl mb-6"
        style={{ background: 'linear-gradient(135deg, #EEF2FF, #E0E7FF)' }}
      >
        <Icon size={32} style={{ color: '#3B82F6' }} />
      </div>
      <h2 className="text-2xl font-bold mb-2" style={{ color: '#172033' }}>{title}</h2>
      <p className="text-sm max-w-sm leading-relaxed mb-6" style={{ color: '#64748B' }}>{description}</p>
      {comingSoon && (
        <span
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold"
          style={{ background: '#EEF2FF', color: '#3B82F6', border: '1px solid #C7D2FE' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          Coming in next phase
        </span>
      )}
    </div>
  );
}
