import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  description?: string;
}

export default function StatCard({ label, value, icon: Icon, iconBg, iconColor, description }: StatCardProps) {
  return (
    <div
      className="bg-white rounded-2xl p-5 flex items-start gap-4 transition-all hover:shadow-md hover:-translate-y-0.5"
      style={{ border: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
    >
      <div
        className="flex items-center justify-center w-11 h-11 rounded-xl flex-shrink-0"
        style={{ background: iconBg }}
      >
        <Icon size={20} style={{ color: iconColor }} />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold" style={{ color: '#172033' }}>{value}</p>
        <p className="text-sm font-medium mt-0.5" style={{ color: '#172033' }}>{label}</p>
        {description && (
          <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{description}</p>
        )}
      </div>
    </div>
  );
}
