import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (request) => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const payload = await request.json();
  const orderId = payload?.metadata?.order_id;
  const paymentStatus = payload?.status === "paid" ? "paid" : "pending";
  const orderStatus = payload?.status === "paid" ? "confirmed" : "pending_payment";

  if (!orderId) {
    return new Response(JSON.stringify({ error: "missing_order_id" }), { status: 400 });
  }

  await supabase.from("payment_events").insert({
    order_id: orderId,
    provider: payload.provider ?? "pix",
    external_id: payload.id ?? crypto.randomUUID(),
    raw_payload: payload,
  });

  await supabase
    .from("orders")
    .update({
      payment_status: paymentStatus,
      status: orderStatus,
    })
    .eq("id", orderId);

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
});

