export function Brand({ subtitle, name = 'EduCore' }: { subtitle?: string; name?: string }) {
  return (
    <span className="brand">
      <img className="brand-mark" src="/educore.svg" width="32" height="36" alt="" />
      <span className="min-w-0">
        <span className="brand-name">{name}</span>
        {subtitle && <span className="brand-subtitle">{subtitle}</span>}
      </span>
    </span>
  );
}
