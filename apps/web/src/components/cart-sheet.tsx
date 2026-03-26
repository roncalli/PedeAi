"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCartStore } from "@/lib/cart-store";
import { formatCurrency } from "@/lib/utils";
import { Button } from "./ui/button";

export function CartSheet() {
  const { items, removeItem, clearCart } = useCartStore((state) => state);
  const total = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);

  return (
    <aside className="rounded-[28px] border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2">
        <ShoppingBag className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-bold">Carrinho offline-ready</h2>
      </div>
      <p className="mt-2 text-sm text-foreground/70">
        Os itens ficam salvos localmente para o usuário continuar a compra mesmo se a conexão oscilar.
      </p>
      <div className="mt-4 space-y-3">
        {items.length === 0 ? (
          <p className="text-sm text-foreground/60">Seu carrinho está vazio.</p>
        ) : (
          items.map((item) => (
            <div key={item.productId} className="flex items-center justify-between rounded-2xl bg-muted px-4 py-3">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-foreground/70">
                  {item.quantity} x {formatCurrency(item.priceCents)}
                </p>
              </div>
              <Button variant="ghost" onClick={() => removeItem(item.productId)}>
                Remover
              </Button>
            </div>
          ))
        )}
      </div>
      <div className="mt-5 border-t pt-4">
        <div className="flex items-center justify-between text-sm">
          <span>Total</span>
          <span className="font-bold">{formatCurrency(total)}</span>
        </div>
        <div className="mt-4 flex gap-3">
          <Button asChild className="flex-1">
            <Link href="/checkout">Ir para checkout</Link>
          </Button>
          <Button variant="outline" onClick={clearCart}>
            Limpar
          </Button>
        </div>
      </div>
    </aside>
  );
}

