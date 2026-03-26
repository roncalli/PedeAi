import { coupons, feeConfigurations, products, stores, type Coupon, type FeeConfiguration, type Product, type Store } from "./mock-data";
import { createBrowserSupabaseClient } from "./supabase";

type AccessToken = string | null | undefined;

function sleep<T>(value: T, delay = 150) {
  return new Promise<T>((resolve) => {
    setTimeout(() => resolve(value), delay);
  });
}

function getSupabaseOrNull() {
  try {
    return createBrowserSupabaseClient();
  } catch {
    return null;
  }
}

async function apiFetch<T>(url: string, accessToken?: AccessToken, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Request failed." }));
    throw new Error(error.error ?? "Request failed.");
  }

  return response.json() as Promise<T>;
}

export async function getStores(): Promise<Store[]> {
  const supabase = getSupabaseOrNull();
  if (!supabase) return sleep(stores);

  const { data, error } = await supabase.from("stores").select("id, name, slug, description, neighborhood").eq("status", "active").order("name");
  if (error || !data) return sleep(stores);

  return data.map((store) => ({
    id: store.id,
    name: store.name,
    slug: store.slug,
    description: store.description ?? "",
    category: "Delivery",
    eta: "20-40 min",
    deliveryFeeCents: 0,
    rating: 4.8,
    neighborhood: store.neighborhood ?? "Centro",
  }));
}

export async function getProducts(storeId?: string): Promise<Product[]> {
  const supabase = getSupabaseOrNull();
  if (!supabase) return sleep(storeId ? products.filter((item) => item.storeId === storeId) : products);

  let query = supabase
    .from("products")
    .select("id, store_id, name, description, price_cents, category, is_active")
    .eq("is_active", true)
    .order("name");

  if (storeId) query = query.eq("store_id", storeId);

  const { data, error } = await query;
  if (error || !data) return sleep(storeId ? products.filter((item) => item.storeId === storeId) : products);

  return data.map((product) => ({
    id: product.id,
    storeId: product.store_id,
    name: product.name,
    description: product.description ?? "",
    priceCents: product.price_cents,
    category: product.category ?? "Cardápio",
    isActive: product.is_active,
  }));
}

export async function getFeeConfiguration(storeId: string): Promise<FeeConfiguration | null> {
  const supabase = getSupabaseOrNull();
  if (!supabase) return sleep(feeConfigurations.find((item) => item.storeId === storeId) ?? null);

  const { data, error } = await supabase
    .from("store_fee_configurations")
    .select("store_id, commission_percent, flat_fee_cents, logistics_pricing_mode, base_delivery_fee_cents, price_per_km_cents")
    .eq("store_id", storeId)
    .maybeSingle();

  if (error || !data) return sleep(feeConfigurations.find((item) => item.storeId === storeId) ?? null);

  return {
    storeId: data.store_id,
    commissionPercent: data.commission_percent,
    flatFeeCents: data.flat_fee_cents,
    logisticsPricingMode: data.logistics_pricing_mode,
    baseDeliveryFeeCents: data.base_delivery_fee_cents,
    pricePerKmCents: data.price_per_km_cents,
  };
}

export async function getCouponByCode(code: string, storeId?: string): Promise<Coupon | null> {
  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) return null;

  const supabase = getSupabaseOrNull();
  if (!supabase) {
    return sleep(coupons.find((coupon) => coupon.code === normalizedCode && (!coupon.storeId || coupon.storeId === storeId)) ?? null);
  }

  let query = supabase.from("coupons").select("id, code, scope, type, value, store_id").eq("code", normalizedCode).eq("active", true).limit(1);
  if (storeId) query = query.or(`store_id.is.null,store_id.eq.${storeId}`);

  const { data, error } = await query;
  if (error || !data?.[0]) {
    return sleep(coupons.find((coupon) => coupon.code === normalizedCode && (!coupon.storeId || coupon.storeId === storeId)) ?? null);
  }

  const coupon = data[0];
  return {
    id: coupon.id,
    code: coupon.code,
    scope: coupon.scope,
    type: coupon.type,
    value: Number(coupon.value),
    storeId: coupon.store_id,
  };
}

export async function getAdminSnapshot(accessToken: AccessToken) {
  return apiFetch<{
    kpis: { label: string; value: string }[];
    queue: string[];
    stores: { name: string; monetization: string }[];
  }>("/api/admin/snapshot", accessToken);
}

export async function createOrder(
  accessToken: AccessToken,
  payload: {
    storeId: string;
    paymentMethod: "card" | "pix" | "cash";
    couponCode?: string;
    items: { productId: string; quantity: number }[];
    notes?: string;
    address: { street: string; neighborhood: string; city: string; number?: string; latitude?: number; longitude?: number };
    distanceKm?: number;
  },
) {
  return apiFetch<{ orderId: string; status: string; paymentStatus: string }>("/api/orders", accessToken, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getAdminStores(accessToken: AccessToken) {
  return apiFetch<{ stores: Array<{ id: string; name: string; slug: string; description: string | null; neighborhood: string | null; phone: string | null; logo_url: string | null; status: string }> }>(
    "/api/admin/stores",
    accessToken,
  );
}

export async function createAdminStore(accessToken: AccessToken, payload: { name: string; slug: string; description?: string; neighborhood?: string; phone?: string; logoUrl?: string }) {
  return apiFetch<{ store: { id: string; name: string; slug: string; status: string } }>("/api/admin/stores", accessToken, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminStore(accessToken: AccessToken, storeId: string, payload: Partial<{ name: string; slug: string; description: string; neighborhood: string; phone: string; logoUrl: string; status: "draft" | "active" | "inactive" }>) {
  return apiFetch<{ store: { id: string; name: string; slug: string; status: string } }>(`/api/admin/stores/${storeId}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getAdminProducts(accessToken: AccessToken) {
  return apiFetch<{ products: Array<{ id: string; store_id: string; name: string; description: string | null; price_cents: number; category: string | null; image_url: string | null; is_active: boolean }> }>(
    "/api/admin/products",
    accessToken,
  );
}

export async function createAdminProduct(accessToken: AccessToken, payload: { storeId: string; name: string; description?: string; priceCents: number; category?: string; imageUrl?: string }) {
  return apiFetch<{ product: { id: string; name: string } }>("/api/admin/products", accessToken, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminProduct(accessToken: AccessToken, productId: string, payload: Partial<{ name: string; description: string; priceCents: number; category: string; imageUrl: string; isActive: boolean }>) {
  return apiFetch<{ product: { id: string; name: string } }>(`/api/admin/products/${productId}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminProduct(accessToken: AccessToken, productId: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/products/${productId}`, accessToken, {
    method: "DELETE",
  });
}

export async function getAdminFees(accessToken: AccessToken) {
  return apiFetch<{ fees: Array<{ store_id: string; commission_percent: number | null; flat_fee_cents: number | null; logistics_pricing_mode: "neighborhood" | "distance_km"; base_delivery_fee_cents: number; price_per_km_cents: number | null }> }>(
    "/api/admin/fees",
    accessToken,
  );
}

export async function saveAdminFee(accessToken: AccessToken, payload: { storeId: string; commissionPercent: number | null; flatFeeCents: number | null; logisticsPricingMode: "neighborhood" | "distance_km"; baseDeliveryFeeCents: number; pricePerKmCents: number | null }) {
  return apiFetch<{ fee: { store_id: string } }>("/api/admin/fees", accessToken, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getAdminCoupons(accessToken: AccessToken) {
  return apiFetch<{ coupons: Array<{ id: string; code: string; scope: "store" | "platform"; type: "fixed" | "percent"; value: number; minimum_order_cents: number; store_id: string | null; active: boolean }> }>(
    "/api/admin/coupons",
    accessToken,
  );
}

export async function createAdminCoupon(accessToken: AccessToken, payload: { code: string; scope: "store" | "platform"; type: "fixed" | "percent"; value: number; minimumOrderCents: number; storeId?: string | null }) {
  return apiFetch<{ coupon: { id: string; code: string } }>("/api/admin/coupons", accessToken, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCoupon(accessToken: AccessToken, couponId: string, payload: Partial<{ code: string; scope: "store" | "platform"; type: "fixed" | "percent"; value: number; minimumOrderCents: number; active: boolean }>) {
  return apiFetch<{ coupon: { id: string; code: string } }>(`/api/admin/coupons/${couponId}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminCoupon(accessToken: AccessToken, couponId: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/coupons/${couponId}`, accessToken, {
    method: "DELETE",
  });
}

export async function getAdminProfiles(accessToken: AccessToken) {
  return apiFetch<{ profiles: Array<{ id: string; full_name: string; email: string | null; role: "customer" | "merchant" | "admin" | "courier"; created_at: string }> }>(
    "/api/admin/profiles",
    accessToken,
  );
}

export async function updateAdminProfileRole(accessToken: AccessToken, profileId: string, role: "customer" | "merchant" | "admin" | "courier") {
  return apiFetch<{ profile: { id: string; role: string } }>(`/api/admin/profiles/${profileId}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export async function getAdminOrders(accessToken: AccessToken) {
  return apiFetch<{
    orders: Array<{
      id: string;
      store_id: string;
      status: string;
      payment_status: string;
      payment_method: string;
      total_cents: number;
      created_at: string;
      delivery_address: Record<string, unknown> | null;
    }>;
    deliveries: Array<{ id: string; order_id: string; courier_profile_id: string | null; status: string; tracking: Array<Record<string, unknown>> | null; updated_at: string }>;
    stores: Array<{ id: string; name: string }>;
    couriers: Array<{ id: string; full_name: string; role: string }>;
    courierLocations: Array<{ profile_id: string; delivery_id: string | null; latitude: number; longitude: number; accuracy_meters: number | null; updated_at: string }>;
  }>("/api/admin/orders", accessToken);
}

export async function updateAdminOrder(accessToken: AccessToken, orderId: string, payload: Partial<{ orderStatus: string; paymentStatus: string; deliveryStatus: string; courierProfileId: string | null }>) {
  return apiFetch<{ ok: boolean }>(`/api/admin/orders/${orderId}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function uploadAdminAsset(accessToken: AccessToken, input: { entityType: "stores" | "products"; entityId: string; file: File }) {
  const formData = new FormData();
  formData.append("entityType", input.entityType);
  formData.append("entityId", input.entityId);
  formData.append("file", input.file);

  const response = await fetch("/api/admin/uploads", {
    method: "POST",
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Upload failed." }));
    throw new Error(error.error ?? "Upload failed.");
  }

  return response.json() as Promise<{ publicUrl: string; path: string; assetId: string }>;
}

export async function getAdminAuditLogs(accessToken: AccessToken, limit = 50) {
  return apiFetch<{
    logs: Array<{ id: string; actor_profile_id: string | null; action: string; entity_type: string; entity_id: string; metadata: Record<string, unknown>; created_at: string }>;
  }>(`/api/admin/audit-logs?limit=${limit}`, accessToken);
}

export async function getAdminMediaAssets(accessToken: AccessToken, entityType: "store" | "product", entityId: string) {
  return apiFetch<{
    assets: Array<{ id: string; entity_type: string; entity_id: string; public_url: string; storage_path: string; sort_order: number; created_at: string }>;
  }>(`/api/admin/media-assets?entityType=${entityType}&entityId=${entityId}`, accessToken);
}

export async function deleteAdminMediaAsset(accessToken: AccessToken, mediaAssetId: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/media-assets/${mediaAssetId}`, accessToken, {
    method: "DELETE",
  });
}

export async function getCourierDeliveries(accessToken: AccessToken) {
  return apiFetch<{
    available: Array<{ id: string; order_id: string; status: string; courier_profile_id: string | null; updated_at: string }>;
    mine: Array<{ id: string; order_id: string; status: string; courier_profile_id: string | null; tracking: Array<Record<string, unknown>> | null; updated_at: string }>;
    orders: Array<{ id: string; store_id: string; status: string; delivery_address: Record<string, unknown> | null }>;
  }>("/api/courier/deliveries", accessToken);
}

export async function updateCourierDelivery(accessToken: AccessToken, deliveryId: string, action: "accept" | "picked_up" | "out_for_delivery" | "delivered") {
  return apiFetch<{ ok: boolean }>(`/api/courier/deliveries/${deliveryId}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify({ action }),
  });
}

export async function updateCourierLocation(
  accessToken: AccessToken,
  payload: { deliveryId?: string | null; latitude: number; longitude: number; accuracyMeters?: number | null; heading?: number | null; speedMps?: number | null },
) {
  return apiFetch<{ location: { profile_id: string; delivery_id: string | null; latitude: number; longitude: number } }>("/api/courier/location", accessToken, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
