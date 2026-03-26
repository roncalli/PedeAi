"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getCourierDeliveries, updateCourierDelivery } from "@/lib/queries";

export default function CourierPage() {
  const { accessToken, profile, user } = useAuth();
  const queryClient = useQueryClient();
  const deliveriesQuery = useQuery({
    queryKey: ["courier-deliveries", accessToken],
    queryFn: () => getCourierDeliveries(accessToken),
    enabled: Boolean(accessToken),
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "picked_up" | "out_for_delivery" | "delivered" }) =>
      updateCourierDelivery(accessToken, id, action),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["courier-deliveries"] });
    },
  });

  if (!user) {
    return (
      <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6">
        <div className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h1 className="text-3xl font-extrabold">App do Courier</h1>
          <p className="mt-3 text-sm text-foreground/70">Faça login com um usuário de papel `courier` para aceitar corridas e atualizar entregas.</p>
          <Button asChild className="mt-6">
            <Link href="/login">Ir para login</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6">
      <section className="rounded-[32px] border bg-card p-6 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">App do Courier</h1>
            <p className="mt-2 text-sm text-foreground/70">Sessão atual: {profile?.role ?? "customer"}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/">Voltar ao app</Link>
          </Button>
        </div>
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Corridas disponíveis</h2>
          <div className="mt-4 space-y-3">
            {deliveriesQuery.data?.available.map((delivery) => (
              <div key={delivery.id} className="rounded-2xl bg-muted p-4">
                <p className="font-semibold">Pedido {delivery.order_id.slice(0, 8)}</p>
                <p className="text-sm text-foreground/70">{delivery.status}</p>
                <Button className="mt-3" onClick={() => actionMutation.mutate({ id: delivery.id, action: "accept" })}>
                  Aceitar corrida
                </Button>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Minhas entregas</h2>
          <div className="mt-4 space-y-3">
            {deliveriesQuery.data?.mine.map((delivery) => (
              <div key={delivery.id} className="rounded-2xl bg-muted p-4">
                <p className="font-semibold">Pedido {delivery.order_id.slice(0, 8)}</p>
                <p className="text-sm text-foreground/70">{delivery.status}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => actionMutation.mutate({ id: delivery.id, action: "picked_up" })}>Coletado</Button>
                  <Button variant="outline" onClick={() => actionMutation.mutate({ id: delivery.id, action: "out_for_delivery" })}>Em rota</Button>
                  <Button onClick={() => actionMutation.mutate({ id: delivery.id, action: "delivered" })}>Entregue</Button>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </main>
  );
}
