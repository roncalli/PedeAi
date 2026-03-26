import { NextResponse } from "next/server";
import { createServerSupabaseAdminClient, getAuthenticatedProfile } from "@/lib/supabase";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.profile.role !== "courier") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [{ data: available, error: availableError }, { data: mine, error: mineError }] = await Promise.all([
    supabase
      .from("deliveries")
      .select("id, order_id, status, courier_profile_id, updated_at")
      .is("courier_profile_id", null)
      .eq("status", "awaiting_assignment")
      .order("updated_at", { ascending: false }),
    supabase
      .from("deliveries")
      .select("id, order_id, status, courier_profile_id, tracking, updated_at")
      .eq("courier_profile_id", auth.profile.id)
      .order("updated_at", { ascending: false }),
  ]);

  if (availableError || mineError) {
    return NextResponse.json({ error: "Failed to load courier deliveries." }, { status: 500 });
  }

  const orderIds = [...new Set([...(available ?? []).map((item) => item.order_id), ...(mine ?? []).map((item) => item.order_id)])];
  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select("id, store_id, delivery_address, status")
    .in("id", orderIds);
  if (ordersError) return NextResponse.json({ error: "Failed to load courier deliveries." }, { status: 500 });

  return NextResponse.json({ available, mine, orders: orders ?? [] });
}
