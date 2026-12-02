"use client";

import { useState, useEffect, useCallback } from "react";
import { RAGStore } from "@/lib/storage";
import {
  Settings,
  Keyboard,
  RotateCcw,
  Sparkles,
  Bot,
  Calendar,
  Github,
  Bell,
  ShieldCheck,
  RefreshCw,
  Database,
} from "lucide-react";
import { triggerTaskCelebration } from "@/components/ui/Confetti";

interface HealthStatus {
  loading: boolean;
  connected: boolean;
  latencyMs?: number;
  error?: string;
  counts?: {
    tasks: number;
    projects: number;
    events: number;
    ideas: number;
    focusSessions: number;
    journalEntries: number;
  };
}

export default function ConfiguracoesPage() {
  const [isResetDone, setIsResetDone] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [health, setHealth] = useState<HealthStatus>({
    loading: true,
    connected: false,
  });
  const user = RAGStore.getUser();

  const checkHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = await res.json();
      setHealth({
        loading: false,
        connected: Boolean(data.connected),
        latencyMs: data.latencyMs,
        counts: data.counts,
        error: data.error,
      });
    } catch {
      setHealth({
        loading: false,
        connected: false,
        error: "Não foi possível consultar /api/health",
      });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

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
      name: "OpenAI / Claude API",
      desc: "Preparado para parser semântico e assistente de priorização",
      icon: Bot,
      status: "Arquitetado",
    },
    {
      name: "Sync Google Calendar",
      desc: "Exportação e sincronização bidirecional de eventos",
      icon: Calendar,
      status: "Pronto p/ Chave",
    },
    {
      name: "Webhooks do GitHub",
      desc: "Commits e issues vinculados às tasks dos projetos",
      icon: Github,
      status: "Pronto p/ Chave",
    },
    {
      name: "Notificações Push (PWA)",
      desc: "Alertas no celular de compromissos e tasks atrasadas",
      icon: Bell,
      status: "PWA Ativo",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Cabeçalho */}
      <div className="border-b border-white/5 pb-4">
        <div className="flex items-center gap-2">
          <Settings className="w-6 h-6 text-indigo-400" />
          <h1 className="text-2xl font-bold text-white tracking-tight">Configurações & Sistema</h1>
        </div>
        <p className="text-xs text-zinc-400 mt-1">
          Preferências operacionais, atalhos de teclado, status real do PostgreSQL e gestão do ambiente.
        </p>
      </div>

      {/* Card de Perfil */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-indigo-500/20">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center text-white text-xl font-bold shadow-glow">
            R
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{user.name}</h2>
            <p className="text-xs text-zinc-400">{user.email}</p>
            <span className="inline-block mt-1 text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              {user.role}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
            <ShieldCheck className="w-4 h-4" />
            Sessão Ativa
          </span>
        </div>
      </div>

      {/* Status Real do PostgreSQL (VPS) */}
      <div className="glass-card rounded-3xl p-6 space-y-4 border-indigo-500/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <Database className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Banco de Dados PostgreSQL (VPS)
              </h3>
              <p className="text-xs text-zinc-400">
                Prisma ORM conectado diretamente às rotas `/api/*` com cache otimista no navegador.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-mono font-medium px-3 py-1 rounded-xl border ${
                health.loading
                  ? "text-amber-300 bg-amber-500/10 border-amber-500/20"
                  : health.connected
                  ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                  : "text-rose-400 bg-rose-500/10 border-rose-500/20"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                  health.loading
                    ? "bg-amber-400"
                    : health.connected
                    ? "bg-emerald-400"
                    : "bg-rose-400"
                }`}
              />
              {health.loading
                ? "Testando ping..."
                : health.connected
                ? `Online (${health.latencyMs}ms)`
                : "Offline (Cache Local)"}
            </span>

            <button
              onClick={() => void checkHealth()}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 transition-colors"
              title="Testar conexão com PostgreSQL"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${health.loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {health.connected && health.counts ? (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono text-xs">
            {[
              { label: "Tasks", value: health.counts.tasks },
              { label: "Projetos", value: health.counts.projects },
              { label: "Eventos", value: health.counts.events },
              { label: "Ideias", value: health.counts.ideas },
              { label: "Foco", value: health.counts.focusSessions },
              { label: "Diário", value: health.counts.journalEntries },
            ].map((item) => (
              <div
                key={item.label}
                className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-center"
              >
                <span className="text-[10px] text-zinc-500 block uppercase">{item.label}</span>
                <span className="text-base font-bold text-indigo-300">{item.value}</span>
              </div>
            ))}
          </div>
        ) : (
          !health.loading && (
            <div className="p-3 rounded-2xl bg-rose-950/20 border border-rose-500/20 text-xs font-mono text-rose-300">
              [!] PostgreSQL ainda não acessível neste ambiente. Configure a variável{" "}
              <code className="text-white">DATABASE_URL</code> apontando para a VPS e rode o push do schema.
            </div>
          )
        )}

        <div className="pt-1 text-xs text-zinc-400 space-y-1 font-mono">
          <p className="text-[11px] text-zinc-500">Comandos de deploy para subir o banco na VPS:</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
              <span className="text-indigo-300 block font-semibold">npm run db:push</span>
              <span className="text-[10px] text-zinc-500">Sincroniza as tabelas no Postgres</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
              <span className="text-indigo-300 block font-semibold">npm run db:seed</span>
              <span className="text-[10px] text-zinc-500">Cria o usuário inicial Ramon</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
              <span className="text-indigo-300 block font-semibold">npm run db:studio</span>
              <span className="text-[10px] text-zinc-500">Abre o painel visual do banco</span>
            </div>
          </div>
        </div>
      </div>

      {/* Atalhos Globais */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Keyboard className="w-5 h-5 text-indigo-400" />
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            Atalhos Globais de Teclado
          </h3>
        </div>
        <p className="text-xs text-zinc-400">
          Navegue e crie itens sem tirar a mão do teclado em qualquer tela (sem conflitar com Ctrl+C/F/A).
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          {shortcuts.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5"
            >
              <span className="text-xs text-zinc-300">{s.desc}</span>
              <kbd className="px-2 py-1 rounded-lg bg-white/10 font-mono text-xs font-bold text-indigo-300 border border-white/10 shadow-sm">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>

      {/* Integrações */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-cyan-400" />
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            Integrações & Expansões
          </h3>
        </div>
        <p className="text-xs text-zinc-400">
          Módulos desacoplados na arquitetura prontos para plugar chaves de API.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {integrations.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-start gap-3.5"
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

      {/* Gerenciamento de Dados */}
      <div className="glass-card rounded-3xl p-6 space-y-4 border-white/10">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
          Gerenciamento de Dados & Ambiente
        </h3>
        <p className="text-xs text-zinc-400 leading-relaxed">
          As ações abaixo sincronizam tanto o cache local quanto o PostgreSQL conectado na VPS:
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            disabled={isBusy}
            onClick={async () => {
              if (confirm("Confirmar limpeza total? Todas as listas e tabelas do banco ficarão zeradas.")) {
                setIsBusy(true);
                await RAGStore.clearAll();
                triggerTaskCelebration();
                setIsResetDone(true);
                setTimeout(() => {
                  setIsResetDone(false);
                  window.location.reload();
                }, 1000);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Zerar Tudo (Ambiente Limpo)</span>
          </button>

          <button
            disabled={isBusy}
            onClick={async () => {
              if (confirm("Deseja carregar o pacote completo de dados de exemplo?")) {
                setIsBusy(true);
                await RAGStore.loadDemoData();
                triggerTaskCelebration();
                setIsResetDone(true);
                setTimeout(() => {
                  setIsResetDone(false);
                  window.location.reload();
                }, 1000);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-50 text-zinc-300 hover:text-white text-xs font-semibold border border-white/10 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span>Carregar Dados de Exemplo</span>
          </button>
        </div>

        {isResetDone && (
          <span className="block mt-2 text-xs text-emerald-400 font-semibold font-mono">
            ✓ Operação concluída! Recarregando sistema...
          </span>
        )}
      </div>
    </div>
  );
}
