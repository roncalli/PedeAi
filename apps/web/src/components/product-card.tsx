"use client";

import { Button } from "@/components/ui/button";
import { Product } from "@/lib/mock-data";
import { useCartStore } from "@/lib/cart-store";
import { formatCurrency } from "@/lib/utils";

export function ProductCard({ product }: { product: Product }) {
  const addItem = useCartStore((state) => state.addItem);

  return (
    <article className="flex flex-col justify-between rounded-[24px] border bg-card p-5 shadow-soft">
      <div>
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-secondary">{product.category}</span>
        <h3 className="mt-2 text-lg font-bold">{product.name}</h3>
        <p className="mt-2 text-sm text-foreground/70">{product.description}</p>
      </div>
      <div className="mt-5 flex items-center justify-between gap-4">
        <span className="text-base font-bold">{formatCurrency(product.priceCents)}</span>
        <Button onClick={() => addItem({ productId: product.id, name: product.name, priceCents: product.priceCents }, product.storeId)}>
          Adicionar
        </Button>
      </div>
    </article>
  );
}

