import { prisma } from './prisma';

export interface AuditParams {
  userId?: string;
  userEmail: string;
  role: string;
  action: string;
  resource: string;
  details: string;
  ipAddress?: string;
}

export async function recordAudit(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId ?? null,
        userEmail: params.userEmail,
        role: params.role,
        action: params.action,
        resource: params.resource,
        details: params.details,
        ipAddress: params.ipAddress ?? null
      }
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit log:', err);
  }
}
