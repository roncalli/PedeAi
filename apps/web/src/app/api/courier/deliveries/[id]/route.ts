import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile } from "@/lib/supabase";

const payloadSchema = z.object({
  action: z.enum(["accept", "picked_up", "out_for_delivery", "delivered"]),
});

const nextStatusByAction = {
  accept: "assigned",
  picked_up: "picked_up",
  out_for_delivery: "out_for_delivery",
  delivered: "delivered",
} as const;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  const { id } = await params;
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.profile.role !== "courier") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const payload = payloadSchema.parse(await request.json());
  const { data: delivery } = await supabase.from("deliveries").select("id, order_id, tracking, courier_profile_id").eq("id", id).maybeSingle();
  if (!delivery) return NextResponse.json({ error: "Delivery not found." }, { status: 404 });

  if (payload.action !== "accept" && delivery.courier_profile_id !== auth.profile.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tracking = Array.isArray(delivery.tracking) ? delivery.tracking : [];
  tracking.unshift({
    at: new Date().toISOString(),
    actor: auth.profile.full_name,
    deliveryStatus: nextStatusByAction[payload.action],
  });

  const { error: deliveryError } = await supabase
    .from("deliveries")
    .update({
      status: nextStatusByAction[payload.action],
      courier_profile_id: payload.action === "accept" ? auth.profile.id : delivery.courier_profile_id,
      tracking,
    })
    .eq("id", id);
  if (deliveryError) return NextResponse.json({ error: deliveryError.message }, { status: 400 });

  if (payload.action === "delivered") {
    const { error: orderError } = await supabase.from("orders").update({ status: "completed" }).eq("id", delivery.order_id);
    if (orderError) return NextResponse.json({ error: orderError.message }, { status: 400 });
  } else if (payload.action === "out_for_delivery") {
    await supabase.from("orders").update({ status: "out_for_delivery" }).eq("id", delivery.order_id);
  }

  return NextResponse.json({ ok: true });
}

