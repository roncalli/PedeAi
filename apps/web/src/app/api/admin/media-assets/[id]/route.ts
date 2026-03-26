import { NextResponse } from "next/server";
import { createServerSupabaseAdminClient, getAuthenticatedProfile, isAdminRole, isMerchantRole } from "@/lib/supabase";
import { recordAdminAudit } from "@/lib/server-audit";

async function canAccessAsset(id: string, profileId: string, role: string) {
  const supabase = createServerSupabaseAdminClient();
  if (!supabase) return { supabase: null, asset: null, allowed: false };
  const { data: asset } = await supabase.from("media_assets").select("id, entity_type, entity_id, bucket_name, storage_path").eq("id", id).maybeSingle();
  if (!asset) return { supabase, asset: null, allowed: false };
  if (isAdminRole(role)) return { supabase, asset, allowed: true };
  if (!isMerchantRole(role)) return { supabase, asset, allowed: false };

  if (asset.entity_type === "store") {
    const { data: store } = await supabase.from("stores").select("id").eq("id", asset.entity_id).eq("owner_profile_id", profileId).maybeSingle();
    return { supabase, asset, allowed: Boolean(store) };
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, store_id")
    .eq("id", asset.entity_id)
    .maybeSingle();
  if (!product) return { supabase, asset, allowed: false };
  const { data: store } = await supabase.from("stores").select("id").eq("id", product.store_id).eq("owner_profile_id", profileId).maybeSingle();
  return { supabase, asset, allowed: Boolean(store) };
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthenticatedProfile(request);
  const { id } = await params;
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, asset, allowed } = await canAccessAsset(id, auth.profile.id, auth.profile.role);
  if (!supabase || !asset || !allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { error: storageError } = await supabase.storage.from(asset.bucket_name).remove([asset.storage_path]);
  if (storageError) return NextResponse.json({ error: storageError.message }, { status: 400 });
  const { error } = await supabase.from("media_assets").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await recordAdminAudit({
    actorProfileId: auth.profile.id,
    action: "media_asset_deleted",
    entityType: asset.entity_type,
    entityId: String(asset.entity_id),
    metadata: { mediaAssetId: id },
  });

  return NextResponse.json({ ok: true });
}

