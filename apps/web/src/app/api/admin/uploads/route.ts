import { NextResponse } from "next/server";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";

export async function POST(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  const supabase = createServerSupabaseAdminClient();
  if (!auth || !supabase) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdminRole(auth.profile.role) && !isMerchantRole(auth.profile.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const entityType = String(formData.get("entityType") ?? "");
  const entityId = String(formData.get("entityId") ?? "");

  if (!(file instanceof File) || !entityType || !entityId) {
    return NextResponse.json({ error: "Invalid upload payload." }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const filePath = `${entityType}/${entityId}/${Date.now()}-${file.name.replace(/\s+/g, "-")}`;

  const { error } = await supabase.storage.from("merchant-assets").upload(filePath, bytes, {
    contentType: file.type,
    upsert: true,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { data } = supabase.storage.from("merchant-assets").getPublicUrl(filePath);
  return NextResponse.json({ publicUrl: data.publicUrl, path: filePath });
}
