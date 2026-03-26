import { Clock3, Star } from "lucide-react";
import { Store } from "@/lib/mock-data";
import { formatCurrency } from "@/lib/utils";

export function StoreCard({ store }: { store: Store }) {
  return (
    <article className="rounded-[28px] border bg-card p-5 shadow-soft">
      <div className="mb-4 flex items-center justify-between">
        <span className="rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
          {store.category}
        </span>
        <span className="flex items-center gap-1 text-sm font-medium">
          <Star className="h-4 w-4 fill-primary text-primary" />
          {store.rating}
        </span>
      </div>
      <h3 className="text-lg font-bold">{store.name}</h3>
      <div className="mt-3 flex items-center gap-4 text-sm text-foreground/70">
        <span className="flex items-center gap-1">
          <Clock3 className="h-4 w-4" />
          {store.eta}
        </span>
        <span>{formatCurrency(store.deliveryFeeCents)} entrega</span>
      </div>
    </article>
  );
}

