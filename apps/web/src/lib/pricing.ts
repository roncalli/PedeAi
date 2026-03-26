export type CouponInput = {
  scope: "store" | "platform";
  type: "fixed" | "percent";
  value: number;
};

export type FeeConfigInput = {
  commissionPercent?: number | null;
  flatFeeCents?: number | null;
  logisticsPricingMode: "neighborhood" | "distance_km";
  baseDeliveryFeeCents: number;
  pricePerKmCents?: number | null;
};

export type PricingInput = {
  subtotalCents: number;
  coupon?: CouponInput | null;
  feeConfig: FeeConfigInput;
  neighborhoodFeeCents?: number | null;
  distanceKm?: number | null;
};

export function calculateCouponDiscountCents(subtotalCents: number, coupon?: CouponInput | null) {
  if (!coupon) return 0;
  if (coupon.type === "fixed") return Math.min(Math.max(Math.round(coupon.value * 100), 0), subtotalCents);
  return Math.min(Math.max(Math.round(subtotalCents * (coupon.value / 100)), 0), subtotalCents);
}

export function calculatePlatformFeeCents(subtotalCents: number, feeConfig: FeeConfigInput) {
  if (typeof feeConfig.commissionPercent === "number") {
    return Math.max(Math.round(subtotalCents * (feeConfig.commissionPercent / 100)), 0);
  }

  if (typeof feeConfig.flatFeeCents === "number") {
    return Math.max(feeConfig.flatFeeCents, 0);
  }

  return 0;
}

export function calculateDeliveryFeeCents(feeConfig: FeeConfigInput, neighborhoodFeeCents?: number | null, distanceKm?: number | null) {
  if (feeConfig.logisticsPricingMode === "neighborhood") {
    return neighborhoodFeeCents ?? feeConfig.baseDeliveryFeeCents;
  }

  return feeConfig.baseDeliveryFeeCents + Math.round((distanceKm ?? 0) * (feeConfig.pricePerKmCents ?? 0));
}

export function calculateOrderPricing(input: PricingInput) {
  const grossCouponDiscountCents = calculateCouponDiscountCents(input.subtotalCents, input.coupon);
  const deliveryFeeCents = calculateDeliveryFeeCents(input.feeConfig, input.neighborhoodFeeCents, input.distanceKm);
  const platformFeeCents = calculatePlatformFeeCents(input.subtotalCents, input.feeConfig);
  const storeDiscountCents = input.coupon?.scope === "store" ? grossCouponDiscountCents : 0;
  const platformDiscountCents = input.coupon?.scope === "platform" ? grossCouponDiscountCents : 0;
  const totalCents = Math.max(input.subtotalCents - grossCouponDiscountCents + deliveryFeeCents, 0);
  const merchantNetCents = Math.max(input.subtotalCents - storeDiscountCents - platformFeeCents, 0);

  return {
    subtotalCents: input.subtotalCents,
    storeDiscountCents,
    platformDiscountCents,
    deliveryFeeCents,
    platformFeeCents,
    totalCents,
    merchantNetCents,
  };
}

