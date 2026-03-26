import { NextResponse } from "next/server";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole } from "@/lib/supabase";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(auth.profile.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? "50");

  const { data, error } = await supabase
    .from("admin_audit_logs")
    .select("id, actor_profile_id, action, entity_type, entity_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 200));

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ logs: data });
}

