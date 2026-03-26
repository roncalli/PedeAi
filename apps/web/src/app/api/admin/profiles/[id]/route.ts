import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/server-audit";

const payloadSchema = z.object({
  role: z.enum(["customer", "merchant", "admin", "courier"]),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  const { id } = await params;
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(auth.profile.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const payload = payloadSchema.parse(await request.json());
  const { data, error } = await supabase
    .from("profiles")
    .update({ role: payload.role })
    .eq("id", id)
    .select("id, full_name, email, role, created_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await recordAdminAudit({
    actorProfileId: auth.profile.id,
    action: "profile_role_changed",
    entityType: "profile",
    entityId: id,
    metadata: { role: payload.role },
  });

  return NextResponse.json({ profile: data });
}
