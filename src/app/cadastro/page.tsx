"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Building2, User, Mail, Lock, Users, ArrowRight, Sparkles, Check, Terminal } from "lucide-react";
import { TechGridBeamsCanvas } from "@/components/ui/TechGridBeamsCanvas";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { OrgPlan } from "@/types/rag.types";
import { PLAN_LIST, calculatePlanBilling } from "@/lib/plans";
import { formatBRL } from "@/lib/utils";

function CadastroForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("convite") || "";

  const [inviteInfo, setInviteInfo] = useState<{
    organizationName: string;
    role: string;
    email?: string;
  } | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [segment, setSegment] = useState("Software & Freela");
  const [plan, setPlan] = useState<OrgPlan>("STARTER");
  const [seats, setSeats] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!inviteToken) return;
    fetch(`/api/invitations?token=${encodeURIComponent(inviteToken)}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) {
          setInviteInfo(res.data);
          if (res.data.email) setEmail(res.data.email);
        }
      })
      .catch(() => {});
  }, [inviteToken]);

  const billing = calculatePlanBilling(plan, seats);

  const handleSelectPlan = (nextPlan: OrgPlan) => {
    setPlan(nextPlan);
    const nextBilling = calculatePlanBilling(nextPlan, seats);
    setSeats(nextBilling.contractedSeats);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          companyName: inviteToken ? undefined : companyName,
          segment: inviteToken ? undefined : segment,
          plan: inviteToken ? undefined : plan,
          seats: inviteToken ? undefined : billing.contractedSeats,
          inviteToken: inviteToken || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || "Não foi possível concluir o cadastro.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Erro de conexão com o servidor.");
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#04080f] text-zinc-100 flex items-center justify-center p-4 py-10 sm:p-8">
      {/* Animação discreta própria para o cadastro (grade + filetes de energia) */}
      <TechGridBeamsCanvas />

      <div className="relative z-10 w-full max-w-2xl space-y-5">
        <div className="text-center space-y-2 flex flex-col items-center">
          <BrandLogo size="lg" />
          <h1 className="font-mono font-bold text-2xl text-white tracking-wider">
            {inviteInfo ? "ENTRAR NA EQUIPE" : "CADASTRAR EMPRESA"}
          </h1>
          <p className="text-xs text-cyan-200/70">
            {inviteInfo
              ? `Crie sua conta para acessar o workspace da ${inviteInfo.organizationName}.`
              : "14 dias grátis para testar com sua equipe. Escolha o plano e a quantidade de licenças."}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-cyan-400/20 bg-[#060b12]/80 backdrop-blur-xl p-6 space-y-5 shadow-[0_0_50px_rgba(6,182,212,0.1)]"
        >
          <div className="flex items-center justify-between pb-3 border-b border-cyan-400/15 font-mono text-xs">
            <span className="flex items-center gap-2 text-cyan-300">
              <Terminal className="w-3.5 h-3.5" />
              <span>NOVO WORKSPACE</span>
            </span>
            <span className="text-[10px] text-emerald-400">14 DIAS GRÁTIS</span>
          </div>
          {inviteInfo && (
            <div className="p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-500/30 flex items-center gap-3 text-xs">
              <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
              <div>
                <span className="text-zinc-300">Convite ativo para </span>
                <strong className="text-white">{inviteInfo.organizationName}</strong>
                <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-[10px]">
                  {inviteInfo.role}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300 font-mono">
              [!] {error}
            </div>
          )}

          {/* Dados do usuário */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-zinc-400 block">SEU NOME</label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Ramon Silva"
                  className="w-full bg-[#050505] border border-[#1C1C1C] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono text-zinc-400 block">E-MAIL</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@empresa.com"
                  className="w-full bg-[#050505] border border-[#1C1C1C] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono text-zinc-400 block">SENHA (MÍN. 6 CARACTERES)</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Crie uma senha forte"
                className="w-full bg-[#050505] border border-[#1C1C1C] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
              />
            </div>
          </div>

          {!inviteInfo && (
            <div className="pt-3 border-t border-[#1C1C1C] space-y-4">
              {/* Empresa e Segmento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-zinc-400 block">NOME DA EMPRESA / SQUAD</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Ex: CodeCraft Studio"
                      className="w-full bg-[#050505] border border-[#1C1C1C] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-zinc-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-zinc-400 block">SEGMENTO</label>
                  <select
                    value={segment}
                    onChange={(e) => setSegment(e.target.value)}
                    className="w-full bg-[#050505] border border-[#1C1C1C] focus:border-[#7C3AED] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none"
                  >
                    <option value="Software & Freela">Software & Freela</option>
                    <option value="Agência Digital">Agência Digital</option>
                    <option value="Consultoria Tech">Consultoria Tech</option>
                    <option value="Startup / Produto">Startup / Produto</option>
                    <option value="Equipe Interna TI">Equipe Interna TI</option>
                  </select>
                </div>
              </div>

              {/* Seleção de Plano */}
              <div className="space-y-2">
                <label className="text-xs font-mono text-zinc-400 block">ESCOLHA SEU PLANO</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PLAN_LIST.map((p) => {
                    const selected = p.id === plan;
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => handleSelectPlan(p.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all relative ${
                          selected
                            ? "bg-[#111111] border-[#7C3AED] text-white"
                            : "bg-[#050505] border-[#1C1C1C] text-zinc-400 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold uppercase">{p.name}</span>
                          {p.recommended && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#7C3AED]/20 text-[#A78BFA]">
                              POPULAR
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-lg font-extrabold text-white mt-1">
                          {formatBRL(p.basePrice)}
                          <span className="text-[10px] font-normal text-zinc-500">/mês</span>
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-1">
                          {p.includedSeats} {p.includedSeats === 1 ? "usuário incluso" : "usuários inclusos"}
                        </p>
                        <p className="text-[10px] font-mono text-emerald-400 mt-0.5">
                          + {formatBRL(p.extraSeatPrice)}/usuário extra
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantidade de Usuários (Licenças) */}
              <div className="p-4 rounded-xl bg-[#050505] border border-[#1C1C1C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-white">
                    <Users className="w-4 h-4 text-[#7C3AED]" />
                    <span>QUANTIDADE DE USUÁRIOS (LICENÇAS)</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    {billing.includedSeats} incluso(s) no {billing.plan.name}
                    {billing.extraSeats > 0
                      ? ` + ${billing.extraSeats} extra(s) × ${formatBRL(billing.extraSeatPrice)}`
                      : " · você pode adicionar mais depois"}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-[#0A0A0A] border border-[#1C1C1C] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setSeats((s) => Math.max(billing.includedSeats, s - 1))}
                      className="w-7 h-7 rounded-lg bg-[#111111] hover:bg-[#1C1C1C] text-white font-mono text-sm font-bold"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-mono text-sm font-bold text-white">
                      {billing.contractedSeats}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSeats((s) =>
                          billing.plan.maxAllowedSeats
                            ? Math.min(billing.plan.maxAllowedSeats, s + 1)
                            : s + 1
                        )
                      }
                      className="w-7 h-7 rounded-lg bg-[#111111] hover:bg-[#1C1C1C] text-white font-mono text-sm font-bold"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-right font-mono">
                    <span className="text-[10px] text-zinc-500 block">APÓS 14 DIAS</span>
                    <span className="text-sm font-extrabold text-emerald-400">
                      {formatBRL(billing.monthlyTotal)}/mês
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400">
                {billing.plan.highlights.map((h) => (
                  <span key={h} className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-400" />
                    {h}
                  </span>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-mono text-xs font-bold tracking-wider shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all"
          >
            <span>
              {loading
                ? "CRIANDO WORKSPACE..."
                : inviteInfo
                ? "ACEITAR CONVITE E ENTRAR"
                : `COMEÇAR 14 DIAS GRÁTIS (${billing.plan.name.toUpperCase()})`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="pt-3 border-t border-cyan-400/10 text-center text-xs text-zinc-400">
            Já tem conta?{" "}
            <Link href="/login" className="text-cyan-400 hover:underline font-semibold">
              Fazer login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CadastroPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050505]" />}>
      <CadastroForm />
    </Suspense>
  );
}
