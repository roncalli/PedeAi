"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

type CartItem = {
  productId: string;
  name: string;
  priceCents: number;
  quantity: number;
};

type CartStore = {
  storeId: string | null;
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, storeId: string) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      storeId: null,
      items: [],
      addItem: (item, storeId) =>
        set((state) => {
          const resetForNewStore = state.storeId && state.storeId !== storeId;
          const currentItems = resetForNewStore ? [] : state.items;
          const existing = currentItems.find((entry) => entry.productId === item.productId);

          if (existing) {
            return {
              storeId,
              items: currentItems.map((entry) =>
                entry.productId === item.productId ? { ...entry, quantity: entry.quantity + 1 } : entry,
              ),
            };
          }

          return {
            storeId,
            items: [...currentItems, { ...item, quantity: 1 }],
          };
        }),
      removeItem: (productId) =>
        set((state) => ({
          ...state,
          items: state.items
            .map((entry) => (entry.productId === productId ? { ...entry, quantity: entry.quantity - 1 } : entry))
            .filter((entry) => entry.quantity > 0),
        })),
      clearCart: () => set({ storeId: null, items: [] }),
    }),
    {
      name: "pedeai-cart",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

