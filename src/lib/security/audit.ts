import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface AuditLogInput {
  gymId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

/** Write an immutable audit log entry via the server-only admin client. */
export async function writeAuditLog(input: AuditLogInput): Promise<void> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return;
  }

  try {
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      gym_id: input.gymId ?? null,
      actor_id: input.actorId ?? null,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      metadata: input.metadata ?? {},
    });
  } catch {
    // Audit logging must not crash user-facing flows if telemetry is temporarily unavailable.
  }
}
