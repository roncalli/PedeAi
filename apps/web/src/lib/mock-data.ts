export type Store = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  eta: string;
  deliveryFeeCents: number;
  rating: number;
  neighborhood: string;
};

export type Product = {
  id: string;
  storeId: string;
  name: string;
  description: string;
  priceCents: number;
  category: string;
  isActive: boolean;
};

export type FeeConfiguration = {
  storeId: string;
  commissionPercent: number | null;
  flatFeeCents: number | null;
  logisticsPricingMode: "neighborhood" | "distance_km";
  baseDeliveryFeeCents: number;
  pricePerKmCents: number | null;
};

export type Coupon = {
  id: string;
  code: string;
  scope: "store" | "platform";
  type: "fixed" | "percent";
  value: number;
  storeId?: string | null;
};

export const stores: Store[] = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    name: "Casa do X-Salada",
    slug: "casa-do-x-salada",
    description: "Lanches artesanais com operação rápida para pico de jantar.",
    category: "Lanches",
    eta: "25-35 min",
    deliveryFeeCents: 700,
    rating: 4.8,
    neighborhood: "Centro",
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    name: "Panelinha da Praça",
    slug: "panelinha-da-praca",
    description: "Marmitas e pratos executivos para almoço e janta.",
    category: "Marmita",
    eta: "20-30 min",
    deliveryFeeCents: 500,
    rating: 4.9,
    neighborhood: "Praça Central",
  },
];

export const products: Product[] = [
  {
    id: "aaaa1111-1111-1111-1111-111111111111",
    storeId: "11111111-1111-1111-1111-111111111111",
    name: "X-Salada Especial",
    description: "Pão brioche, hambúrguer artesanal e molho da casa.",
    priceCents: 2890,
    category: "Burgers",
    isActive: true,
  },
  {
    id: "aaaa2222-2222-2222-2222-222222222222",
    storeId: "11111111-1111-1111-1111-111111111111",
    name: "Batata Rústica",
    description: "Porção crocante com páprica e maionese verde.",
    priceCents: 1490,
    category: "Acompanhamentos",
    isActive: true,
  },
  {
    id: "bbbb1111-1111-1111-1111-111111111111",
    storeId: "22222222-2222-2222-2222-222222222222",
    name: "Marmita Executiva",
    description: "Arroz, feijão, proteína e salada do dia.",
    priceCents: 2390,
    category: "Almoço",
    isActive: true,
  },
  {
    id: "bbbb2222-2222-2222-2222-222222222222",
    storeId: "22222222-2222-2222-2222-222222222222",
    name: "Suco Natural",
    description: "Laranja, acerola ou maracujá.",
    priceCents: 890,
    category: "Bebidas",
    isActive: true,
  },
];

export const feeConfigurations: FeeConfiguration[] = [
  {
    storeId: "11111111-1111-1111-1111-111111111111",
    commissionPercent: 12,
    flatFeeCents: null,
    logisticsPricingMode: "neighborhood",
    baseDeliveryFeeCents: 500,
    pricePerKmCents: null,
  },
  {
    storeId: "22222222-2222-2222-2222-222222222222",
    commissionPercent: null,
    flatFeeCents: 250,
    logisticsPricingMode: "distance_km",
    baseDeliveryFeeCents: 400,
    pricePerKmCents: 180,
  },
];

export const coupons: Coupon[] = [
  {
    id: "coupon-store-10",
    code: "LOJA10",
    scope: "store",
    type: "percent",
    value: 10,
    storeId: "11111111-1111-1111-1111-111111111111",
  },
  {
    id: "coupon-platform-15",
    code: "APP15",
    scope: "platform",
    type: "fixed",
    value: 15,
    storeId: null,
  },
];

export const mockCustomerProfileId = "33333333-3333-3333-3333-333333333333";

