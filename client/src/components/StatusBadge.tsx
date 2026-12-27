import { AlertTriangle, CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import type { ApplicationStatus } from '../types/contract';

export const STATUS: Record<ApplicationStatus, { label: string; tone: string; Icon: typeof Clock }> = {
  SUBMITTED: { label: 'Submitted', tone: 'info', Icon: Clock },
  CORRECTION_REQUESTED: { label: 'Correction requested', tone: 'wait', Icon: AlertTriangle },
  RESUBMITTED: { label: 'Resubmitted', tone: 'info', Icon: RefreshCw },
  APPROVED: { label: 'Approved', tone: 'good', Icon: CheckCircle2 },
  REJECTED: { label: 'Rejected', tone: 'bad', Icon: XCircle },
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { label, tone, Icon } = STATUS[status];
  return <span className={`status status-${tone}`}><Icon size={15} aria-hidden="true" />{label}</span>;
}
