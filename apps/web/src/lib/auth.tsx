"use client";

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "./supabase";

type Profile = {
  id: string;
  role: "customer" | "merchant" | "admin" | "courier";
  full_name: string;
  email: string | null;
};

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { email: string; password: string; fullName: string }) => Promise<void>;
  signOut: () => Promise<void>;
  accessToken: string | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function bootstrapProfile(accessToken: string, fullName?: string) {
  await fetch("/api/auth/bootstrap-profile", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ fullName }),
  });
}

async function fetchProfile(accessToken: string) {
  const response = await fetch("/api/auth/profile", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) return null;
  const data = (await response.json()) as { profile: Profile | null };
  return data.profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => {
    try {
      return createBrowserSupabaseClient();
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session?.access_token) {
        const nextProfile = await fetchProfile(data.session.access_token);
        if (!nextProfile) {
          await bootstrapProfile(data.session.access_token);
          setProfile(await fetchProfile(data.session.access_token));
        } else {
          setProfile(nextProfile);
        }
      }
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.access_token) {
        const nextProfile = await fetchProfile(nextSession.access_token);
        if (!nextProfile) {
          await bootstrapProfile(nextSession.access_token);
          setProfile(await fetchProfile(nextSession.access_token));
        } else {
          setProfile(nextProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [supabase]);

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    accessToken: session?.access_token ?? null,
    signIn: async (email, password) => {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.session?.access_token) {
        await bootstrapProfile(data.session.access_token);
        setProfile(await fetchProfile(data.session.access_token));
      }
    },
    signUp: async ({ email, password, fullName }) => {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });
      if (error) throw error;
      if (data.session?.access_token) {
        await bootstrapProfile(data.session.access_token, fullName);
        setProfile(await fetchProfile(data.session.access_token));
      }
    },
    signOut: async () => {
      if (!supabase) return;
      await supabase.auth.signOut();
      setProfile(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
