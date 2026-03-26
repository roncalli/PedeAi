"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { buildOsmEmbedUrl, estimateEtaMinutes, haversineKm } from "@/lib/geo";
import { getCourierDeliveries, updateCourierDelivery, updateCourierLocation } from "@/lib/queries";

export default function CourierPage() {
  const { accessToken, profile, user } = useAuth();
  const queryClient = useQueryClient();
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(null);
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

  const locationMutation = useMutation({
    mutationFn: (payload: { deliveryId?: string | null; latitude: number; longitude: number; accuracyMeters?: number | null; heading?: number | null; speedMps?: number | null }) =>
      updateCourierLocation(accessToken, payload),
  });

  useEffect(() => {
    if (!accessToken || !navigator.geolocation) return;

    const activeDelivery = deliveriesQuery.data?.mine[0];
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setCurrentCoords(coords);
        locationMutation.mutate({
          deliveryId: activeDelivery?.id ?? null,
          latitude: coords.lat,
          longitude: coords.lng,
          accuracyMeters: position.coords.accuracy,
          heading: position.coords.heading,
          speedMps: position.coords.speed,
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [accessToken, deliveriesQuery.data?.mine, locationMutation]);

  const orderMap = useMemo(
    () => new Map((deliveriesQuery.data?.orders ?? []).map((order) => [order.id, order])),
    [deliveriesQuery.data?.orders],
  );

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

  const activeOrder = deliveriesQuery.data?.mine[0] ? orderMap.get(deliveriesQuery.data.mine[0].order_id) : null;
  const targetLat = Number(activeOrder?.delivery_address?.latitude ?? NaN);
  const targetLng = Number(activeOrder?.delivery_address?.longitude ?? NaN);
  const liveDistanceKm = currentCoords && Number.isFinite(targetLat) && Number.isFinite(targetLng)
    ? haversineKm(currentCoords, { lat: targetLat, lng: targetLng })
    : null;
  const etaMinutes = liveDistanceKm !== null ? estimateEtaMinutes(liveDistanceKm) : null;

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <section className="rounded-[32px] border bg-card p-6 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">App do Courier</h1>
            <p className="mt-2 text-sm text-foreground/70">Sessão atual: {profile?.role ?? "customer"}</p>
            <p className="mt-2 text-sm text-secondary">
              {currentCoords ? `Localização ao vivo: ${currentCoords.lat.toFixed(5)}, ${currentCoords.lng.toFixed(5)}` : "Aguardando permissão de geolocalização"}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/">Voltar ao app</Link>
          </Button>
        </div>
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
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
        </div>

        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Mapa e ETA ao vivo</h2>
          {currentCoords ? (
            <iframe
              title="Mapa do courier"
              className="mt-4 h-80 w-full rounded-2xl border"
              src={buildOsmEmbedUrl(currentCoords.lat, currentCoords.lng)}
            />
          ) : (
            <div className="mt-4 rounded-2xl bg-muted p-4 text-sm text-foreground/70">
              Permita a geolocalização no navegador para ativar o mapa ao vivo.
            </div>
          )}
          <div className="mt-4 space-y-2 text-sm">
            <p>Distância estimada: {liveDistanceKm !== null ? `${liveDistanceKm.toFixed(2)} km` : "indisponível"}</p>
            <p>ETA ao vivo: {etaMinutes !== null ? `${etaMinutes} min` : "indisponível"}</p>
            <p className="text-foreground/60">O ETA usa distância em linha reta e velocidade média operacional como fallback.</p>
          </div>
        </article>
      </section>
    </main>
  );
}
