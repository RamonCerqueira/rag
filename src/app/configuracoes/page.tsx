"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import {
  Settings,
  Keyboard,
  Sparkles,
  Bot,
  Calendar,
  Github,
  Bell,
  ShieldCheck,
  Building2,
  Crown,
  LogOut,
  Sliders,
  Trash2,
} from "lucide-react";
import { getPlanConfig } from "@/lib/plans";
import { emitToast } from "@/components/ui/ToastContainer";

const PREFS_KEY = "rag_user_prefs_v1";

interface UserPrefs {
  defaultFocusMin: 25 | 50;
  celebrationConfetti: boolean;
  compactMode: boolean;
}

export default function ConfiguracoesPage() {
  const router = useRouter();
  const [user, setUser] = useState(RAGStore.getUser());
  const [org, setOrg] = useState(RAGStore.getOrganization());
  const [isBusy, setIsBusy] = useState(false);

  const [prefs, setPrefs] = useState<UserPrefs>({
    defaultFocusMin: 25,
    celebrationConfetti: true,
    compactMode: false,
  });

  useEffect(() => {
    const sync = () => {
      setUser(RAGStore.getUser());
      setOrg(RAGStore.getOrganization());
    };
    sync();

    try {
      const saved = window.localStorage.getItem(PREFS_KEY);
      if (saved) setPrefs((prev) => ({ ...prev, ...JSON.parse(saved) }));
    } catch {}

    return subscribeToStore(sync);
  }, []);

  const updatePref = <K extends keyof UserPrefs>(key: K, value: UserPrefs[K]) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {}
    emitToast("Preferência salva", "info");
  };

  const handleLogout = async () => {
    await RAGStore.logout();
    router.push("/login");
    router.refresh();
  };

  const planCfg = getPlanConfig(org?.plan);
  const canManage = !org || org.myRole === "OWNER" || org.myRole === "ADMIN";

  const shortcuts = [
    { key: "N", desc: "Nova task ou captura rápida" },
    { key: "E", desc: "Novo evento na agenda" },
    { key: "I", desc: "Nova ideia no lab" },
    { key: "F", desc: "Abrir / Iniciar Modo Foco" },
    { key: "T", desc: "Ir para Tarefas" },
    { key: "P", desc: "Ir para Projetos" },
    { key: "A", desc: "Ir para Agenda" },
    { key: "CTRL + K", desc: "Busca global e Central de Comandos" },
  ];

  const integrations = [
    {
      name: "GitHub Webhooks",
      desc: "Atualize status de tasks automaticamente a partir de PRs e merges.",
      icon: Github,
      status: planCfg.features.webhooks ? "Disponível" : "Plano Studio",
    },
    {
      name: "Google Calendar",
      desc: "Sincronização bidirecional de reuniões, dailies e entregas.",
      icon: Calendar,
      status: "Em breve",
    },
    {
      name: "Assistente IA",
      desc: "Priorização inteligente de backlog e resumo semanal da sprint.",
      icon: Bot,
      status: "Em breve",
    },
    {
      name: "Notificações Push (PWA)",
      desc: "Alertas no celular para prazos e compromissos do dia.",
      icon: Bell,
      status: "PWA Ativo",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="border-b border-white/5 pb-4">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-400" />
          <h1 className="font-mono text-xl font-bold text-white uppercase tracking-wider">
            CONFIGURAÇÕES // CONTA & PREFERÊNCIAS
          </h1>
        </div>
        <p className="text-xs text-zinc-400 mt-1">
          Gerencie seu perfil, preferências de produtividade, atalhos e integrações do workspace.
        </p>
      </div>

      {/* Perfil do Usuário */}
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-indigo-500/20">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center text-white text-xl font-bold shadow-glow">
            {(user.name || "R").charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{user.name}</h2>
            <p className="text-xs text-zinc-400 font-mono">{user.email}</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {org?.myRole || user.role}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                <ShieldCheck className="w-3 h-3" />
                Sessão Segura
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 font-mono text-xs font-semibold self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>SAIR DA CONTA</span>
        </button>
      </div>

      {/* Workspace & Plano */}
      {org && (
        <div className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white">{org.name}</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#7C3AED]/20 text-[#C4B5FD] border border-[#7C3AED]/30 uppercase">
                  Plano {planCfg.name}
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono mt-0.5">
                {org.maxSeats} licença(s) contratada(s) · {org.segment || "Workspace"}
              </p>
            </div>
          </div>

          <Link
            href="/equipe"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono text-xs font-bold self-start sm:self-auto"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>GERENCIAR EQUIPE & PLANO</span>
          </Link>
        </div>
      )}

      {/* Preferências de Produtividade */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
            Preferências de Produtividade
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">Bloco padrão de Foco</p>
              <p className="text-[11px] text-zinc-500">Tempo inicial no cronômetro</p>
            </div>
            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-lg border border-white/10 font-mono text-xs">
              <button
                onClick={() => updatePref("defaultFocusMin", 25)}
                className={`px-2.5 py-1 rounded ${
                  prefs.defaultFocusMin === 25 ? "bg-[#7C3AED] text-white font-bold" : "text-zinc-400"
                }`}
              >
                25m
              </button>
              <button
                onClick={() => updatePref("defaultFocusMin", 50)}
                className={`px-2.5 py-1 rounded ${
                  prefs.defaultFocusMin === 50 ? "bg-[#7C3AED] text-white font-bold" : "text-zinc-400"
                }`}
              >
                50m
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">Celebração ao concluir</p>
              <p className="text-[11px] text-zinc-500">Micro-efeito visual ao fechar tasks</p>
            </div>
            <button
              onClick={() => updatePref("celebrationConfetti", !prefs.celebrationConfetti)}
              className={`px-3 py-1 rounded-lg font-mono text-xs font-bold border ${
                prefs.celebrationConfetti
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-white/5 text-zinc-500 border-white/10"
              }`}
            >
              {prefs.celebrationConfetti ? "ATIVO" : "DESLIGADO"}
            </button>
          </div>
        </div>
      </div>

      {/* Atalhos Globais */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-indigo-400" />
          <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
            Atalhos Globais de Teclado
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {shortcuts.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5"
            >
              <span className="text-xs text-zinc-300">{s.desc}</span>
              <kbd className="px-2 py-1 rounded-lg bg-white/10 font-mono text-xs font-bold text-indigo-300 border border-white/10">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>

      {/* Integrações */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
            Integrações & Recursos
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {integrations.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex items-start gap-3.5"
              >
                <div className="w-8 h-8 rounded-xl bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-white truncate">{item.name}</h4>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 whitespace-nowrap">
                      {item.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Zona de Perigo (apenas Owner / Admin) */}
      {canManage && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-950/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-xs font-mono font-bold text-rose-300 uppercase tracking-wider">
              Zona de Perigo (Owner / Admin)
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Limpa todas as tasks, projetos, agenda, ideias e sessões de foco apenas deste workspace.
            </p>
          </div>
          <button
            disabled={isBusy}
            onClick={async () => {
              if (
                confirm(
                  "Tem certeza? Todas as tasks, projetos, eventos e ideias deste workspace serão apagados permanentemente."
                )
              ) {
                setIsBusy(true);
                await RAGStore.clearAll();
                emitToast("Workspace limpo com sucesso");
                setTimeout(() => window.location.reload(), 800);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-50 text-rose-300 font-mono text-xs font-bold border border-rose-500/30 shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>LIMPAR WORKSPACE</span>
          </button>
        </div>
      )}
    </div>
  );
}
