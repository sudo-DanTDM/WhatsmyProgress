import { AlertTriangle, CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import type { ApplicationStatus } from '../types/contract';

interface StatusBadgeProps {
  status: ApplicationStatus;
}

const STATUS_MAP: Record<
  ApplicationStatus,
  { label: string; className: string; Icon: typeof Clock }
> = {
  SUBMITTED: {
    label: 'Submitted',
    className: 'bg-sky-50 text-sky-700 border-sky-200',
    Icon: Clock,
  },
  CORRECTION_REQUESTED: {
    label: 'Correction Requested',
    className: 'bg-warning-soft text-warning border-warning',
    Icon: AlertTriangle,
  },
  RESUBMITTED: {
    label: 'Resubmitted',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Icon: RefreshCw,
  },
  APPROVED: {
    label: 'Approved',
    className: 'bg-success-soft text-success border-success',
    Icon: CheckCircle2,
  },
  REJECTED: {
    label: 'Rejected',
    className: 'bg-danger-soft text-danger border-danger',
    Icon: XCircle,
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_MAP[status];
  const Icon = config.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm font-semibold leading-tight ${config.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
