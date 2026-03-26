import { NextResponse } from "next/server";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/server-audit";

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
  const normalizedType = entityType === "stores" ? "store" : "product";
  const { data: asset, error: assetError } = await supabase
    .from("media_assets")
    .insert({
      entity_type: normalizedType,
      entity_id: entityId,
      bucket_name: "merchant-assets",
      storage_path: filePath,
      public_url: data.publicUrl,
      created_by_profile_id: auth.profile.id,
    })
    .select("id, public_url, storage_path")
    .single();

  if (assetError) return NextResponse.json({ error: assetError.message }, { status: 400 });

  await recordAdminAudit({
    actorProfileId: auth.profile.id,
    action: "media_asset_uploaded",
    entityType: normalizedType,
    entityId,
    metadata: { mediaAssetId: asset.id, path: filePath },
  });

  return NextResponse.json({ publicUrl: asset.public_url, path: asset.storage_path, assetId: asset.id });
}
