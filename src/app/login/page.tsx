"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, Mail, ArrowRight, Sparkles } from "lucide-react";
import { TechCircuitCanvas } from "@/components/ui/TechCircuitCanvas";
import { BrandLogo } from "@/components/ui/BrandLogo";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Não foi possível entrar. Verifique suas credenciais.");
        setLoading(false);
        return;
      }

      router.push(nextUrl);
      router.refresh();
    } catch {
      setError("Erro de conexão com o servidor.");
      setLoading(false);
    }
  };

  const fillDefaultAccess = () => {
    setEmail("ramon@rag.os");
    setPassword("rag123456");
    setError(null);
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#04080f] text-zinc-100 flex items-center justify-center p-4">
      {/* Núcleo HUD 360° perfeitamente alinhado ao redor do card circular */}
      <TechCircuitCanvas />

      {/* Núcleo Glassmorphic Circular encaixado exatamente dentro dos anéis HUD */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-[360px] sm:max-w-none sm:w-[520px] sm:h-[520px] rounded-3xl sm:rounded-full border border-cyan-400/30 bg-[#050c16]/65 backdrop-blur-2xl shadow-[0_0_70px_rgba(6,182,212,0.18),inset_0_0_40px_rgba(6,182,212,0.06)] flex flex-col items-center justify-center px-6 py-8 sm:px-14 sm:py-10"
      >
        <div className="w-full max-w-[310px] space-y-3.5">
          {/* Logo + Título */}
          <div className="flex flex-col items-center text-center space-y-1.5">
            <BrandLogo size="md" />
            <h1 className="font-mono font-bold text-lg text-white tracking-wider">
              R.A.G. // WORKSPACE
            </h1>
            <p className="text-[10px] font-mono text-cyan-300/75 tracking-widest uppercase">
              EQUIPES DEV & FREELANCERS
            </p>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-[11px] text-rose-300 font-mono text-center">
              [!] {error}
            </div>
          )}

          {/* E-mail */}
          <div className="relative">
            <Mail className="w-4 h-4 text-cyan-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ramon@rag.os"
              className="w-full bg-[#030811]/85 border border-cyan-400/20 focus:border-cyan-400 rounded-full pl-10 pr-4 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none transition-colors"
            />
          </div>

          {/* Senha */}
          <div className="relative">
            <Lock className="w-4 h-4 text-cyan-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
              className="w-full bg-[#030811]/85 border border-cyan-400/20 focus:border-cyan-400 rounded-full pl-10 pr-4 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none transition-colors"
            />
          </div>

          {/* Botão Principal */}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-mono text-xs font-bold tracking-wider shadow-[0_0_25px_rgba(6,182,212,0.35)] transition-all"
          >
            <span>{loading ? "CONECTANDO..." : "ENTRAR NO WORKSPACE"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Acesso inicial rápido */}
          <div className="px-3.5 py-2 rounded-full bg-cyan-950/35 border border-cyan-400/20 flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono text-zinc-300 truncate">
              ramon@rag.os · rag123456
            </span>
            <button
              type="button"
              onClick={fillDefaultAccess}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 font-mono text-[9px] font-bold shrink-0"
            >
              <Sparkles className="w-2.5 h-2.5" />
              <span>PREENCHER</span>
            </button>
          </div>

          {/* Link Cadastro */}
          <div className="text-center text-[11px] text-zinc-400 pt-0.5">
            Nova empresa?{" "}
            <Link href="/cadastro" className="text-cyan-400 hover:underline font-semibold">
              Testar 14 dias grátis
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#04080f]" />}>
      <LoginForm />
    </Suspense>
  );
}
