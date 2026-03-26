import { NextResponse } from "next/server";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(auth.profile.role) && !isMerchantRole(auth.profile.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let storeIds: string[] = [];
  if (isMerchantRole(auth.profile.role) && !isAdminRole(auth.profile.role)) {
    const { data: ownedStores } = await supabase.from("stores").select("id").eq("owner_profile_id", auth.profile.id);
    storeIds = (ownedStores ?? []).map((store) => store.id);
    if (!storeIds.length) return NextResponse.json({ orders: [], deliveries: [], stores: [], couriers: [], courierLocations: [] });
  }

  let ordersQuery = supabase
    .from("orders")
    .select("id, store_id, status, payment_status, payment_method, total_cents, created_at, delivery_address")
    .order("created_at", { ascending: false })
    .limit(20);
  let deliveriesQuery = supabase
    .from("deliveries")
    .select("id, order_id, courier_profile_id, status, tracking, updated_at")
    .order("updated_at", { ascending: false })
    .limit(20);
  let storesQuery = supabase.from("stores").select("id, name");
  let couriersQuery = supabase.from("profiles").select("id, full_name, role").eq("role", "courier");
  let courierLocationsQuery = supabase.from("courier_locations").select("profile_id, delivery_id, latitude, longitude, accuracy_meters, updated_at");

  if (storeIds.length) {
    ordersQuery = ordersQuery.in("store_id", storeIds);
    storesQuery = storesQuery.in("id", storeIds);
  }

  const [{ data: orders, error: ordersError }, { data: deliveries, error: deliveriesError }, { data: stores, error: storesError }, { data: couriers, error: couriersError }, { data: courierLocations, error: courierLocationsError }] =
    await Promise.all([ordersQuery, deliveriesQuery, storesQuery, couriersQuery, courierLocationsQuery]);

  if (ordersError || deliveriesError || storesError || couriersError || courierLocationsError) {
    return NextResponse.json({ error: "Failed to load admin orders." }, { status: 500 });
  }

  return NextResponse.json({ orders, deliveries, stores, couriers, courierLocations });
}
