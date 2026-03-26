import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";

const couponSchema = z.object({
  code: z.string().min(3),
  scope: z.enum(["store", "platform"]),
  type: z.enum(["fixed", "percent"]),
  value: z.number().min(0),
  minimumOrderCents: z.number().int().min(0),
  storeId: z.string().uuid().nullable().optional(),
});

async function canAccessStore(storeId: string | null | undefined, profileId: string, role: string) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return { supabase: null, allowed: false };
  if (isAdminRole(role)) return { supabase, allowed: true };
  if (!storeId) return { supabase, allowed: false };
  const { data } = await supabase.from("stores").select("id").eq("id", storeId).eq("owner_profile_id", profileId).maybeSingle();
  return { supabase, allowed: Boolean(data) && isMerchantRole(role) };
}

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(auth.profile.role) && !isMerchantRole(auth.profile.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId");
  let query = supabase
    .from("coupons")
    .select("id, code, scope, type, value, minimum_order_cents, store_id, active")
    .order("created_at", { ascending: false });
  if (storeId) query = query.eq("store_id", storeId);
  if (isMerchantRole(auth.profile.role) && !isAdminRole(auth.profile.role)) {
    const { data: ownedStores } = await supabase.from("stores").select("id").eq("owner_profile_id", auth.profile.id);
    const ownedIds = (ownedStores ?? []).map((store) => store.id);
    if (!ownedIds.length) return NextResponse.json({ coupons: [] });
    query = query.in("store_id", ownedIds);
  }
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ coupons: data });
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const payload = couponSchema.parse(await request.json());
  const { supabase, allowed } = await canAccessStore(payload.storeId ?? null, auth.profile.id, auth.profile.role);
  if (!supabase || (!allowed && !(isAdminRole(auth.profile.role) && payload.scope === "platform"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("coupons")
    .insert({
      code: payload.code.toUpperCase(),
      scope: payload.scope,
      type: payload.type,
      value: payload.value,
      minimum_order_cents: payload.minimumOrderCents,
      store_id: payload.scope === "store" ? payload.storeId ?? null : null,
      active: true,
    })
    .select("id, code, scope, type, value, minimum_order_cents, store_id, active")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ coupon: data });
}
