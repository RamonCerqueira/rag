"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Github,
  Calendar,
  Bot,
  Bell,
  Sparkles,
  Copy,
  Check,
  Play,
  ExternalLink,
  Settings2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { emitToast } from "@/components/ui/ToastContainer";

interface IntegrationConfig {
  githubEnabled: boolean;
  githubWebhookToken: string;
  githubWebhookSecret: string;
  githubRepo: string;
  githubUsername?: string;
  hasGithubToken?: boolean;
  lastGithubEventAt?: string | null;
  lastGithubEventSummary?: string | null;
  calendarEnabled: boolean;
  calendarFeedToken: string;
  aiEnabled: boolean;
  aiProvider: "local" | "openai" | "gemini" | "anthropic" | "groq" | "deepseek" | "openrouter";
  aiModel: string;
  hasAiApiKey: boolean;
  pushEnabled: boolean;
  discordWebhookUrl: string;
}

type ActiveModal = null | "github" | "calendar" | "ai" | "push";

export function IntegrationsPanel() {
  const [cfg, setCfg] = useState<IntegrationConfig | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form drafts
  const [githubRepo, setGithubRepo] = useState("");
  const [githubUsername, setGithubUsername] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [aiProvider, setAiProvider] = useState<IntegrationConfig["aiProvider"]>("local");
  const [aiModel, setAiModel] = useState("gpt-4o-mini");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiModelsList, setAiModelsList] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsSource, setModelsSource] = useState<string | null>(null);
  const [discordUrl, setDiscordUrl] = useState("");

  // Live test states
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{ provider: string; analysis: string } | null>(null);
  const [pushPerm, setPushPerm] = useState<string>("default");
  const [testingGithub, setTestingGithub] = useState(false);

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        setCfg(json.data);
        setGithubRepo(json.data.githubRepo || "");
        setGithubUsername(json.data.githubUsername || "");
        setAiProvider(json.data.aiProvider || "local");
        setAiModel(json.data.aiModel || "gpt-4o-mini");
        setDiscordUrl(json.data.discordWebhookUrl || "");
      }
    } catch {}
  }, []);

  useEffect(() => {
    void loadConfig();
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushPerm(Notification.permission);
    }
  }, [loadConfig]);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://rag.genioplay.com.br";

  const githubWebhookUrl = cfg
    ? `${origin}/api/webhooks/github/${cfg.githubWebhookToken}`
    : "";
  const calendarIcsUrl = cfg
    ? `${origin}/api/integrations/calendar/${cfg.calendarFeedToken}.ics`
    : "";

  const copyText = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    emitToast("Copiado para a área de transferência!", "info");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const savePartial = async (patch: Record<string, unknown>, successMsg = "Integração atualizada!") => {
    setSaving(true);
    try {
      const res = await fetch("/api/integrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setCfg(json.data);
        setAiApiKey("");
        setGithubToken("");
        emitToast(successMsg);
      } else {
        emitToast(json.error || "Erro ao salvar integração", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSimulateGithub = async () => {
    if (!cfg) return;
    setTestingGithub(true);
    try {
      if (!cfg.githubEnabled) {
        await savePartial({ githubEnabled: true, githubRepo }, "GitHub Webhook ativado!");
      }
      const res = await fetch(`/api/webhooks/github/${cfg.githubWebhookToken}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-github-event": "pull_request",
          "x-rag-simulate": "1",
        },
        body: JSON.stringify({
          action: "opened",
          repository: { full_name: githubRepo || "RamonCerqueira/rag" },
          pull_request: {
            number: 42,
            title: "feat: integração de webhooks e automação de sprint",
            body: "PR simulado pelo painel de configurações do R.A.G.",
          },
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        emitToast("Evento PR simulado recebido com sucesso!");
        await loadConfig();
      } else {
        emitToast(json.error || "Falha ao simular webhook", "error");
      }
    } finally {
      setTestingGithub(false);
    }
  };

  const fetchModelsForProvider = useCallback(
    async (provider: IntegrationConfig["aiProvider"], keyOverride?: string) => {
      if (provider === "local") {
        setAiModelsList(["rag-smart-v1"]);
        setAiModel("rag-smart-v1");
        setModelsSource("local");
        return;
      }
      setLoadingModels(true);
      try {
        const res = await fetch("/api/integrations/ai/models", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, apiKey: keyOverride ?? aiApiKey }),
        });
        const json = await res.json();
        if (res.ok && json.success && Array.isArray(json.models)) {
          setAiModelsList(json.models);
          setModelsSource(json.source);
          if (json.models.length > 0 && !json.models.includes(aiModel)) {
            setAiModel(json.models[0]);
          }
          if (json.source === "live") {
            emitToast(`${json.models.length} modelos carregados ao vivo!`, "info");
          }
        }
      } finally {
        setLoadingModels(false);
      }
    },
    [aiApiKey, aiModel]
  );

  const handleRunAI = async () => {
    setAiLoading(true);
    setAiResult(null);
    try {
      const res = await fetch("/api/integrations/ai/analyze", { method: "POST" });
      const json = await res.json();
      if (res.ok && json.success) {
        setAiResult({ provider: json.provider, analysis: json.analysis });
        emitToast(`Análise concluída via ${json.provider}`);
      } else {
        emitToast(json.error || "Erro ao rodar Assistente IA", "error");
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleEnableAndTestPush = async () => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      await navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    if ("Notification" in window) {
      const perm = await Notification.requestPermission();
      setPushPerm(perm);

      if (perm === "granted") {
        await savePartial({ pushEnabled: true, discordWebhookUrl: discordUrl }, "Push PWA ativado!");
        const reg = await navigator.serviceWorker?.ready.catch(() => null);
        if (reg && "showNotification" in reg) {
          await reg.showNotification("R.A.G. Workspace ⚡", {
            body: "Notificações Push ativadas! Você receberá alertas de prazos e reuniões.",
            icon: "/icon-192.png",
          });
        } else {
          new Notification("R.A.G. Workspace ⚡", {
            body: "Notificações Push ativadas com sucesso!",
            icon: "/icon-192.png",
          });
        }
      } else {
        emitToast("Permissão de notificação bloqueada no navegador.", "error");
      }
    }

    await fetch("/api/integrations/push/test", { method: "POST" }).catch(() => {});
  };

  const cards = [
    {
      id: "github" as const,
      name: "GitHub Webhooks",
      desc: "Atualize status de tasks automaticamente a partir de PRs e merges.",
      icon: Github,
      active: Boolean(cfg?.githubEnabled),
      badge: cfg?.githubEnabled ? "Conectado" : "Configurar",
    },
    {
      id: "calendar" as const,
      name: "Google Calendar",
      desc: "Sincronize reuniões, dailies e prazos via feed iCalendar (.ics) em tempo real.",
      icon: Calendar,
      active: Boolean(cfg?.calendarEnabled),
      badge: cfg?.calendarEnabled ? "Sync Ativo" : "Configurar",
    },
    {
      id: "ai" as const,
      name: "Assistente IA",
      desc: "Copiloto de sprint, checklist automático e chat (OpenAI, Gemini, Claude, Groq, DeepSeek, OpenRouter).",
      icon: Bot,
      active: Boolean(cfg?.aiEnabled),
      badge:
        cfg?.aiProvider && cfg.aiProvider !== "local"
          ? cfg.aiProvider.toUpperCase()
          : "Ativo (Local)",
    },
    {
      id: "push" as const,
      name: "Notificações Push (PWA)",
      desc: "Alertas no celular/desktop e canal Discord para prazos e compromissos.",
      icon: Bell,
      active: Boolean(cfg?.pushEnabled || pushPerm === "granted"),
      badge: cfg?.pushEnabled || pushPerm === "granted" ? "PWA Ativo" : "Ativar Push",
    },
  ];

  return (
    <>
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
              Integrações & Recursos
            </h3>
          </div>
          <span className="text-[10px] font-mono text-zinc-500">
            CLIQUE PARA CONFIGURAR OU TESTAR
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {cards.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => setActiveModal(item.id)}
                className="text-left p-4 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 hover:border-cyan-400/30 flex items-start gap-3.5 transition-all group"
              >
                <div className="w-9 h-9 rounded-xl bg-white/5 group-hover:bg-cyan-500/10 flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                  <Icon className="w-4 h-4 text-indigo-400 group-hover:text-cyan-300 transition-colors" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-white truncate">{item.name}</h4>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border whitespace-nowrap ${
                        item.active
                          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                          : "bg-cyan-500/10 text-cyan-300 border-cyan-500/20"
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{item.desc}</p>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-cyan-400/80 mt-2">
                    <Settings2 className="w-3 h-3" />
                    Abrir fluxo de configuração →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* MODAL 1: GITHUB WEBHOOKS */}
      <Modal
        isOpen={activeModal === "github"}
        onClose={() => setActiveModal(null)}
        title="GITHUB WEBHOOKS // AUTOMAÇÃO DE PR & MERGE"
        description="Mova tasks automaticamente para Em Revisão ao abrir PR e para Concluído ao fazer merge."
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="font-semibold text-white">Ativar receptor de Webhooks do GitHub</span>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void savePartial({ githubEnabled: !cfg?.githubEnabled, githubRepo })
              }
              className={`px-3 py-1 rounded-lg font-mono text-xs font-bold border ${
                cfg?.githubEnabled
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-white/5 text-zinc-400 border-white/10"
              }`}
            >
              {cfg?.githubEnabled ? "ATIVO" : "DESATIVADO"}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[11px] text-zinc-400">1. PAYLOAD URL (cole no GitHub)</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={githubWebhookUrl}
                className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-[11px] text-cyan-300"
              />
              <button
                type="button"
                onClick={() => void copyText("gh-url", githubWebhookUrl)}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"
              >
                {copiedKey === "gh-url" ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[11px] text-zinc-400">2. SECRET (assinatura HMAC SHA-256)</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={cfg?.githubWebhookSecret || ""}
                className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-[11px] text-indigo-300"
              />
              <button
                type="button"
                onClick={() => void copyText("gh-sec", cfg?.githubWebhookSecret || "")}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"
              >
                {copiedKey === "gh-sec" ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-mono text-[11px] text-zinc-400">USUÁRIO / ORG GITHUB</label>
              <input
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                placeholder="Ex: RamonCerqueira"
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[11px] text-zinc-400">REPOSITÓRIO PRINCIPAL</label>
              <input
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="Ex: RamonCerqueira/rag"
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[11px] text-zinc-400">
              TOKEN GITHUB (PAT — OPCIONAL PARA IMPORTAR REPOS PRIVADOS){" "}
              {cfg?.hasGithubToken ? "· CONFIGURADO" : ""}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder={cfg?.hasGithubToken ? "•••••••••••• (já salvo)" : "ghp_... ou github_pat_..."}
                className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void savePartial({
                    githubEnabled: true,
                    githubRepo,
                    githubUsername,
                    githubAccessToken: githubToken || undefined,
                  })
                }
                className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono font-bold"
              >
                SALVAR
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1 text-[11px] text-zinc-400">
            <p className="text-zinc-200 font-semibold">Como configurar no GitHub (1 minuto):</p>
            <p>1. Abra seu repositório → <strong>Settings → Webhooks → Add webhook</strong>.</p>
            <p>2. Cole a <strong>Payload URL</strong>, selecione <code>application/json</code> e cole o <strong>Secret</strong>.</p>
            <p>3. Marque <strong>Pull requests</strong> e <strong>Pushes</strong>. Cite o título ou ID da task no PR!</p>
          </div>

          {cfg?.lastGithubEventSummary && (
            <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/20 font-mono text-[11px] text-emerald-300">
              Último evento: {cfg.lastGithubEventSummary}
            </div>
          )}

          <button
            type="button"
            disabled={testingGithub}
            onClick={() => void handleSimulateGithub()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/30 font-mono font-bold"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{testingGithub ? "SIMULANDO..." : "SIMULAR EVENTO DE PR AGORA"}</span>
          </button>
        </div>
      </Modal>

      {/* MODAL 2: GOOGLE CALENDAR */}
      <Modal
        isOpen={activeModal === "calendar"}
        onClose={() => setActiveModal(null)}
        title="GOOGLE CALENDAR // SYNC EM TEMPO REAL (.ICS)"
        description="Assine sua agenda do R.A.G. no Google Calendar, Apple Calendar ou Outlook."
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="font-semibold text-white">Ativar Feed iCalendar (.ics) do Workspace</span>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePartial({ calendarEnabled: !cfg?.calendarEnabled })}
              className={`px-3 py-1 rounded-lg font-mono text-xs font-bold border ${
                cfg?.calendarEnabled
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-white/5 text-zinc-400 border-white/10"
              }`}
            >
              {cfg?.calendarEnabled ? "ATIVO" : "DESATIVADO"}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[11px] text-zinc-400">URL DE ASSINATURA DO CALENDÁRIO (.ICS)</label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={calendarIcsUrl}
                className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-[11px] text-cyan-300"
              />
              <button
                type="button"
                onClick={() => void copyText("cal-url", calendarIcsUrl)}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"
              >
                {copiedKey === "cal-url" ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1 text-[11px] text-zinc-400">
            <p className="text-zinc-200 font-semibold">Como conectar no Google Calendar:</p>
            <p>1. Ative o feed acima e copie a URL <code>.ics</code>.</p>
            <p>2. Abra o Google Calendar → clique no <strong>+</strong> em <strong>Outros calendários → A partir do URL</strong>.</p>
            <p>3. Cole o link e clique em <strong>Adicionar agenda</strong> — reuniões e prazos sincronizam automaticamente!</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={`https://calendar.google.com/calendar/u/0/r/settings/addbyurl`}
              target="_blank"
              rel="noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/30 font-mono font-bold"
            >
              <span>ABRIR GOOGLE CALENDAR</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {cfg?.calendarEnabled && (
              <a
                href={calendarIcsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10 font-mono font-bold"
              >
                BAIXAR .ICS
              </a>
            )}
          </div>
        </div>
      </Modal>

      {/* MODAL 3: ASSISTENTE IA */}
      <Modal
        isOpen={activeModal === "ai"}
        onClose={() => setActiveModal(null)}
        title="ASSISTENTE IA // PROVEDORES & MODELOS"
        description="Use o motor local grátis ou conecte OpenAI, Gemini, Claude, Groq, DeepSeek ou OpenRouter com busca automática de modelos."
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-mono text-[11px] text-zinc-400">PROVEDOR DE IA</label>
              <select
                value={aiProvider}
                onChange={(e) => {
                  const p = e.target.value as IntegrationConfig["aiProvider"];
                  setAiProvider(p);
                  void fetchModelsForProvider(p, "");
                }}
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white"
              >
                <option value="local">Motor Inteligente R.A.G. (Grátis / Local)</option>
                <option value="openai">OpenAI (GPT-4o / o4-mini)</option>
                <option value="gemini">Google Gemini (2.5 / 2.0 Flash)</option>
                <option value="anthropic">Anthropic Claude (Sonnet / Haiku)</option>
                <option value="groq">Groq (Llama 3.3 / Mixtral)</option>
                <option value="deepseek">DeepSeek (Chat / Reasoner)</option>
                <option value="openrouter">OpenRouter (100+ modelos)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] text-zinc-400">
                  MODELO {modelsSource === "live" ? "(AO VIVO)" : ""}
                </label>
                {aiProvider !== "local" && (
                  <button
                    type="button"
                    disabled={loadingModels}
                    onClick={() => void fetchModelsForProvider(aiProvider)}
                    className="text-[10px] font-mono text-cyan-400 hover:underline"
                  >
                    {loadingModels ? "Buscando..." : "↻ Buscar modelos"}
                  </button>
                )}
              </div>
              {aiModelsList.length > 0 && aiProvider !== "local" ? (
                <select
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white"
                >
                  {aiModelsList.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                  disabled={aiProvider === "local"}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white disabled:opacity-40"
                />
              )}
            </div>
          </div>

          {aiProvider !== "local" && (
            <div className="space-y-1.5">
              <label className="font-mono text-[11px] text-zinc-400">
                API KEY {cfg?.hasAiApiKey ? "(JÁ CONFIGURADA — digite para trocar)" : ""}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={aiApiKey}
                  onChange={(e) => setAiApiKey(e.target.value)}
                  onBlur={() => {
                    if (aiApiKey.trim().length > 10) {
                      void fetchModelsForProvider(aiProvider, aiApiKey.trim());
                    }
                  }}
                  placeholder={
                    aiProvider === "gemini"
                      ? "AIza..."
                      : aiProvider === "anthropic"
                      ? "sk-ant-..."
                      : aiProvider === "groq"
                      ? "gsk_..."
                      : "sk-..."
                  }
                  className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white"
                />
                <button
                  type="button"
                  disabled={loadingModels}
                  onClick={() => void fetchModelsForProvider(aiProvider, aiApiKey.trim())}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-mono text-[11px] text-cyan-300 shrink-0"
                >
                  {loadingModels ? "..." : "CARREGAR"}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void savePartial({
                  aiEnabled: true,
                  aiProvider,
                  aiModel,
                  aiApiKey: aiApiKey || undefined,
                })
              }
              className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono font-bold"
            >
              SALVAR CONFIGURAÇÃO
            </button>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void handleRunAI()}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/30 font-mono font-bold"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{aiLoading ? "ANALISANDO SPRINT..." : "ANALISAR BACKLOG & SPRINT AGORA"}</span>
            </button>
          </div>

          {aiResult && (
            <div className="p-4 rounded-xl bg-black/60 border border-cyan-400/25 space-y-2">
              <span className="text-[10px] font-mono text-cyan-300 uppercase font-bold">
                RESPOSTA · {aiResult.provider}
              </span>
              <pre className="whitespace-pre-wrap font-mono text-[11px] text-zinc-200 leading-relaxed">
                {aiResult.analysis}
              </pre>
            </div>
          )}
        </div>
      </Modal>

      {/* MODAL 4: NOTIFICAÇÕES PUSH (PWA) & DISCORD */}
      <Modal
        isOpen={activeModal === "push"}
        onClose={() => setActiveModal(null)}
        title="NOTIFICAÇÕES PUSH (PWA) & DISCORD"
        description="Ative alertas nativos neste dispositivo e receba avisos no canal Discord da equipe."
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
            <div>
              <p className="font-semibold text-white">Permissão do Navegador / Celular (PWA)</p>
              <p className="text-[11px] text-zinc-400 font-mono">
                Status atual:{" "}
                <strong className={pushPerm === "granted" ? "text-emerald-400" : "text-amber-400"}>
                  {pushPerm === "granted" ? "AUTORIZADO" : pushPerm === "denied" ? "BLOQUEADO" : "PENDENTE"}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleEnableAndTestPush()}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-mono font-bold"
            >
              ATIVAR & TESTAR PUSH
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono text-[11px] text-zinc-400">
              DISCORD WEBHOOK DA SQUAD (OPCIONAL)
            </label>
            <div className="flex items-center gap-2">
              <input
                value={discordUrl}
                onChange={(e) => setDiscordUrl(e.target.value)}
                placeholder="https://discord.com/api/webhooks/..."
                className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 font-mono text-xs text-white"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePartial({ discordWebhookUrl: discordUrl })}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono font-bold"
              >
                SALVAR
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
