import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

export function createBrowserSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }

  if (!browserClient) {
    browserClient = createClient(url, anonKey);
  }

  return browserClient;
}

export function createServerSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createServerSupabaseAnonClient(accessToken?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : undefined,
  });
}

export function getAccessTokenFromHeaders(request: Request) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  return header.replace("Bearer ", "").trim();
}

export async function getAuthenticatedUser(request: Request): Promise<User | null> {
  const accessToken = getAccessTokenFromHeaders(request);
  if (!accessToken) return null;

  const supabase = createServerSupabaseAnonClient(accessToken);
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser(accessToken);

  return user;
}

export async function getAuthenticatedProfile(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return null;

  const supabaseAdmin = createServerSupabaseAdminClient();
  if (!supabaseAdmin) return null;

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id, auth_user_id, role, full_name, email")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!profile) return null;

  return { user, profile };
}

export function isAdminRole(role?: string | null) {
  return role === "admin";
}

export function isMerchantRole(role?: string | null) {
  return role === "merchant";
}
