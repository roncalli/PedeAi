"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export function AuthStatus() {
  const { loading, user, profile, signOut } = useAuth();

  if (loading) {
    return <div className="text-sm text-foreground/60">Carregando sessão...</div>;
  }

  if (!user) {
    return (
      <Button asChild variant="outline">
        <Link href="/login">Entrar</Link>
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="text-right text-sm">
        <p className="font-semibold">{profile?.full_name ?? user.email}</p>
        <p className="text-foreground/60">{profile?.role ?? "customer"}</p>
      </div>
      <Button variant="outline" onClick={() => void signOut()}>
        Sair
      </Button>
    </div>
  );
}
