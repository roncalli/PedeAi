import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedProfile } from "@/lib/supabase";

const payloadSchema = z.object({
  deliveryId: z.string().uuid().nullable().optional(),
  latitude: z.number(),
  longitude: z.number(),
  accuracyMeters: z.number().nullable().optional(),
  heading: z.number().nullable().optional(),
  speedMps: z.number().nullable().optional(),
});

export async function POST(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.profile.role !== "courier") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const payload = payloadSchema.parse(await request.json());
  const { data, error } = await supabase
    .from("courier_locations")
    .upsert(
      {
        profile_id: auth.profile.id,
        delivery_id: payload.deliveryId ?? null,
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracy_meters: payload.accuracyMeters ?? null,
        heading: payload.heading ?? null,
        speed_mps: payload.speedMps ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "profile_id" },
    )
    .select("profile_id, delivery_id, latitude, longitude, updated_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ location: data });
}
