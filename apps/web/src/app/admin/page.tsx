"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { buildOsmEmbedUrl, estimateEtaMinutes, haversineKm } from "@/lib/geo";
import {
  createAdminCoupon,
  createAdminProduct,
  createAdminStore,
  deleteAdminCoupon,
  deleteAdminProduct,
  getAdminAuditLogs,
  getAdminCoupons,
  getAdminFees,
  getAdminOrders,
  getAdminProducts,
  getAdminProfiles,
  getAdminSnapshot,
  getAdminStores,
  saveAdminFee,
  updateAdminCoupon,
  updateAdminOrder,
  updateAdminProduct,
  updateAdminProfileRole,
  updateAdminStore,
} from "@/lib/queries";
import { useRealtimeOrderFeed } from "@/lib/realtime";
import { formatCurrency } from "@/lib/utils";

export default function AdminPage() {
  const { accessToken, profile, user } = useAuth();
  const queryClient = useQueryClient();
  const [storeForm, setStoreForm] = useState({ name: "", slug: "", description: "", neighborhood: "", phone: "" });
  const [productForm, setProductForm] = useState({ storeId: "", name: "", description: "", priceCents: "0", category: "" });
  const [feeForm, setFeeForm] = useState({ storeId: "", commissionPercent: "12", flatFeeCents: "", logisticsPricingMode: "neighborhood" as "neighborhood" | "distance_km", baseDeliveryFeeCents: "500", pricePerKmCents: "" });
  const [couponForm, setCouponForm] = useState({ code: "", scope: "store" as "store" | "platform", type: "percent" as "fixed" | "percent", value: "10", minimumOrderCents: "0", storeId: "" });

  const snapshotQuery = useQuery({ queryKey: ["admin-snapshot", accessToken], queryFn: () => getAdminSnapshot(accessToken), enabled: Boolean(accessToken) });
  const storesQuery = useQuery({ queryKey: ["admin-stores", accessToken], queryFn: () => getAdminStores(accessToken), enabled: Boolean(accessToken) });
  const productsQuery = useQuery({ queryKey: ["admin-products", accessToken], queryFn: () => getAdminProducts(accessToken), enabled: Boolean(accessToken) });
  const feesQuery = useQuery({ queryKey: ["admin-fees", accessToken], queryFn: () => getAdminFees(accessToken), enabled: Boolean(accessToken) });
  const couponsQuery = useQuery({ queryKey: ["admin-coupons", accessToken], queryFn: () => getAdminCoupons(accessToken), enabled: Boolean(accessToken) });
  const profilesQuery = useQuery({ queryKey: ["admin-profiles", accessToken], queryFn: () => getAdminProfiles(accessToken), enabled: Boolean(accessToken && profile?.role === "admin") });
  const ordersQuery = useQuery({ queryKey: ["admin-orders", accessToken], queryFn: () => getAdminOrders(accessToken), enabled: Boolean(accessToken) });
  const auditQuery = useQuery({ queryKey: ["admin-audit-logs", accessToken], queryFn: () => getAdminAuditLogs(accessToken), enabled: Boolean(accessToken && profile?.role === "admin") });

  const storeIds = useMemo(() => storesQuery.data?.stores.map((store) => store.id) ?? [], [storesQuery.data]);
  const realtimeEvents = useRealtimeOrderFeed(Boolean(accessToken), storeIds);
  const deliveriesByOrder = new Map((ordersQuery.data?.deliveries ?? []).map((delivery) => [delivery.order_id, delivery]));
  const courierLocationsByProfile = new Map((ordersQuery.data?.courierLocations ?? []).map((location) => [location.profile_id, location]));

  const liveTrackedDelivery = (ordersQuery.data?.deliveries ?? []).find((delivery) => delivery.courier_profile_id && courierLocationsByProfile.has(delivery.courier_profile_id));
  const liveOrder = liveTrackedDelivery ? ordersQuery.data?.orders.find((order) => order.id === liveTrackedDelivery.order_id) : null;
  const liveCourierLocation = liveTrackedDelivery?.courier_profile_id ? courierLocationsByProfile.get(liveTrackedDelivery.courier_profile_id) : null;
  const destinationLat = Number(liveOrder?.delivery_address?.latitude ?? NaN);
  const destinationLng = Number(liveOrder?.delivery_address?.longitude ?? NaN);
  const liveDistanceKm = liveCourierLocation && Number.isFinite(destinationLat) && Number.isFinite(destinationLng)
    ? haversineKm({ lat: Number(liveCourierLocation.latitude), lng: Number(liveCourierLocation.longitude) }, { lat: destinationLat, lng: destinationLng })
    : null;
  const liveEta = liveDistanceKm !== null ? estimateEtaMinutes(liveDistanceKm) : null;

  const invalidateAdmin = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-snapshot"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-stores"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-fees"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-profiles"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] }),
    ]);
  };

  const storeMutation = useMutation({
    mutationFn: () => createAdminStore(accessToken, storeForm),
    onSuccess: async () => {
      setStoreForm({ name: "", slug: "", description: "", neighborhood: "", phone: "" });
      await invalidateAdmin();
    },
  });
  const activateStoreMutation = useMutation({ mutationFn: (storeId: string) => updateAdminStore(accessToken, storeId, { status: "active" }), onSuccess: invalidateAdmin });
  const productMutation = useMutation({
    mutationFn: () => createAdminProduct(accessToken, { storeId: productForm.storeId, name: productForm.name, description: productForm.description, priceCents: Number(productForm.priceCents), category: productForm.category }),
    onSuccess: async () => {
      setProductForm({ storeId: "", name: "", description: "", priceCents: "0", category: "" });
      await invalidateAdmin();
    },
  });
  const productUpdateMutation = useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateAdminProduct>[2] }) => updateAdminProduct(accessToken, id, payload), onSuccess: invalidateAdmin });
  const productDeleteMutation = useMutation({ mutationFn: (productId: string) => deleteAdminProduct(accessToken, productId), onSuccess: invalidateAdmin });
  const feeMutation = useMutation({
    mutationFn: () =>
      saveAdminFee(accessToken, {
        storeId: feeForm.storeId,
        commissionPercent: feeForm.commissionPercent ? Number(feeForm.commissionPercent) : null,
        flatFeeCents: feeForm.flatFeeCents ? Number(feeForm.flatFeeCents) : null,
        logisticsPricingMode: feeForm.logisticsPricingMode,
        baseDeliveryFeeCents: Number(feeForm.baseDeliveryFeeCents),
        pricePerKmCents: feeForm.pricePerKmCents ? Number(feeForm.pricePerKmCents) : null,
      }),
    onSuccess: invalidateAdmin,
  });
  const couponMutation = useMutation({
    mutationFn: () =>
      createAdminCoupon(accessToken, {
        code: couponForm.code,
        scope: couponForm.scope,
        type: couponForm.type,
        value: Number(couponForm.value),
        minimumOrderCents: Number(couponForm.minimumOrderCents),
        storeId: couponForm.scope === "store" ? couponForm.storeId : null,
      }),
    onSuccess: async () => {
      setCouponForm({ code: "", scope: "store", type: "percent", value: "10", minimumOrderCents: "0", storeId: "" });
      await invalidateAdmin();
    },
  });
  const couponUpdateMutation = useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateAdminCoupon>[2] }) => updateAdminCoupon(accessToken, id, payload), onSuccess: invalidateAdmin });
  const couponDeleteMutation = useMutation({ mutationFn: (couponId: string) => deleteAdminCoupon(accessToken, couponId), onSuccess: invalidateAdmin });
  const roleMutation = useMutation({ mutationFn: ({ id, role }: { id: string; role: "customer" | "merchant" | "admin" | "courier" }) => updateAdminProfileRole(accessToken, id, role), onSuccess: invalidateAdmin });
  const orderMutation = useMutation({ mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof updateAdminOrder>[2] }) => updateAdminOrder(accessToken, id, payload), onSuccess: invalidateAdmin });

  if (!user) {
    return (
      <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6">
        <div className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h1 className="text-3xl font-extrabold">Painel Administrativo</h1>
          <p className="mt-3 text-sm text-foreground/70">Faça login para acessar o painel administrativo com permissões de lojista ou admin.</p>
          <Button asChild className="mt-6">
            <Link href="/login">Ir para login</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6">
      <section className="rounded-[32px] border bg-card p-6 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">Painel Administrativo</h1>
            <p className="mt-2 max-w-3xl text-sm text-foreground/70">Operações, auditoria humana, catálogo, pricing, mídia e despacho em um único painel.</p>
            <p className="mt-2 text-sm text-secondary">Sessão atual: {profile?.role ?? "customer"}</p>
          </div>
          <div className="flex gap-3">
            <Button asChild variant="outline"><Link href="/admin/media">Mídia</Link></Button>
            <Button asChild variant="outline"><Link href="/courier">Courier</Link></Button>
            <Button asChild variant="outline"><Link href="/">Voltar ao app</Link></Button>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {snapshotQuery.data?.kpis.map((kpi) => (
          <article key={kpi.label} className="rounded-[24px] border bg-card p-5 shadow-soft">
            <p className="text-sm text-foreground/65">{kpi.label}</p>
            <p className="mt-3 text-2xl font-extrabold">{kpi.value}</p>
          </article>
        ))}
      </section>

      {profile?.role === "admin" ? (
        <section className="mt-6 rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Papéis de acesso</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {profilesQuery.data?.profiles.map((entry) => (
              <div key={entry.id} className="rounded-2xl bg-muted p-4">
                <p className="font-semibold">{entry.full_name}</p>
                <p className="text-sm text-foreground/70">{entry.email ?? "Sem email"}</p>
                <div className="mt-3 flex items-center gap-3">
                  <select className="rounded-2xl border bg-background px-4 py-2 outline-none" defaultValue={entry.role} onChange={(event) => roleMutation.mutate({ id: entry.id, role: event.target.value as "customer" | "merchant" | "admin" | "courier" })}>
                    <option value="customer">customer</option>
                    <option value="merchant">merchant</option>
                    <option value="admin">admin</option>
                    <option value="courier">courier</option>
                  </select>
                  <span className="text-xs text-foreground/60">Troque o papel para validar os escopos reais do sistema.</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Lojas</h2>
          <div className="mt-4 grid gap-3">
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Nome" value={storeForm.name} onChange={(event) => setStoreForm((current) => ({ ...current, name: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Slug" value={storeForm.slug} onChange={(event) => setStoreForm((current) => ({ ...current, slug: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Bairro" value={storeForm.neighborhood} onChange={(event) => setStoreForm((current) => ({ ...current, neighborhood: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Telefone" value={storeForm.phone} onChange={(event) => setStoreForm((current) => ({ ...current, phone: event.target.value }))} />
            <textarea className="min-h-24 rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Descrição" value={storeForm.description} onChange={(event) => setStoreForm((current) => ({ ...current, description: event.target.value }))} />
            <Button onClick={() => storeMutation.mutate()} disabled={storeMutation.isPending}>Criar loja</Button>
          </div>
          <div className="mt-6 space-y-3">
            {storesQuery.data?.stores.map((store) => (
              <div key={store.id} className="rounded-2xl bg-muted p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">{store.name}</p>
                    <p className="text-sm text-foreground/70">{store.slug} · {store.status}</p>
                  </div>
                  {store.status !== "active" ? <Button variant="outline" onClick={() => activateStoreMutation.mutate(store.id)}>Ativar</Button> : null}
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Taxas e logística</h2>
          <div className="mt-4 grid gap-3">
            <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={feeForm.storeId} onChange={(event) => setFeeForm((current) => ({ ...current, storeId: event.target.value }))}>
              <option value="">Selecione a loja</option>
              {storesQuery.data?.stores.map((store) => (
                <option key={store.id} value={store.id}>{store.name}</option>
              ))}
            </select>
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Comissão %" value={feeForm.commissionPercent} onChange={(event) => setFeeForm((current) => ({ ...current, commissionPercent: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Taxa fixa em centavos" value={feeForm.flatFeeCents} onChange={(event) => setFeeForm((current) => ({ ...current, flatFeeCents: event.target.value }))} />
            <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={feeForm.logisticsPricingMode} onChange={(event) => setFeeForm((current) => ({ ...current, logisticsPricingMode: event.target.value as "neighborhood" | "distance_km" }))}>
              <option value="neighborhood">Por bairro</option>
              <option value="distance_km">Por KM</option>
            </select>
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Base entrega em centavos" value={feeForm.baseDeliveryFeeCents} onChange={(event) => setFeeForm((current) => ({ ...current, baseDeliveryFeeCents: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Preço por KM em centavos" value={feeForm.pricePerKmCents} onChange={(event) => setFeeForm((current) => ({ ...current, pricePerKmCents: event.target.value }))} />
            <Button onClick={() => feeMutation.mutate()} disabled={feeMutation.isPending}>Salvar configuração</Button>
          </div>
          <div className="mt-6 space-y-3">
            {feesQuery.data?.fees.map((fee) => (
              <div key={fee.store_id} className="rounded-2xl bg-muted p-4 text-sm">
                <p className="font-semibold">{storesQuery.data?.stores.find((store) => store.id === fee.store_id)?.name ?? fee.store_id}</p>
                <p className="text-foreground/70">
                  {typeof fee.commission_percent === "number" ? `Comissão ${fee.commission_percent}%` : `Taxa fixa ${formatCurrency(fee.flat_fee_cents ?? 0)}`} · {fee.logistics_pricing_mode}
                </p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Produtos</h2>
          <div className="mt-4 grid gap-3">
            <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={productForm.storeId} onChange={(event) => setProductForm((current) => ({ ...current, storeId: event.target.value }))}>
              <option value="">Selecione a loja</option>
              {storesQuery.data?.stores.map((store) => (
                <option key={store.id} value={store.id}>{store.name}</option>
              ))}
            </select>
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Nome do produto" value={productForm.name} onChange={(event) => setProductForm((current) => ({ ...current, name: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Categoria" value={productForm.category} onChange={(event) => setProductForm((current) => ({ ...current, category: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Preço em centavos" value={productForm.priceCents} onChange={(event) => setProductForm((current) => ({ ...current, priceCents: event.target.value }))} />
            <textarea className="min-h-24 rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Descrição" value={productForm.description} onChange={(event) => setProductForm((current) => ({ ...current, description: event.target.value }))} />
            <Button onClick={() => productMutation.mutate()} disabled={productMutation.isPending}>Criar produto</Button>
          </div>
          <div className="mt-6 space-y-3">
            {productsQuery.data?.products.slice(0, 8).map((product) => (
              <div key={product.id} className="rounded-2xl bg-muted p-4">
                <input className="w-full rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={product.name} onBlur={(event) => productUpdateMutation.mutate({ id: product.id, payload: { name: event.target.value } })} />
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input className="rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={product.category ?? ""} onBlur={(event) => productUpdateMutation.mutate({ id: product.id, payload: { category: event.target.value } })} />
                  <input className="rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={String(product.price_cents)} onBlur={(event) => productUpdateMutation.mutate({ id: product.id, payload: { priceCents: Number(event.target.value) } })} />
                </div>
                <div className="mt-3 flex gap-3">
                  <Button variant="outline" onClick={() => productUpdateMutation.mutate({ id: product.id, payload: { isActive: !product.is_active } })}>
                    {product.is_active ? "Desativar" : "Ativar"}
                  </Button>
                  <Button variant="ghost" onClick={() => productDeleteMutation.mutate(product.id)}>Remover</Button>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Cupons</h2>
          <div className="mt-4 grid gap-3">
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Código" value={couponForm.code} onChange={(event) => setCouponForm((current) => ({ ...current, code: event.target.value }))} />
            <div className="grid gap-3 sm:grid-cols-2">
              <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={couponForm.scope} onChange={(event) => setCouponForm((current) => ({ ...current, scope: event.target.value as "store" | "platform" }))}>
                <option value="store">Loja</option>
                <option value="platform">Plataforma</option>
              </select>
              <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={couponForm.type} onChange={(event) => setCouponForm((current) => ({ ...current, type: event.target.value as "fixed" | "percent" }))}>
                <option value="percent">Percentual</option>
                <option value="fixed">Fixo</option>
              </select>
            </div>
            {couponForm.scope === "store" ? (
              <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={couponForm.storeId} onChange={(event) => setCouponForm((current) => ({ ...current, storeId: event.target.value }))}>
                <option value="">Selecione a loja</option>
                {storesQuery.data?.stores.map((store) => (
                  <option key={store.id} value={store.id}>{store.name}</option>
                ))}
              </select>
            ) : null}
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Valor" value={couponForm.value} onChange={(event) => setCouponForm((current) => ({ ...current, value: event.target.value }))} />
            <input className="rounded-2xl border bg-background px-4 py-3 outline-none" placeholder="Pedido mínimo em centavos" value={couponForm.minimumOrderCents} onChange={(event) => setCouponForm((current) => ({ ...current, minimumOrderCents: event.target.value }))} />
            <Button onClick={() => couponMutation.mutate()} disabled={couponMutation.isPending}>Criar cupom</Button>
          </div>
          <div className="mt-6 space-y-3">
            {couponsQuery.data?.coupons.slice(0, 8).map((coupon) => (
              <div key={coupon.id} className="rounded-2xl bg-muted p-4">
                <input className="w-full rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={coupon.code} onBlur={(event) => couponUpdateMutation.mutate({ id: coupon.id, payload: { code: event.target.value } })} />
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input className="rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={String(coupon.value)} onBlur={(event) => couponUpdateMutation.mutate({ id: coupon.id, payload: { value: Number(event.target.value) } })} />
                  <input className="rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={String(coupon.minimum_order_cents)} onBlur={(event) => couponUpdateMutation.mutate({ id: coupon.id, payload: { minimumOrderCents: Number(event.target.value) } })} />
                </div>
                <div className="mt-3 flex gap-3">
                  <Button variant="outline" onClick={() => couponUpdateMutation.mutate({ id: coupon.id, payload: { active: !coupon.active } })}>
                    {coupon.active ? "Desativar" : "Ativar"}
                  </Button>
                  <Button variant="ghost" onClick={() => couponDeleteMutation.mutate(coupon.id)}>Remover</Button>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Dispatch de entregador</h2>
          <div className="mt-4 space-y-4">
            {ordersQuery.data?.orders.map((order) => {
              const delivery = deliveriesByOrder.get(order.id);
              return (
                <div key={order.id} className="rounded-2xl bg-muted p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">Pedido {order.id.slice(0, 8)}</p>
                      <p className="text-sm text-foreground/70">
                        {ordersQuery.data?.stores.find((store) => store.id === order.store_id)?.name ?? order.store_id} · {formatCurrency(order.total_cents)}
                      </p>
                    </div>
                    <div className="text-sm text-foreground/70">
                      <p>Pedido: {order.status}</p>
                      <p>Entrega: {delivery?.status ?? "awaiting_assignment"}</p>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    <select className="rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={order.status} onChange={(event) => orderMutation.mutate({ id: order.id, payload: { orderStatus: event.target.value } })}>
                      <option value="pending_payment">pending_payment</option>
                      <option value="confirmed">confirmed</option>
                      <option value="preparing">preparing</option>
                      <option value="ready_for_pickup">ready_for_pickup</option>
                      <option value="out_for_delivery">out_for_delivery</option>
                      <option value="completed">completed</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                    <select className="rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={delivery?.courier_profile_id ?? ""} onChange={(event) => orderMutation.mutate({ id: order.id, payload: { courierProfileId: event.target.value || null } })}>
                      <option value="">Sem courier</option>
                      {ordersQuery.data?.couriers.map((courier) => (
                        <option key={courier.id} value={courier.id}>{courier.full_name}</option>
                      ))}
                    </select>
                    <select className="rounded-xl border bg-background px-3 py-2 outline-none" defaultValue={delivery?.status ?? "awaiting_assignment"} onChange={(event) => orderMutation.mutate({ id: order.id, payload: { deliveryStatus: event.target.value } })}>
                      <option value="awaiting_assignment">awaiting_assignment</option>
                      <option value="assigned">assigned</option>
                      <option value="picked_up">picked_up</option>
                      <option value="out_for_delivery">out_for_delivery</option>
                      <option value="delivered">delivered</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Courier ao vivo</h2>
          {liveCourierLocation ? (
            <iframe
              title="Mapa do courier"
              className="mt-4 h-72 w-full rounded-2xl border"
              src={buildOsmEmbedUrl(Number(liveCourierLocation.latitude), Number(liveCourierLocation.longitude))}
            />
          ) : (
            <div className="mt-4 rounded-2xl bg-muted p-4 text-sm text-foreground/70">Nenhum courier enviando posição ao vivo neste momento.</div>
          )}
          <div className="mt-4 space-y-2 text-sm">
            <p>Pedido rastreado: {liveOrder ? liveOrder.id.slice(0, 8) : "indisponível"}</p>
            <p>Distância estimada: {liveDistanceKm !== null ? `${liveDistanceKm.toFixed(2)} km` : "indisponível"}</p>
            <p>ETA ao vivo: {liveEta !== null ? `${liveEta} min` : "indisponível"}</p>
          </div>
        </article>
      </section>

      {profile?.role === "admin" ? (
        <section className="mt-6 rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Trilha de Auditoria</h2>
          <div className="mt-4 space-y-3">
            {auditQuery.data?.logs.map((log) => (
              <div key={log.id} className="rounded-2xl bg-muted p-4 text-sm">
                <p className="font-semibold">{log.action}</p>
                <p className="text-foreground/70">
                  {log.entity_type} · {log.entity_id} · {new Date(log.created_at).toLocaleString("pt-BR")}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-6 rounded-[28px] border bg-card p-6 shadow-soft">
        <h2 className="text-xl font-bold">Realtime operacional</h2>
        <div className="mt-4 space-y-3">
          {realtimeEvents.length === 0 ? (
            <div className="rounded-2xl bg-muted p-4 text-sm text-foreground/70">Aguardando eventos ao vivo de pedidos e entregas.</div>
          ) : (
            realtimeEvents.map((event) => (
              <div key={event.key} className="rounded-2xl bg-muted p-4 text-sm">
                <p className="font-semibold">{event.table} · {event.type}</p>
                <p className="text-foreground/70">
                  {String(event.payload.id ?? event.payload.order_id ?? "evento")} · status {String(event.payload.status ?? "n/a")}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
