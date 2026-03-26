import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/server-audit";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  slug: z.string().min(2).optional(),
  description: z.string().optional(),
  neighborhood: z.string().optional(),
  phone: z.string().optional(),
  logoUrl: z.string().url().optional(),
  status: z.enum(["draft", "active", "inactive"]).optional(),
});

async function ensureStoreAccess(storeId: string, profileId: string, role: string) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return { supabase: null, allowed: false };
  if (isAdminRole(role)) return { supabase, allowed: true };
  const { data } = await supabase.from("stores").select("id").eq("id", storeId).eq("owner_profile_id", profileId).maybeSingle();
  return { supabase, allowed: Boolean(data) && isMerchantRole(role) };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, allowed } = await ensureStoreAccess(id, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const payload = updateSchema.parse(await request.json());
  const { data, error } = await supabase
    .from("stores")
    .update({
      name: payload.name,
      slug: payload.slug,
      description: payload.description,
      neighborhood: payload.neighborhood,
      phone: payload.phone,
      logo_url: payload.logoUrl,
      status: payload.status,
    })
    .eq("id", id)
    .select("id, name, slug, description, neighborhood, phone, logo_url, owner_profile_id, status")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (payload.status) {
    await recordAdminAudit({
      actorProfileId: auth.profile.id,
      action: "store_status_changed",
      entityType: "store",
      entityId: id,
      metadata: { status: payload.status },
    });
  }

  return NextResponse.json({ store: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, allowed } = await ensureStoreAccess(id, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { error } = await supabase.from("stores").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
