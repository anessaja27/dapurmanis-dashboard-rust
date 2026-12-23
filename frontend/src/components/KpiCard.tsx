import type { LucideIcon } from 'lucide-react';

export type KpiTone = 'burgundy' | 'amber' | 'olive' | 'plum' | 'slate';

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'burgundy',
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: KpiTone;
}) {
  return (
    <article className={`kpi-card kpi-${tone}`}>
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <span className="kpi-icon" aria-hidden="true">
          <Icon size={20} strokeWidth={1.9} />
        </span>
      </div>
      <div className="kpi-value">{value}</div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </article>
  );
}
