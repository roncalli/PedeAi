import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/supabase";

export async function GET(request: Request) {
  const auth = await getAuthenticatedProfile(request);
  if (!auth) {
    return NextResponse.json({ profile: null }, { status: 401 });
  }

  return NextResponse.json({
    profile: {
      id: auth.profile.id,
      role: auth.profile.role,
      full_name: auth.profile.full_name,
      email: auth.profile.email,
    },
  });
}
