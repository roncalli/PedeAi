import { NextResponse } from "next/server";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";
import { feeConfigurations, stores } from "@/lib/mock-data";
import { formatCurrency } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAdminRole(auth.profile.role) && !isMerchantRole(auth.profile.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = createServerSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({
      kpis: [
        { label: "GMV do dia", value: "R$ 1.842,00" },
        { label: "Receita da plataforma", value: "R$ 214,00" },
        { label: "Pedidos ativos", value: "12" },
        { label: "Tempo médio de entrega", value: "31 min" },
      ],
      queue: [
        "Pedido recente aguardando confirmação Pix",
        "Cupom de loja ativo com alto uso no almoço",
        "Entregador nuvem disponível no Centro",
      ],
      stores: stores.map((store) => {
        const config = feeConfigurations.find((item) => item.storeId === store.id);
        const monetization =
          typeof config?.commissionPercent === "number"
            ? `Comissão de ${config.commissionPercent}% por pedido`
            : `Taxa fixa de ${formatCurrency(config?.flatFeeCents ?? 0)} por pedido`;

        return { name: store.name, monetization };
      }),
    });
  }

  const since = new Date();
  since.setHours(0, 0, 0, 0);

  let storesQuery = supabase.from("stores").select("id, name, owner_profile_id").order("name");
  if (isMerchantRole(auth.profile.role) && !isAdminRole(auth.profile.role)) {
    storesQuery = storesQuery.eq("owner_profile_id", auth.profile.id);
  }

  const [{ data: storeData, error: storesError }, { data: feeData, error: feeError }] = await Promise.all([
    storesQuery,
    supabase.from("store_fee_configurations").select("store_id, commission_percent, flat_fee_cents"),
  ]);

  if (storesError || feeError) {
    return NextResponse.json({ error: "Failed to load admin snapshot." }, { status: 500 });
  }

  const storeIds = (storeData ?? []).map((store) => store.id);
  let ordersQuery = supabase
    .from("orders")
    .select("id, status, payment_status, total_cents, platform_fee_cents, created_at, store_id")
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false });

  if (storeIds.length && isMerchantRole(auth.profile.role) && !isAdminRole(auth.profile.role)) {
    ordersQuery = ordersQuery.in("store_id", storeIds);
  }

  const { data: orders, error: ordersError } = await ordersQuery;
  if (ordersError) {
    return NextResponse.json({ error: "Failed to load admin snapshot." }, { status: 500 });
  }

  const gmv = (orders ?? []).reduce((sum, order) => sum + order.total_cents, 0);
  const platformRevenue = (orders ?? []).reduce((sum, order) => sum + order.platform_fee_cents, 0);
  const activeOrders = (orders ?? []).filter((order) => !["completed", "cancelled"].includes(order.status)).length;
  const queue = (orders ?? [])
    .slice(0, 3)
    .map((order) => `Pedido ${order.id.slice(0, 8)} com status ${order.status} e pagamento ${order.payment_status}`);

  return NextResponse.json({
    kpis: [
      { label: "GMV do dia", value: formatCurrency(gmv) },
      { label: "Receita da plataforma", value: formatCurrency(platformRevenue) },
      { label: "Pedidos ativos", value: String(activeOrders) },
      { label: "Pedidos totais", value: String((orders ?? []).length) },
    ],
    queue: queue.length ? queue : ["Sem alertas operacionais nas últimas horas."],
    stores: (storeData ?? []).map((store) => {
      const fee = feeData?.find((item) => item.store_id === store.id);
      const monetization =
        typeof fee?.commission_percent === "number"
          ? `Comissão de ${fee.commission_percent}% por pedido`
          : `Taxa fixa de ${formatCurrency(fee?.flat_fee_cents ?? 0)} por pedido`;
      return { name: store.name, monetization };
    }),
  });
}

