"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/lib/cart-store";
import { useAuth } from "@/lib/auth";
import { createOrder, getCouponByCode, getFeeConfiguration } from "@/lib/queries";
import { calculateOrderPricing } from "@/lib/pricing";
import { useRealtimeOrderStatus } from "@/lib/realtime";
import { formatCurrency } from "@/lib/utils";

export default function CheckoutPage() {
  const { items, storeId, clearCart } = useCartStore((state) => state);
  const { user, accessToken } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState<"card" | "pix" | "cash">("pix");
  const [couponCode, setCouponCode] = useState("");
  const [notes, setNotes] = useState("");
  const [street, setStreet] = useState("Rua Exemplo");
  const [number, setNumber] = useState("123");
  const [neighborhood, setNeighborhood] = useState("Centro");
  const [city, setCity] = useState("Cidade Exemplo");
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);

  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const feeQuery = useQuery({
    queryKey: ["fee-config", storeId],
    queryFn: () => getFeeConfiguration(storeId ?? ""),
    enabled: Boolean(storeId),
  });

  const couponQuery = useQuery({
    queryKey: ["coupon", couponCode.trim().toUpperCase(), storeId],
    queryFn: () => getCouponByCode(couponCode, storeId ?? undefined),
    enabled: couponCode.trim().length >= 4,
  });

  const pricing = useMemo(() => {
    const feeConfig = feeQuery.data ?? {
      storeId: storeId ?? "",
      commissionPercent: 12,
      flatFeeCents: null,
      logisticsPricingMode: "neighborhood" as const,
      baseDeliveryFeeCents: 500,
      pricePerKmCents: null,
    };

    return calculateOrderPricing({
      subtotalCents,
      coupon: couponQuery.data
        ? {
            scope: couponQuery.data.scope,
            type: couponQuery.data.type,
            value: couponQuery.data.value,
          }
        : null,
      feeConfig,
      neighborhoodFeeCents: feeConfig.baseDeliveryFeeCents,
    });
  }, [couponQuery.data, feeQuery.data, storeId, subtotalCents]);

  const realtimeStatus = useRealtimeOrderStatus(createdOrderId);

  const createOrderMutation = useMutation({
    mutationFn: async () => {
      if (!accessToken) throw new Error("Faça login para criar um pedido real.");
      return createOrder(accessToken, {
        storeId: storeId ?? "",
        paymentMethod,
        couponCode: couponCode || undefined,
        notes: notes || undefined,
        address: { street, number, neighborhood, city },
        items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      });
    },
    onSuccess: (data) => {
      setCreatedOrderId(data.orderId);
      clearCart();
    },
  });

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold">Checkout híbrido</h1>
          <p className="mt-2 text-sm text-foreground/70">
            Fluxo preparado para cartão, Pix com webhook e dinheiro, com separação explícita entre desconto da loja e da plataforma.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/">Voltar ao catálogo</Link>
        </Button>
      </div>

      {!user ? (
        <div className="mb-6 rounded-2xl bg-primary/10 p-4 text-sm text-primary">
          Faça login para criar pedidos reais e acompanhar o status ao vivo.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="rounded-[28px] border bg-card p-6 shadow-soft">
          {!storeId || items.length === 0 ? (
            <div className="rounded-2xl bg-muted p-4 text-sm">
              Adicione itens no catálogo antes de criar um pedido. O carrinho persiste offline, então você pode voltar e continuar de onde parou.
            </div>
          ) : (
            <div className="grid gap-4">
              <label className="grid gap-2">
                <span className="text-sm font-semibold">Cupom</span>
                <input className="rounded-2xl border bg-background px-4 py-3 outline-none" value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Use LOJA10 ou APP15" />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2">
                  <span className="text-sm font-semibold">Rua</span>
                  <input className="rounded-2xl border bg-background px-4 py-3 outline-none" value={street} onChange={(event) => setStreet(event.target.value)} />
                </label>
                <label className="grid gap-2">
                  <span className="text-sm font-semibold">Número</span>
                  <input className="rounded-2xl border bg-background px-4 py-3 outline-none" value={number} onChange={(event) => setNumber(event.target.value)} />
                </label>
                <label className="grid gap-2">
                  <span className="text-sm font-semibold">Bairro</span>
                  <input className="rounded-2xl border bg-background px-4 py-3 outline-none" value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} />
                </label>
                <label className="grid gap-2">
                  <span className="text-sm font-semibold">Cidade</span>
                  <input className="rounded-2xl border bg-background px-4 py-3 outline-none" value={city} onChange={(event) => setCity(event.target.value)} />
                </label>
              </div>

              <label className="grid gap-2">
                <span className="text-sm font-semibold">Observações</span>
                <textarea className="min-h-28 rounded-2xl border bg-background px-4 py-3 outline-none" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Ex.: sem cebola, troco para R$ 50..." />
              </label>

              <div>
                <p className="text-sm font-semibold">Pagamento</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {(["pix", "card", "cash"] as const).map((method) => (
                    <Button key={method} type="button" variant={paymentMethod === method ? "default" : "outline"} onClick={() => setPaymentMethod(method)}>
                      {method === "pix" ? "Pix" : method === "card" ? "Cartão" : "Dinheiro"}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-muted p-4 text-sm text-foreground/75">
                {paymentMethod === "pix" && "Pix: o pedido fica em pending_payment até o webhook confirmar."}
                {paymentMethod === "card" && "Cartão: fluxo pronto para integrar gateway síncrono ou assíncrono."}
                {paymentMethod === "cash" && "Dinheiro: o pedido pode nascer confirmado, com troco informado nas observações."}
              </div>
            </div>
          )}
        </section>

        <aside className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Resumo do pedido</h2>
          <div className="mt-5 space-y-3 text-sm">
            {items.map((item) => (
              <div key={item.productId} className="flex justify-between text-foreground/75">
                <span>
                  {item.quantity}x {item.name}
                </span>
                <span>{formatCurrency(item.priceCents * item.quantity)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t pt-3">
              <span>Subtotal</span>
              <span>{formatCurrency(pricing.subtotalCents)}</span>
            </div>
            <div className="flex justify-between">
              <span>Desconto da loja</span>
              <span>- {formatCurrency(pricing.storeDiscountCents)}</span>
            </div>
            <div className="flex justify-between">
              <span>Desconto da plataforma</span>
              <span>- {formatCurrency(pricing.platformDiscountCents)}</span>
            </div>
            <div className="flex justify-between">
              <span>Entrega</span>
              <span>{formatCurrency(pricing.deliveryFeeCents)}</span>
            </div>
            <div className="flex justify-between">
              <span>Receita da plataforma</span>
              <span>{formatCurrency(pricing.platformFeeCents)}</span>
            </div>
            <div className="flex justify-between border-t pt-3 text-base font-bold">
              <span>Total</span>
              <span>{formatCurrency(pricing.totalCents)}</span>
            </div>
            <div className="flex justify-between text-foreground/70">
              <span>Repasse lojista</span>
              <span>{formatCurrency(pricing.merchantNetCents)}</span>
            </div>
          </div>

          {couponCode.trim().length >= 4 ? (
            <p className="mt-4 text-sm text-foreground/70">
              {couponQuery.data ? `Cupom aplicado: ${couponQuery.data.code}` : "Cupom não encontrado ou indisponível para esta loja."}
            </p>
          ) : null}

          {createOrderMutation.isSuccess ? (
            <div className="mt-4 rounded-2xl bg-secondary/10 p-4 text-sm text-secondary">
              Pedido criado com sucesso. Status atual: {realtimeStatus.orderStatus ?? createOrderMutation.data.status}. Entrega: {realtimeStatus.deliveryStatus ?? "aguardando atribuição"}.
            </div>
          ) : null}

          {createOrderMutation.isError ? <div className="mt-4 rounded-2xl bg-primary/10 p-4 text-sm text-primary">{createOrderMutation.error.message}</div> : null}

          <Button className="mt-6 w-full" disabled={!storeId || items.length === 0 || !accessToken || createOrderMutation.isPending} onClick={() => createOrderMutation.mutate()}>
            {createOrderMutation.isPending ? "Criando pedido..." : "Criar pedido"}
          </Button>
        </aside>
      </div>
    </main>
  );
}
