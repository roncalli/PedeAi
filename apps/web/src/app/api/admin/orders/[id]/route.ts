import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/server-audit";

const payloadSchema = z.object({
  orderStatus: z.enum(["pending_payment", "confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "completed", "cancelled"]).optional(),
  paymentStatus: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
  deliveryStatus: z.string().optional(),
  courierProfileId: z.string().uuid().nullable().optional(),
});

async function canAccessOrder(orderId: string, profileId: string, role: string) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return { supabase: null, order: null, allowed: false };
  const { data: order } = await supabase.from("orders").select("id, store_id").eq("id", orderId).maybeSingle();
  if (!order) return { supabase, order: null, allowed: false };
  if (isAdminRole(role)) return { supabase, order, allowed: true };
  const { data: store } = await supabase.from("stores").select("id").eq("id", order.store_id).eq("owner_profile_id", profileId).maybeSingle();
  return { supabase, order, allowed: Boolean(store) && isMerchantRole(role) };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, allowed } = await canAccessOrder(id, auth.profile.id, auth.profile.role);
  if (!supabase || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const payload = payloadSchema.parse(await request.json());
  if (payload.orderStatus || payload.paymentStatus) {
    const { error } = await supabase
      .from("orders")
      .update({
        status: payload.orderStatus,
        payment_status: payload.paymentStatus,
      })
      .eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await recordAdminAudit({
      actorProfileId: auth.profile.id,
      action: payload.orderStatus === "cancelled" ? "order_cancelled" : "order_status_changed",
      entityType: "order",
      entityId: id,
      metadata: {
        orderStatus: payload.orderStatus,
        paymentStatus: payload.paymentStatus,
      },
    });
  }

  if (payload.deliveryStatus || payload.courierProfileId !== undefined) {
    const { data: existingDelivery } = await supabase.from("deliveries").select("tracking").eq("order_id", id).maybeSingle();
    const tracking = Array.isArray(existingDelivery?.tracking) ? existingDelivery.tracking : [];
    tracking.unshift({
      at: new Date().toISOString(),
      actor: auth.profile.full_name,
      orderStatus: payload.orderStatus ?? null,
      deliveryStatus: payload.deliveryStatus ?? null,
      courierProfileId: payload.courierProfileId ?? null,
    });

    const { error } = await supabase
      .from("deliveries")
      .update({
        status: payload.deliveryStatus,
        courier_profile_id: payload.courierProfileId,
        tracking,
      })
      .eq("order_id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await recordAdminAudit({
      actorProfileId: auth.profile.id,
      action: payload.courierProfileId ? "courier_assigned" : "delivery_status_changed",
      entityType: "delivery",
      entityId: id,
      metadata: {
        deliveryStatus: payload.deliveryStatus,
        courierProfileId: payload.courierProfileId,
      },
    });
  }

  return NextResponse.json({ ok: true });
}
