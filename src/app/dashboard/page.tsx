"use client";

import { useState, useEffect } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { 
  Project, 
  Task, 
  Event, 
  Idea, 
  FocusSession, 
  RadarItem 
} from "@/types/rag.types";
import { 
  Clock, 
  Calendar, 
  Flame, 
  Video, 
  ExternalLink, 
  FolderKanban, 
  Play, 
  Check,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Terminal,
  Activity,
  Layers,
  Cpu
} from "lucide-react";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import { formatMinutes, getLocalDateStr, getCurrentTimeStr } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { TechTerminal } from "@/components/ui/TechTerminal";

export default function DashboardPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [radarItems, setRadarItems] = useState<RadarItem[]>([]);
  const [syncStatus, setSyncStatus] = useState(RAGStore.getSyncState().status);
  const [scope, setScope] = useState<"mine" | "team">("mine");
  const [currentTime, setCurrentTime] = useState("");

  const loadData = () => {
    setTasks(RAGStore.getTasks());
    setProjects(RAGStore.getProjects());
    setEvents(RAGStore.getEvents());
    setIdeas(RAGStore.getIdeas());
    setFocusSessions(RAGStore.getFocusSessions());
    setRadarItems(RAGStore.getRadarItems());
    setSyncStatus(RAGStore.getSyncState().status);
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);

    const updateClock = () => {
      const d = new Date();
      const h = d.getHours().toString().padStart(2, "0");
      const m = d.getMinutes().toString().padStart(2, "0");
      const s = d.getSeconds().toString().padStart(2, "0");
      setCurrentTime(`${h}:${m}:${s}`);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);

    return () => {
      unsub();
      clearInterval(timer);
    };
  }, []);

  const todayStr = getLocalDateStr();
  const nowTimeStr = getCurrentTimeStr();

  // Saudação dinâmica conforme horário local
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "BOM DIA" : hour < 18 ? "BOA TARDE" : "BOA NOITE";

  // Data formatada em PT-BR no estilo Mission Control
  const d = new Date();
  const months = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
  const days = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  const missionDate = `${d.getDate().toString().padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()} · ${days[d.getDay()]}`;

  const currentUser = RAGStore.getUser();
  const firstName = (currentUser.name || "DEV").split(" ")[0].toUpperCase();
  const scopedTasks =
    scope === "team"
      ? tasks
      : tasks.filter((t) => !t.assigneeId || t.assigneeId === currentUser.id);
  const scopedFocus =
    scope === "team"
      ? focusSessions
      : focusSessions.filter((f) => !f.userId || f.userId === currentUser.id);

  // Métricas
  const todayTasks = scopedTasks.filter((t) => t.dueDate === todayStr);
  const completedTodayTasks = todayTasks.filter((t) => t.status === "CONCLUIDO");
  const delayedTasks = scopedTasks.filter((t) => {
    if (!t.dueDate || t.status === "CONCLUIDO" || t.status === "ARQUIVADO") return false;
    return t.dueDate < todayStr;
  });

  const todayFocusMinutes = scopedFocus
    .filter((f) => f.startedAt.startsWith(todayStr))
    .reduce((acc, f) => acc + f.durationMin, 0);

  const activeProjects = projects.filter((p) => p.status === "ATIVO");

  // Cálculo de ritmo (momentum)
  const momentum = todayTasks.length > 0
    ? Math.round((completedTodayTasks.length / todayTasks.length) * 100)
    : scopedTasks.length > 0 ? 0 : 100;

  // Medidor em blocos: ████████████░░
  const totalBlocks = 16;
  const filledBlocks = Math.round((momentum / 100) * totalBlocks);
  const blockMeter = "█".repeat(filledBlocks) + "░".repeat(Math.max(0, totalBlocks - filledBlocks));

  // Tarefa atual em andamento
  const currentTask =
    scopedTasks.find((t) => t.status === "EM_ANDAMENTO") ||
    scopedTasks.find((t) => t.status === "A_FAZER" && t.dueDate === todayStr);

  const currentTaskProject = currentTask?.projectId
    ? projects.find((p) => p.id === currentTask.projectId)
    : undefined;

  // Próximo compromisso usando o horário atual real
  const upcomingEvent =
    events.find((e) => e.startDate === todayStr && !e.isDone && e.startTime >= nowTimeStr) ||
    events.find((e) => e.startDate >= todayStr && !e.isDone);

  const upcomingEventProject = upcomingEvent?.projectId
    ? projects.find((p) => p.id === upcomingEvent.projectId)
    : undefined;

  const handleCompleteTask = (id: string) => {
    RAGStore.updateTaskStatus(id, "CONCLUIDO");
    triggerTaskCelebration();
  };

  // Linhas de telemetria real em PT-BR + gírias tech
  const terminalLines = [
    `carregando módulos da agenda... [OK]`,
    `${todayTasks.length.toString().padStart(2, "0")} tasks na sprint de hoje · ${delayedTasks.length.toString().padStart(2, "0")} atrasadas`,
    `foco ativo: ${currentTaskProject ? currentTaskProject.name : "EM STANDBY"}`,
    syncStatus === "online"
      ? `postgres vps conectado · sync em tempo real [OK]`
      : syncStatus === "connecting"
      ? `conectando ao postgres... aguardando handshake`
      : `[!] postgres offline · rodando em cache local`,
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      {/* 1. CABEÇALHO DE CONTROLE */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#1C1C1C]">
        <div>
          <h1 className="font-mono font-bold text-xl sm:text-2xl text-[#F5F5F5] tracking-wide uppercase">
            {greeting}, {firstName}
          </h1>
          <div className="flex items-center gap-3 font-mono text-xs text-[#8A8A8A] mt-1">
            <span className="text-[#F5F5F5] font-semibold">{missionDate}</span>
            <span>·</span>
            <span className="text-[#7C3AED] font-bold">{currentTime || nowTimeStr}</span>
            <span>·</span>
            <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              BUILD: OK
            </span>
          </div>
        </div>

        {/* Status Pills + Alternância Minha Visão / Equipe */}
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
          <div className="inline-flex rounded-lg bg-[#0A0A0A] border border-[#1C1C1C] p-0.5">
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                scope === "mine" ? "bg-[#7C3AED] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              MINHA VISÃO
            </button>
            <button
              type="button"
              onClick={() => setScope("team")}
              className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                scope === "team" ? "bg-[#7C3AED] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              EQUIPE
            </button>
          </div>
          <span
            className={`px-2.5 py-1 rounded bg-[#0A0A0A] border border-[#1C1C1C] font-semibold ${
              syncStatus === "online"
                ? "text-emerald-400"
                : syncStatus === "connecting"
                ? "text-amber-400"
                : "text-zinc-400"
            }`}
          >
            {syncStatus === "online"
              ? "● PG ONLINE"
              : syncStatus === "connecting"
              ? "● CONECTANDO"
              : "● CACHE LOCAL"}
          </span>
          <span className="px-2.5 py-1 rounded bg-[#0A0A0A] border border-[#1C1C1C] text-[#7C3AED] font-semibold">
            ● MODO FOCO
          </span>
          <span className="px-2.5 py-1 rounded bg-[#0A0A0A] border border-[#1C1C1C] text-cyan-400 font-semibold">
            ● {activeProjects.length.toString().padStart(2, "0")} PROJETOS
          </span>
          {delayedTasks.length > 0 && (
            <span className="px-2.5 py-1 rounded bg-rose-950/20 border border-rose-500/30 text-rose-400 font-semibold">
              ● {delayedTasks.length.toString().padStart(2, "0")} ATRASADAS
            </span>
          )}
        </div>
      </div>

      {/* 2. CENTRAL DE COMANDO (PRÓXIMO COMPROMISSO & RITMO) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Card Próximo Compromisso (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 flex flex-col justify-between space-y-4 shadow-tech-sm hover:border-[#333333] transition-colors relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#7C3AED] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-ping" />
                PRÓXIMO // COMPROMISSO
              </span>
              <span className="text-[#8A8A8A]">
                {upcomingEvent
                  ? `${upcomingEvent.startDate === todayStr ? "HOJE" : upcomingEvent.startDate} ÀS ${upcomingEvent.startTime}`
                  : "AGENDA LIVRE"}
              </span>
            </div>

            {upcomingEvent ? (
              <div className="space-y-1">
                <div className="flex items-baseline gap-3">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-[#F5F5F5]">
                    {upcomingEvent.startTime}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-[#F5F5F5] truncate">
                    {upcomingEvent.title}
                  </h3>
                </div>
                {upcomingEventProject && (
                  <p className="text-xs font-mono text-[#8A8A8A] flex items-center gap-1.5 mt-1">
                    <span className="text-[#555555]">PROJ:</span>
                    <span className="text-[#7C3AED]">{upcomingEventProject.name}</span>
                  </p>
                )}
                {upcomingEvent.description && (
                  <p className="text-xs text-[#8A8A8A] line-clamp-1 mt-1 font-sans">
                    {upcomingEvent.description}
                  </p>
                )}
              </div>
            ) : (
              <div className="py-4 text-xs font-mono text-[#555555]">
                [OK] NENHUM COMPROMISSO IMINENTE NAS PRÓXIMAS HORAS
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#1C1C1C] text-xs font-mono">
            <span className="text-[11px] text-[#555555]">SALA / LINK</span>
            {upcomingEvent?.link ? (
              <a
                href={upcomingEvent.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] border border-[#1C1C1C] hover:border-[#7C3AED] transition-colors"
              >
                <Video className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>ENTRAR NA CALL</span>
                <ExternalLink className="w-3 h-3 text-[#555555]" />
              </a>
            ) : (
              <span className="text-[11px] text-[#555555]">SESSÃO LOCAL</span>
            )}
          </div>
        </div>

        {/* Ritmo & Velocity (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 flex flex-col justify-between space-y-4 shadow-tech-sm">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#8A8A8A]">
              RITMO // VELOCITY
            </span>
            <span className="text-emerald-400 font-bold">
              {momentum >= 70 ? "VOANDO" : momentum >= 40 ? "NO RITMO" : "AQUECENDO"}
            </span>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-mono font-extrabold text-[#F5F5F5] tracking-tight">
                {momentum}%
              </span>
              <span className="text-xs font-mono text-[#555555]">TAXA DE ENTREGA</span>
            </div>
            {/* Medidor em blocos */}
            <div className="font-mono text-sm tracking-widest text-[#7C3AED] mt-2 select-none overflow-hidden">
              {blockMeter}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#1C1C1C] text-[11px] font-mono text-[#8A8A8A]">
            <span>{completedTodayTasks.length} DE {todayTasks.length} TASKS HOJE</span>
            <span className="text-[#555555]">SESSÕES: {focusSessions.length}</span>
          </div>
        </div>
      </div>

      {/* 3. FAIXA DE MÉTRICAS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono select-none">
        {/* TAREFAS */}
        <div 
          onClick={() => router.push("/tarefas")}
          className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-colors"
        >
          <span className="text-[10px] text-[#555555] uppercase tracking-wider block font-semibold">
            TAREFAS
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] block mt-1">
            {todayTasks.length.toString().padStart(2, "0")}
          </span>
          <span className="text-[10px] text-[#8A8A8A] block mt-0.5">PARA HOJE</span>
        </div>

        {/* FOCO */}
        <div 
          onClick={() => router.push("/foco")}
          className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-colors"
        >
          <span className="text-[10px] text-[#555555] uppercase tracking-wider block font-semibold">
            FOCO
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-[#7C3AED] block mt-1">
            {formatMinutes(todayFocusMinutes)}
          </span>
          <span className="text-[10px] text-[#8A8A8A] block mt-0.5">ACUMULADO HOJE</span>
        </div>

        {/* PROJETOS */}
        <div 
          onClick={() => router.push("/projetos")}
          className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-colors"
        >
          <span className="text-[10px] text-[#555555] uppercase tracking-wider block font-semibold">
            PROJETOS
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] block mt-1">
            {projects.length.toString().padStart(2, "0")}
          </span>
          <span className="text-[10px] text-emerald-400 block mt-0.5">
            {activeProjects.length.toString().padStart(2, "0")} ATIVOS
          </span>
        </div>

        {/* RITMO */}
        <div 
          onClick={() => router.push("/relatorios")}
          className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-colors"
        >
          <span className="text-[10px] text-[#555555] uppercase tracking-wider block font-semibold">
            RITMO
          </span>
          <span className="text-2xl sm:text-3xl font-extrabold text-[#F5F5F5] block mt-1">
            {momentum}%
          </span>
          <span className="text-[10px] text-cyan-400 block mt-0.5">
            {momentum === 100 && tasks.length === 0 ? "TUDO ZERADO" : "NO TRILHO"}
          </span>
        </div>
      </div>

      {/* 4. LINHA DO TEMPO DE HOJE & TERMINAL DE TELEMETRIA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Esquerda: SPRINT DE HOJE (7 cols) */}
        <div className="lg:col-span-7 space-y-3 font-mono">
          <div className="flex items-center justify-between pb-2 border-b border-[#1C1C1C]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#F5F5F5] tracking-wider">
                HOJE // SPRINT DO DIA
              </span>
            </div>
            <button
              onClick={() => router.push("/hoje")}
              className="text-[11px] text-[#8A8A8A] hover:text-[#F5F5F5] transition-colors"
            >
              VER TIMELINE →
            </button>
          </div>

          <div className="space-y-1.5">
            {todayTasks.length === 0 ? (
              <div className="py-8 px-4 rounded-xl border border-dashed border-[#1C1C1C] text-center space-y-2">
                <p className="text-xs text-[#555555]">
                  [OK] NENHUMA TASK AGENDADA PARA HOJE // BACKLOG LIMPO
                </p>
                <button
                  onClick={() => router.push("/tarefas")}
                  className="px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-bold border border-[#1C1C1C]"
                >
                  [ + CRIAR TAREFA ]
                </button>
              </div>
            ) : (
              todayTasks.slice(0, 5).map((t) => {
              const isDone = t.status === "CONCLUIDO";
              const isCurrent = t.status === "EM_ANDAMENTO";
              const time = t.dueTime || "--:--";
              const proj = projects.find((p) => p.id === t.projectId);

              return (
                <div
                  key={t.id}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                    isCurrent
                      ? "bg-[#111111] border-[#7C3AED]/50 text-[#F5F5F5]"
                      : isDone
                      ? "bg-[#080808] border-[#1C1C1C]/60 text-[#555555]"
                      : "bg-[#0A0A0A] border-[#1C1C1C] text-[#8A8A8A] hover:border-[#333333]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-bold font-mono text-[#8A8A8A]">
                      {time}
                    </span>
                    <button
                      onClick={() => handleCompleteTask(t.id)}
                      className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] transition-colors ${
                        isDone
                          ? "bg-emerald-500 border-emerald-400 text-black font-bold"
                          : isCurrent
                          ? "border-[#7C3AED] text-[#7C3AED]"
                          : "border-[#333333] text-transparent hover:border-white"
                      }`}
                    >
                      {isDone ? "✓" : isCurrent ? "●" : "○"}
                    </button>
                    <span className={`text-xs font-medium truncate ${isDone ? "line-through text-[#555555]" : "text-[#F5F5F5]"}`}>
                      {t.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {proj && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black text-[#8A8A8A] border border-[#1C1C1C]">
                        {proj.name}
                      </span>
                    )}
                    {!isDone && (
                      <button
                        onClick={() => router.push(`/foco?taskId=${t.id}`)}
                        className="p-1 rounded bg-[#111111] hover:bg-[#7C3AED] text-[#8A8A8A] hover:text-white border border-[#1C1C1C] transition-colors"
                        title="Iniciar Foco"
                      >
                        <Play className="w-3 h-3 fill-current" />
                      </button>
                    )}
                  </div>
                </div>
              );
            }))}
          </div>
        </div>

        {/* Direita: TERMINAL DE TELEMETRIA & RADAR (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <TechTerminal
            endpoint="rag://sistema.telemetria"
            lines={terminalLines}
            status={
              syncStatus === "online"
                ? "POSTGRES VPS SINCRONIZADO"
                : syncStatus === "connecting"
                ? "CONECTANDO AO BANCO..."
                : "MODO LOCAL (SEM POSTGRES)"
            }
          />

          {/* Radar Rápido */}
          <div className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] p-4 space-y-3 font-mono">
            <div className="flex items-center justify-between pb-2 border-b border-[#1C1C1C] text-xs">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#8A8A8A] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                RADAR // ALERTAS
              </span>
              <button
                onClick={() => router.push("/radar")}
                className="text-[10px] text-[#7C3AED] hover:underline"
              >
                ABRIR RADAR →
              </button>
            </div>

            <div className="space-y-2">
              {radarItems.length === 0 ? (
                <p className="text-[11px] text-[#555555] py-2">
                  [OK] Nenhum alerta crítico no radar agora.
                </p>
              ) : (
                radarItems.slice(0, 2).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => router.push(item.actionUrl || "/radar")}
                    className="p-2.5 rounded-lg bg-[#050505] border border-[#1C1C1C] hover:border-[#333333] cursor-pointer transition-colors text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#F5F5F5]">
                      <span className="truncate">{item.title}</span>
                      <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-rose-950/30 text-rose-400 border border-rose-500/20">
                        {item.urgency}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#8A8A8A] line-clamp-1 mt-0.5 font-sans">
                      {item.description}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 5. PROJETOS // REPOSITÓRIOS */}
      <div className="space-y-3 font-mono">
        <div className="flex items-center justify-between pb-2 border-b border-[#1C1C1C]">
          <span className="text-xs font-bold text-[#F5F5F5] tracking-wider">
            PROJETOS // REPOSITÓRIOS ATIVOS
          </span>
          <button
            onClick={() => router.push("/projetos")}
            className="text-[11px] text-[#8A8A8A] hover:text-[#F5F5F5] transition-colors"
          >
            VER TODOS ({projects.length}) →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.slice(0, 3).map((p) => (
            <div
              key={p.id}
              onClick={() => router.push(`/projetos/${p.id}`)}
              className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-all space-y-3 group"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#F5F5F5] group-hover:text-[#7C3AED] transition-colors">
                    {p.name}
                  </h4>
                  <p className="text-[11px] text-[#8A8A8A] font-sans line-clamp-1 mt-0.5">
                    {p.description}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#F5F5F5]">
                  {p.progress}%
                </span>
              </div>

              {/* Barra de progresso */}
              <div className="w-full bg-[#111111] h-1.5 rounded-full overflow-hidden border border-[#1C1C1C]">
                <div
                  className="h-full bg-[#7C3AED] transition-all duration-500"
                  style={{ width: `${p.progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#555555] pt-1">
                <span>{p.tasksCount?.completed || 0}/{p.tasksCount?.total || 0} CONCLUÍDAS</span>
                <span>PRAZO: {p.dueDate || "EM ABERTO"}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. DIÁRIO // LOG RÁPIDO */}
      <div className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] p-4 space-y-2.5 font-mono">
        <div className="flex items-center justify-between text-xs pb-2 border-b border-[#1C1C1C]">
          <span className="text-[10px] uppercase font-bold text-[#8A8A8A] tracking-wider">
            DIÁRIO // LOG RÁPIDO
          </span>
          <button
            onClick={() => router.push("/diario")}
            className="text-[10px] text-[#7C3AED] hover:underline"
          >
            ABRIR DIÁRIO COMPLETO →
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Gravar nota rápida ou decisão no diário de hoje..."
            id="quick-journal-input"
            className="flex-1 bg-[#050505] border border-[#1C1C1C] rounded-lg px-3 py-1.5 text-xs text-[#F5F5F5] placeholder-[#555555] focus:outline-none focus:border-[#7C3AED]"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const target = e.target as HTMLInputElement;
                if (target.value.trim()) {
                  const today = RAGStore.getTodayJournal();
                  RAGStore.saveJournalEntry({
                    date: today.date,
                    notes: today.notes ? `${today.notes}\n• ${target.value.trim()}` : `• ${target.value.trim()}`,
                  });
                  target.value = "";
                  triggerTaskCelebration();
                }
              }
            }}
          />
          <button
            onClick={() => {
              const input = document.getElementById("quick-journal-input") as HTMLInputElement;
              if (input && input.value.trim()) {
                const today = RAGStore.getTodayJournal();
                RAGStore.saveJournalEntry({
                  date: today.date,
                  notes: today.notes ? `${today.notes}\n• ${input.value.trim()}` : `• ${input.value.trim()}`,
                });
                input.value = "";
                triggerTaskCelebration();
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] border border-[#1C1C1C] text-xs font-semibold"
          >
            [ GRAVAR LOG ]
          </button>
        </div>
      </div>
    </div>
  );
}
