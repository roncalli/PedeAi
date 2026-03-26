import { z } from "zod";
import { supabaseAdmin } from "../supabase.js";

export const listOrdersSchema = z.object({
  storeId: z.string().uuid().optional(),
  status: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
});

export async function listOrders(input: z.infer<typeof listOrdersSchema>) {
  let query = supabaseAdmin
    .from("orders")
    .select("id, store_id, status, payment_status, total_cents, platform_fee_cents, created_at")
    .order("created_at", { ascending: false })
    .limit(input.limit);

  if (input.storeId) {
    query = query.eq("store_id", input.storeId);
  }

  if (input.status) {
    query = query.eq("status", input.status);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export const feeUpdateSchema = z.object({
  storeId: z.string().uuid(),
  commissionPercent: z.number().min(0).max(100).nullable().optional(),
  flatFeeCents: z.number().int().min(0).nullable().optional(),
  logisticsPricingMode: z.enum(["neighborhood", "distance_km"]).optional(),
  baseDeliveryFeeCents: z.number().int().min(0).optional(),
  pricePerKmCents: z.number().int().min(0).optional(),
});

export async function upsertFeeConfiguration(input: z.infer<typeof feeUpdateSchema>) {
  const payload = {
    store_id: input.storeId,
    commission_percent: input.commissionPercent ?? null,
    flat_fee_cents: input.flatFeeCents ?? null,
    logistics_pricing_mode: input.logisticsPricingMode,
    base_delivery_fee_cents: input.baseDeliveryFeeCents,
    price_per_km_cents: input.pricePerKmCents,
  };

  const { data, error } = await supabaseAdmin
    .from("store_fee_configurations")
    .upsert(payload, { onConflict: "store_id" })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export const metricsSchema = z.object({
  days: z.number().int().min(1).max(90).default(30),
});

export async function getRevenueMetrics(input: z.infer<typeof metricsSchema>) {
  const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabaseAdmin
    .from("orders")
    .select("total_cents, platform_fee_cents, status, payment_status, created_at")
    .gte("created_at", since)
    .in("status", ["confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "completed"]);

  if (error) throw error;

  const summary = (data ?? []).reduce(
    (acc, order) => {
      acc.orders += 1;
      acc.gmvCents += order.total_cents;
      acc.platformRevenueCents += order.platform_fee_cents;
      return acc;
    },
    { orders: 0, gmvCents: 0, platformRevenueCents: 0 },
  );

  return summary;
}

