import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";

const feeSchema = z.object({
  storeId: z.string().uuid(),
  commissionPercent: z.number().min(0).max(100).nullable(),
  flatFeeCents: z.number().int().min(0).nullable(),
  logisticsPricingMode: z.enum(["neighborhood", "distance_km"]),
  baseDeliveryFeeCents: z.number().int().min(0),
  pricePerKmCents: z.number().int().min(0).nullable(),
});

async function canAccessStore(storeId: string, profileId: string, role: string) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return { supabase: null, allowed: false };
  if (isAdminRole(role)) return { supabase, allowed: true };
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
    .from("store_fee_configurations")
    .select("store_id, commission_percent, flat_fee_cents, logistics_pricing_mode, base_delivery_fee_cents, price_per_km_cents");
  if (storeId) query = query.eq("store_id", storeId);
  if (isMerchantRole(auth.profile.role) && !isAdminRole(auth.profile.role)) {
    const { data: ownedStores } = await supabase.from("stores").select("id").eq("owner_profile_id", auth.profile.id);
    const ownedIds = (ownedStores ?? []).map((store) => store.id);
    if (!ownedIds.length) return NextResponse.json({ fees: [] });
    query = query.in("store_id", ownedIds);
  }
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ fees: data });
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const payload = feeSchema.parse(await request.json());
  const { supabase, allowed } = await canAccessStore(payload.storeId, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { data, error } = await supabase
    .from("store_fee_configurations")
    .upsert(
      {
        store_id: payload.storeId,
        commission_percent: payload.commissionPercent,
        flat_fee_cents: payload.flatFeeCents,
        logistics_pricing_mode: payload.logisticsPricingMode,
        base_delivery_fee_cents: payload.baseDeliveryFeeCents,
        price_per_km_cents: payload.pricePerKmCents,
      },
      { onConflict: "store_id" },
    )
    .select("store_id, commission_percent, flat_fee_cents, logistics_pricing_mode, base_delivery_fee_cents, price_per_km_cents")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ fee: data });
}
