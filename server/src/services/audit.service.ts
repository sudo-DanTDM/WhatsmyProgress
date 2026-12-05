import type { Transaction } from 'firebase-admin/firestore';
import { db } from '../config/firebase';
import type { UserRole } from '../types/contract';

export interface AuditLogInput {
  action: string;
  schoolId: string | null;
  actorId: string;
  actorRole: UserRole;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}

export interface AuditLogRecord extends AuditLogInput {
  id: string;
  createdAt: string;
}

function buildAuditEntry(id: string, input: AuditLogInput, timestamp?: string): AuditLogRecord {
  return {
    id,
    action: input.action,
    schoolId: input.schoolId,
    actorId: input.actorId,
    actorRole: input.actorRole,
    targetType: input.targetType,
    targetId: input.targetId,
    ...(input.details !== undefined ? { details: input.details } : {}),
    createdAt: timestamp ?? new Date().toISOString(),
  };
}

/**
 * Writes an append-only audit record directly to `auditLogs`.
 */
export async function recordAuditLog(input: AuditLogInput): Promise<AuditLogRecord> {
  const ref = db.collection('auditLogs').doc();
  const entry = buildAuditEntry(ref.id, input);
  await ref.set(entry);
  return entry;
}

/**
 * Queues an append-only audit record inside an active Firestore transaction.
 */
export function appendAuditLogInTransaction(
  tx: Transaction,
  input: AuditLogInput,
  timestamp?: string
): AuditLogRecord {
  const ref = db.collection('auditLogs').doc();
  const entry = buildAuditEntry(ref.id, input, timestamp);
  tx.set(ref, entry);
  return entry;
}
