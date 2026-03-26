import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";

const storeSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().optional(),
  neighborhood: z.string().optional(),
  phone: z.string().optional(),
  logoUrl: z.string().url().optional(),
});

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let query = supabase
    .from("stores")
    .select("id, name, slug, description, neighborhood, phone, logo_url, owner_profile_id, status")
    .order("name");

  if (isMerchantRole(auth.profile.role) && !isAdminRole(auth.profile.role)) {
    query = query.eq("owner_profile_id", auth.profile.id);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ stores: data });
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(auth.profile.role) && !isMerchantRole(auth.profile.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const payload = storeSchema.parse(await request.json());
  const { data, error } = await supabase
    .from("stores")
    .insert({
      owner_profile_id: auth.profile.id,
      name: payload.name,
      slug: payload.slug,
      description: payload.description ?? null,
      neighborhood: payload.neighborhood ?? null,
      phone: payload.phone ?? null,
      logo_url: payload.logoUrl ?? null,
      address: {
        city: "Cidade Exemplo",
        neighborhood: payload.neighborhood ?? "Centro",
      },
      status: "draft",
      delivery_mode: "cloud",
    })
    .select("id, name, slug, description, neighborhood, phone, logo_url, owner_profile_id, status")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ store: data });
}
