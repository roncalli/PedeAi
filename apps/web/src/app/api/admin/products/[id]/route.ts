import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/server-audit";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional(),
  priceCents: z.number().int().min(0).optional(),
  category: z.string().optional(),
  imageUrl: z.string().url().optional(),
  isActive: z.boolean().optional(),
});

async function canAccessProduct(productId: string, profileId: string, role: string) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return { supabase: null, allowed: false };
  const { data: product } = await supabase.from("products").select("id, store_id").eq("id", productId).maybeSingle();
  if (!product) return { supabase, allowed: false };
  if (isAdminRole(role)) return { supabase, allowed: true };
  const { data: store } = await supabase.from("stores").select("id").eq("id", product.store_id).eq("owner_profile_id", profileId).maybeSingle();
  return { supabase, allowed: Boolean(store) && isMerchantRole(role) };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, allowed } = await canAccessProduct(id, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const payload = updateSchema.parse(await request.json());
  const { data, error } = await supabase
    .from("products")
    .update({
      name: payload.name,
      description: payload.description,
      price_cents: payload.priceCents,
      category: payload.category,
      image_url: payload.imageUrl,
      is_active: payload.isActive,
    })
    .eq("id", id)
    .select("id, store_id, name, description, price_cents, category, image_url, is_active")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (payload.isActive !== undefined) {
    await recordAdminAudit({
      actorProfileId: auth.profile.id,
      action: payload.isActive ? "product_activated" : "product_deactivated",
      entityType: "product",
      entityId: id,
    });
  }

  return NextResponse.json({ product: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, allowed } = await canAccessProduct(id, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await recordAdminAudit({
    actorProfileId: auth.profile.id,
    action: "product_deleted",
    entityType: "product",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
