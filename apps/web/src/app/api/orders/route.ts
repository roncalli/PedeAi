import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile } from "@/lib/supabase";
import { calculateOrderPricing } from "@/lib/pricing";
import { coupons, feeConfigurations, products as mockProducts } from "@/lib/mock-data";

const orderSchema = z.object({
  storeId: z.string().uuid(),
  paymentMethod: z.enum(["card", "pix", "cash"]),
  couponCode: z.string().trim().optional(),
  items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1) })).min(1),
  notes: z.string().trim().optional(),
  address: z.object({
    street: z.string().min(2),
    neighborhood: z.string().min(2),
    city: z.string().min(2),
    number: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
  }),
  distanceKm: z.number().min(0).optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await getAuthenticatedProfile(request);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = orderSchema.parse(await request.json());
    const supabase = createServerSupabaseAdminClient();

    if (!supabase) {
      return NextResponse.json({
        orderId: crypto.randomUUID(),
        status: payload.paymentMethod === "cash" ? "confirmed" : "pending_payment",
        paymentStatus: payload.paymentMethod === "cash" ? "paid" : "pending",
      });
    }

    const [{ data: productsData, error: productsError }, { data: feeConfigData, error: feeConfigError }, couponResult] =
      await Promise.all([
        supabase
          .from("products")
          .select("id, store_id, name, price_cents")
          .in(
            "id",
            payload.items.map((item) => item.productId),
          ),
        supabase
          .from("store_fee_configurations")
          .select("store_id, commission_percent, flat_fee_cents, logistics_pricing_mode, base_delivery_fee_cents, price_per_km_cents")
          .eq("store_id", payload.storeId)
          .maybeSingle(),
        payload.couponCode
          ? supabase
              .from("coupons")
              .select("id, code, scope, type, value, store_id")
              .eq("code", payload.couponCode.toUpperCase())
              .eq("active", true)
              .limit(1)
          : Promise.resolve({ data: [], error: null }),
      ]);

    if (productsError) throw productsError;
    if (feeConfigError) throw feeConfigError;

    const sourceProducts =
      productsData?.length
        ? productsData.map((product) => ({
            id: product.id,
            storeId: product.store_id,
            name: product.name,
            priceCents: product.price_cents,
          }))
        : mockProducts.filter((product) => payload.items.some((item) => item.productId === product.id));

    const feeConfigSource =
      feeConfigData ??
      feeConfigurations.find((item) => item.storeId === payload.storeId) ?? {
        storeId: payload.storeId,
        commissionPercent: 12,
        flatFeeCents: null,
        logisticsPricingMode: "neighborhood" as const,
        baseDeliveryFeeCents: 500,
        pricePerKmCents: null,
      };

    const normalizedFeeConfig = {
      commissionPercent:
        "commission_percent" in feeConfigSource ? feeConfigSource.commission_percent : feeConfigSource.commissionPercent,
      flatFeeCents: "flat_fee_cents" in feeConfigSource ? feeConfigSource.flat_fee_cents : feeConfigSource.flatFeeCents,
      logisticsPricingMode:
        "logistics_pricing_mode" in feeConfigSource
          ? feeConfigSource.logistics_pricing_mode
          : feeConfigSource.logisticsPricingMode,
      baseDeliveryFeeCents:
        "base_delivery_fee_cents" in feeConfigSource
          ? feeConfigSource.base_delivery_fee_cents
          : feeConfigSource.baseDeliveryFeeCents,
      pricePerKmCents:
        "price_per_km_cents" in feeConfigSource ? feeConfigSource.price_per_km_cents : feeConfigSource.pricePerKmCents,
    };

    const couponRaw = couponResult.data?.[0];
    const coupon =
      couponRaw
        ? {
            scope: couponRaw.scope,
            type: couponRaw.type,
            value: Number(couponRaw.value),
          }
        : coupons.find(
            (item) =>
              item.code === payload.couponCode?.toUpperCase() &&
              (!item.storeId || item.storeId === payload.storeId),
          );

    const subtotalCents = payload.items.reduce((sum, item) => {
      const product = sourceProducts.find((entry) => entry.id === item.productId);
      return sum + (product?.priceCents ?? 0) * item.quantity;
    }, 0);

    const pricing = calculateOrderPricing({
      subtotalCents,
      coupon: coupon
        ? {
            scope: coupon.scope,
            type: coupon.type,
            value: coupon.value,
          }
        : null,
      feeConfig: normalizedFeeConfig,
      neighborhoodFeeCents: normalizedFeeConfig.baseDeliveryFeeCents,
      distanceKm: payload.distanceKm,
    });

    const initialStatus = payload.paymentMethod === "cash" ? "confirmed" : "pending_payment";
    const initialPaymentStatus = payload.paymentMethod === "cash" ? "paid" : "pending";

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        customer_profile_id: auth.profile.id,
        store_id: payload.storeId,
        status: initialStatus,
        payment_method: payload.paymentMethod,
        payment_status: initialPaymentStatus,
        coupon_id: couponRaw?.id ?? null,
        subtotal_cents: pricing.subtotalCents,
        store_discount_cents: pricing.storeDiscountCents,
        platform_discount_cents: pricing.platformDiscountCents,
        delivery_fee_cents: pricing.deliveryFeeCents,
        platform_fee_cents: pricing.platformFeeCents,
        total_cents: pricing.totalCents,
        merchant_net_cents: pricing.merchantNetCents,
        delivery_address: payload.address,
        customer_notes: payload.notes ?? null,
      })
      .select("id, status, payment_status")
      .single();

    if (orderError) throw orderError;

    const orderItems = payload.items.map((item) => {
      const product = sourceProducts.find((entry) => entry.id === item.productId);
      if (!product) throw new Error(`Product not found: ${item.productId}`);

      return {
        order_id: order.id,
        product_id: item.productId,
        product_name: product.name,
        quantity: item.quantity,
        unit_price_cents: product.priceCents,
        total_price_cents: product.priceCents * item.quantity,
      };
    });

    const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
    if (itemsError) throw itemsError;

    const { error: deliveryError } = await supabase.from("deliveries").insert({
      order_id: order.id,
      delivery_mode: "cloud",
      status: "awaiting_assignment",
    });
    if (deliveryError) throw deliveryError;

    return NextResponse.json({
      orderId: order.id,
      status: order.status,
      paymentStatus: order.payment_status,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create order.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
