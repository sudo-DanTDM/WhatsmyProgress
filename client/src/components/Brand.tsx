export function Brand({ subtitle, name = 'EduCore' }: { subtitle?: string; name?: string }) {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></span>
      <span className="min-w-0">
        <span className="brand-name">{name}</span>
        {subtitle && <span className="brand-subtitle">{subtitle}</span>}
      </span>
    </span>
  );
}
