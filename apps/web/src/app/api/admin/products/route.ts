import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";

const productSchema = z.object({
  storeId: z.string().uuid(),
  name: z.string().min(2),
  description: z.string().optional(),
  priceCents: z.number().int().min(0),
  category: z.string().optional(),
  imageUrl: z.string().url().optional(),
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
    .from("products")
    .select("id, store_id, name, description, price_cents, category, image_url, is_active")
    .order("created_at", { ascending: false });

  if (storeId) query = query.eq("store_id", storeId);
  if (isMerchantRole(auth.profile.role) && !isAdminRole(auth.profile.role)) {
    const { data: ownedStores } = await supabase.from("stores").select("id").eq("owner_profile_id", auth.profile.id);
    const ownedIds = (ownedStores ?? []).map((store) => store.id);
    if (!ownedIds.length) return NextResponse.json({ products: [] });
    query = query.in("store_id", ownedIds);
  }
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ products: data });
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const payload = productSchema.parse(await request.json());
  const { supabase, allowed } = await canAccessStore(payload.storeId, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error } = await supabase
    .from("products")
    .insert({
      store_id: payload.storeId,
      name: payload.name,
      description: payload.description ?? null,
      price_cents: payload.priceCents,
      category: payload.category ?? null,
      image_url: payload.imageUrl ?? null,
      is_active: true,
    })
    .select("id, store_id, name, description, price_cents, category, image_url, is_active")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ product: data });
}
