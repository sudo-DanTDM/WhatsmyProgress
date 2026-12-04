import { BookOpen } from 'lucide-react';

export function Brand({ subtitle, name = 'EduCore' }: { subtitle?: string; name?: string }) {
  return (
    <span className="brand">
      <span className="brand-mark"><BookOpen size={21} strokeWidth={1.8} aria-hidden="true" /></span>
      <span className="min-w-0">
        <span className="brand-name">{name}</span>
        {subtitle && <span className="brand-subtitle">{subtitle}</span>}
      </span>
    </span>
  );
}
