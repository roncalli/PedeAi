"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { signIn, signUp, loading, user } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setSubmitting(true);
    setMessage(null);
    try {
      if (mode === "signin") {
        await signIn(email, password);
        setMessage("Sessão iniciada com sucesso.");
      } else {
        await signUp({ email, password, fullName });
        setMessage("Conta criada com sucesso. Se seu projeto exigir confirmação por email, valide a caixa de entrada.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao autenticar.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-xl px-4 py-10 sm:px-6">
      <section className="rounded-[32px] border bg-card p-8 shadow-soft">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold">Autenticação</h1>
            <p className="mt-2 text-sm text-foreground/70">Entre com Supabase Auth para criar pedidos reais e acessar o painel conforme seu papel.</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/">Voltar</Link>
          </Button>
        </div>

        {user ? (
          <div className="mt-6 rounded-2xl bg-secondary/10 p-4 text-sm text-secondary">
            Você já está autenticado. Use o catálogo, o checkout ou o painel administrativo.
          </div>
        ) : (
          <>
            <div className="mt-6 flex gap-3">
              <Button variant={mode === "signin" ? "default" : "outline"} onClick={() => setMode("signin")}>
                Entrar
              </Button>
              <Button variant={mode === "signup" ? "default" : "outline"} onClick={() => setMode("signup")}>
                Criar conta
              </Button>
            </div>

            <div className="mt-6 grid gap-4">
              {mode === "signup" ? (
                <label className="grid gap-2">
                  <span className="text-sm font-semibold">Nome completo</span>
                  <input className="rounded-2xl border bg-background px-4 py-3 outline-none" value={fullName} onChange={(event) => setFullName(event.target.value)} />
                </label>
              ) : null}
              <label className="grid gap-2">
                <span className="text-sm font-semibold">Email</span>
                <input className="rounded-2xl border bg-background px-4 py-3 outline-none" value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold">Senha</span>
                <input type="password" className="rounded-2xl border bg-background px-4 py-3 outline-none" value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
            </div>

            {message ? <div className="mt-4 rounded-2xl bg-muted p-4 text-sm">{message}</div> : null}

            <Button className="mt-6 w-full" disabled={loading || submitting} onClick={() => void handleSubmit()}>
              {submitting ? "Processando..." : mode === "signin" ? "Entrar com email e senha" : "Criar conta"}
            </Button>
          </>
        )}
      </section>
    </main>
  );
}

