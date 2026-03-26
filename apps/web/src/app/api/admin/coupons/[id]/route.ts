import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/server-audit";

const updateSchema = z.object({
  code: z.string().min(3).optional(),
  scope: z.enum(["store", "platform"]).optional(),
  type: z.enum(["fixed", "percent"]).optional(),
  value: z.number().min(0).optional(),
  minimumOrderCents: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
});

async function canAccessCoupon(couponId: string, profileId: string, role: string) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return { supabase: null, coupon: null, allowed: false };
  const { data: coupon } = await supabase.from("coupons").select("id, store_id, scope").eq("id", couponId).maybeSingle();
  if (!coupon) return { supabase, coupon: null, allowed: false };
  if (isAdminRole(role)) return { supabase, coupon, allowed: true };
  if (!coupon.store_id) return { supabase, coupon, allowed: false };
  const { data: store } = await supabase.from("stores").select("id").eq("id", coupon.store_id).eq("owner_profile_id", profileId).maybeSingle();
  return { supabase, coupon, allowed: Boolean(store) && isMerchantRole(role) };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, allowed } = await canAccessCoupon(id, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const payload = updateSchema.parse(await request.json());

  const { data, error } = await supabase
    .from("coupons")
    .update({
      code: payload.code?.toUpperCase(),
      scope: payload.scope,
      type: payload.type,
      value: payload.value,
      minimum_order_cents: payload.minimumOrderCents,
      active: payload.active,
    })
    .eq("id", id)
    .select("id, code, scope, type, value, minimum_order_cents, store_id, active")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await recordAdminAudit({
    actorProfileId: auth.profile.id,
    action: "coupon_updated",
    entityType: "coupon",
    entityId: id,
    metadata: payload,
  });

  return NextResponse.json({ coupon: data });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, allowed } = await canAccessCoupon(id, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await recordAdminAudit({
    actorProfileId: auth.profile.id,
    action: "coupon_deleted",
    entityType: "coupon",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
