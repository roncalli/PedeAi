"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CartSheet } from "@/components/cart-sheet";
import { ProductCard } from "@/components/product-card";
import { StoreCard } from "@/components/store-card";
import { Button } from "@/components/ui/button";
import { getProducts, getStores } from "@/lib/queries";

export default function HomePage() {
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const storesQuery = useQuery({
    queryKey: ["stores"],
    queryFn: getStores,
  });

  const productsQuery = useQuery({
    queryKey: ["products", selectedStoreId],
    queryFn: () => getProducts(selectedStoreId ?? undefined),
  });

  const selectedStore = useMemo(
    () => storesQuery.data?.find((store) => store.id === selectedStoreId) ?? null,
    [selectedStoreId, storesQuery.data],
  );

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-8">
          <div className="rounded-[36px] border bg-card/90 p-8 shadow-soft">
            <span className="rounded-full bg-primary/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.3em] text-primary">
              PWA Delivery
            </span>
            <h1 className="mt-5 max-w-2xl text-4xl font-extrabold tracking-tight sm:text-5xl">
              Delivery local com operação enxuta, monetização flexível e base pronta para escalar.
            </h1>
            <p className="mt-4 max-w-2xl text-base text-foreground/75">
              Este starter prioriza o fluxo de compra, o painel administrativo e a resiliência para internet instável.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/admin">Painel administrativo</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/checkout">Simular checkout</Link>
              </Button>
            </div>
          </div>

          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold">Lojas em destaque</h2>
              <p className="text-sm text-foreground/60">Cache de catálogo via React Query</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {storesQuery.data?.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  className="text-left"
                  onClick={() => setSelectedStoreId((current) => (current === store.id ? null : store.id))}
                >
                  <StoreCard store={store} />
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">{selectedStore ? `Cardápio de ${selectedStore.name}` : "Cardápio"}</h2>
                <p className="text-sm text-foreground/60">Fallback local e atualização suave</p>
              </div>
              {selectedStoreId ? (
                <Button variant="ghost" onClick={() => setSelectedStoreId(null)}>
                  Ver todos
                </Button>
              ) : null}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {productsQuery.data?.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <CartSheet />
          <section className="rounded-[28px] border bg-card p-5 shadow-soft">
            <h2 className="text-lg font-bold">Painel operacional</h2>
            <div className="mt-4 grid gap-3">
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-sm text-foreground/70">Monetização</p>
                <p className="mt-1 font-semibold">Comissão percentual ou taxa fixa por lojista</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-sm text-foreground/70">Pagamentos</p>
                <p className="mt-1 font-semibold">Cartão, Pix com webhook e dinheiro</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-sm text-foreground/70">Logística</p>
                <p className="mt-1 font-semibold">Taxa por bairro ou por KM com entregador próprio ou nuvem</p>
              </div>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

