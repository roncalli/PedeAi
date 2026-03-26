import { createServerSupabaseAdminClient } from "./supabase";

export async function recordAdminAudit(input: {
  actorProfileId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return;

  await supabase.from("admin_audit_logs").insert({
    actor_profile_id: input.actorProfileId,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId,
    metadata: input.metadata ?? {},
  });
}
