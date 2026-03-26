import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseAdminClient, getAuthenticatedUser } from "@/lib/supabase";

const payloadSchema = z.object({
  fullName: z.string().min(2).optional(),
});

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  const supabase = createServerSupabaseAdminClient();

  if (!user || !supabase) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = payloadSchema.parse(await request.json().catch(() => ({})));
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const { count: adminCount } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");

  const nextRole = existingProfile?.role ?? (adminCount === 0 ? "admin" : "customer");

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        auth_user_id: user.id,
        email: user.email ?? null,
        full_name: payload.fullName ?? (user.user_metadata.full_name as string | undefined) ?? user.email ?? "Usuário",
        role: nextRole,
      },
      {
        onConflict: "auth_user_id",
      },
    )
    .select("id, role, full_name, email")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ profile: data });
}
