"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "./supabase";

type EventItem = {
  key: string;
  table: "orders" | "deliveries";
  type: string;
  payload: Record<string, unknown>;
};

export function useRealtimeOrderFeed(enabled: boolean, storeIds?: string[]) {
  const [events, setEvents] = useState<EventItem[]>([]);

  useEffect(() => {
    if (!enabled) return;

    let supabase;
    try {
      supabase = createBrowserSupabaseClient();
    } catch {
      return;
    }

    const channel = supabase.channel(`admin-feed-${storeIds?.join("-") ?? "all"}`);
    const onEvent = (table: "orders" | "deliveries") => (payload: { eventType: string; new: Record<string, unknown> }) => {
      if (storeIds?.length && table === "orders" && payload.new.store_id && !storeIds.includes(String(payload.new.store_id))) return;
      setEvents((current) => [
        { key: `${table}-${payload.eventType}-${crypto.randomUUID()}`, table, type: payload.eventType, payload: payload.new },
        ...current,
      ].slice(0, 8));
    };

    channel
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, onEvent("orders"))
      .on("postgres_changes", { event: "*", schema: "public", table: "deliveries" }, onEvent("deliveries"))
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, storeIds]);

  return events;
}

export function useRealtimeOrderStatus(orderId?: string | null) {
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;

    let supabase;
    try {
      supabase = createBrowserSupabaseClient();
    } catch {
      return;
    }

    const channel = supabase.channel(`order-status-${orderId}`);
    channel
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `id=eq.${orderId}` }, (payload: { new: Record<string, unknown> }) => {
        setOrderStatus(String(payload.new.status ?? ""));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "deliveries", filter: `order_id=eq.${orderId}` }, (payload: { new: Record<string, unknown> }) => {
        setDeliveryStatus(String(payload.new.status ?? ""));
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orderId]);

  return { orderStatus, deliveryStatus };
}
