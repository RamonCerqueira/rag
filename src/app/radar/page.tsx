"use client";

import { useState, useEffect, useMemo } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { getLocalDateStr } from "@/lib/utils";
import { Task, Project, Event, Idea, RadarItem } from "@/types/rag.types";
import { 
  Radar as RadarIcon, 
  ShieldAlert, 
  Zap, 
  Clock, 
  ArrowRight,
  Activity
} from "lucide-react";
import { useRouter } from "next/navigation";

export default function RadarPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [radarSignals, setRadarSignals] = useState<RadarItem[]>([]);
  const [scope, setScope] = useState<"mine" | "team">("mine");

  const loadData = () => {
    setTasks(RAGStore.getTasks());
    setProjects(RAGStore.getProjects());
    setEvents(RAGStore.getEvents());
    setIdeas(RAGStore.getIdeas());
    setRadarSignals(RAGStore.getRadarItems());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  const todayStr = getLocalDateStr();
  const myId = RAGStore.getUser().id;
  const scopedTasks = useMemo(
    () =>
      scope === "team"
        ? tasks
        : tasks.filter((t) => !t.assigneeId || t.assigneeId === myId),
    [tasks, scope, myId]
  );

  // 1. ATENÇÃO
  const attentionItems = useMemo(() => {
    const list: any[] = [];
    scopedTasks
      .filter((t) => t.dueDate && t.dueDate < todayStr && t.status !== "CONCLUIDO" && t.status !== "ARQUIVADO")
      .forEach((t) => {
        list.push({
          id: `att-t-${t.id}`,
          title: `TASK ATRASADA: ${t.title}`,
          description: `Prazo ${t.dueDate} estourado. Prioridade: ${t.priority}${t.assigneeName ? ` · @${t.assigneeName}` : ""}`,
          urgency: "CRÍTICA",
          actionLabel: "DESTRAVAR",
          url: "/tarefas",
        });
      });

    radarSignals
      .filter((r) => r.category === "ATENCAO")
      .forEach((r) => {
        if (!list.some((existing) => existing.title === r.title)) {
          list.push({
            id: r.id,
            title: r.title.toUpperCase(),
            description: r.description,
            urgency: r.urgency.toUpperCase(),
            actionLabel: r.actionLabel?.toUpperCase() || "INSPECIONAR",
            url: r.actionUrl,
          });
        }
      });
    return list;
  }, [tasks, todayStr, radarSignals]);

  // 2. OPORTUNIDADES
  const opportunityItems = useMemo(() => {
    const list: any[] = [];
    ideas
      .filter((i) => i.potential >= 4 && i.status !== "PROJETO")
      .forEach((i) => {
        list.push({
          id: `opp-idea-${i.id}`,
          title: `IDEIA QUENTE [${i.potential}★]: ${i.title}`,
          description: i.solution || i.description || "Problema validado pronto pra virar MVP.",
          urgency: "ALTA",
          actionLabel: "CRIAR PROJETO",
          url: "/ideias",
        });
      });

    tasks
      .filter((t) => (t.estimatedMin || 0) <= 20 && t.status === "A_FAZER")
      .slice(0, 2)
      .forEach((t) => {
        list.push({
          id: `opp-quick-${t.id}`,
          title: `VITÓRIA RÁPIDA: ${t.title}`,
          description: `Task rápida estimada em ${t.estimatedMin}m.`,
          urgency: "BAIXA",
          actionLabel: "EXECUTAR",
          url: `/foco?taskId=${t.id}`,
        });
      });

    radarSignals
      .filter((r) => r.category === "OPORTUNIDADE")
      .forEach((r) => {
        if (!list.some((existing) => existing.title === r.title)) {
          list.push({
            id: r.id,
            title: r.title.toUpperCase(),
            description: r.description,
            urgency: r.urgency.toUpperCase(),
            actionLabel: r.actionLabel?.toUpperCase() || "EXPLORAR",
            url: r.actionUrl,
          });
        }
      });
    return list;
  }, [ideas, tasks, radarSignals]);

  // 3. PENDÊNCIAS
  const pendingItems = useMemo(() => {
    const list: any[] = [];
    tasks
      .filter((t) => t.status === "EM_REVISAO")
      .forEach((t) => {
        list.push({
          id: `pend-rev-${t.id}`,
          title: `AGUARDANDO REVISÃO: ${t.title}`,
          description: t.notes || "Aguardando code review ou validação externa.",
          urgency: "MÉDIA",
          actionLabel: "ACOMPANHAR",
          url: "/tarefas",
        });
      });

    radarSignals
      .filter((r) => r.category === "PENDENCIA")
      .forEach((r) => {
        if (!list.some((existing) => existing.title === r.title)) {
          list.push({
            id: r.id,
            title: r.title.toUpperCase(),
            description: r.description,
            urgency: r.urgency.toUpperCase(),
            actionLabel: r.actionLabel?.toUpperCase() || "REVISAR",
            url: r.actionUrl,
          });
        }
      });
    return list;
  }, [tasks, radarSignals]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-mono">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1C1C1C]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <h1 className="text-xl font-bold text-[#F5F5F5] tracking-wider uppercase">
              RADAR // MONITOR DO SISTEMA
            </h1>
          </div>
          <p className="text-xs text-[#8A8A8A] mt-1 font-sans">
            Central de monitoramento e detecção de gargalos, prazos e oportunidades em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg bg-[#0A0A0A] border border-[#1C1C1C] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`px-2.5 py-1 rounded-md font-bold ${
                scope === "mine" ? "bg-[#7C3AED] text-white" : "text-zinc-400"
              }`}
            >
              MINHA VISÃO
            </button>
            <button
              type="button"
              onClick={() => setScope("team")}
              className={`px-2.5 py-1 rounded-md font-bold ${
                scope === "team" ? "bg-[#7C3AED] text-white" : "text-zinc-400"
              }`}
            >
              EQUIPE
            </button>
          </div>
          <span className="px-2.5 py-1 rounded bg-[#0A0A0A] border border-[#1C1C1C] text-emerald-400 font-bold">
            SCAN: ATIVO
          </span>
        </div>
      </div>

      {/* Resumo de Telemetria */}
      <div className="rounded-xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 space-y-3 shadow-tech-sm">
        <div className="flex items-center justify-between pb-2 border-b border-[#1C1C1C] text-xs">
          <span className="text-[#8A8A8A] font-bold">STATUS DO SISTEMA // RESUMO DE TELEMETRIA</span>
          <span className={attentionItems.length > 0 ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
            {attentionItems.length > 0 ? "ATENÇÃO NECESSÁRIA" : "TUDO NO TRILHO"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="flex items-center gap-2 text-rose-400 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>{attentionItems.length.toString().padStart(2, "0")} TASKS ATRASADAS</span>
          </div>
          <div className="flex items-center gap-2 text-amber-400 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span>{projects.filter((p) => p.status === "ATIVO" && p.progress < 25).length.toString().padStart(2, "0")} PROJETOS EM RISCO</span>
          </div>
          <div className="flex items-center gap-2 text-cyan-400 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            <span>{tasks.filter((t) => t.dueDate && t.dueDate >= todayStr && t.status !== "CONCLUIDO").length.toString().padStart(2, "0")} PRAZOS CHEGANDO</span>
          </div>
          <div className="flex items-center gap-2 text-[#7C3AED] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
            <span>{ideas.filter((i) => i.status === "CAPTURADA").length.toString().padStart(2, "0")} IDEIAS NO BACKLOG</span>
          </div>
        </div>
      </div>

      {/* 3 Telemetry Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ATENÇÃO */}
        <div className="space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-rose-500/40 text-xs">
            <span className="text-rose-400 font-bold uppercase tracking-wider">
              [!] ATENÇÃO ({attentionItems.length})
            </span>
          </div>
          <div className="space-y-2.5">
            {attentionItems.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[#1C1C1C] text-xs font-mono text-[#555555] text-center">
                [OK] NENHUM ALERTA CRÍTICO // SISTEMA OPERANDO NOMINALMENTE
              </div>
            ) : (
              attentionItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => router.push(item.url || "/tarefas")}
                  className="rounded-xl border border-[#1C1C1C] hover:border-rose-500/40 bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-colors space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#F5F5F5]">{item.title}</h4>
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 mt-1" />
                  </div>
                  <p className="text-[11px] text-[#8A8A8A] font-sans leading-snug">{item.description}</p>
                  <div className="pt-2 border-t border-[#1C1C1C] flex items-center justify-between text-[10px]">
                    <span className="text-rose-400 font-bold">{item.urgency}</span>
                    <span className="text-[#F5F5F5] hover:text-[#7C3AED] flex items-center gap-1">
                      {item.actionLabel} →
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* OPORTUNIDADES */}
        <div className="space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-amber-500/40 text-xs">
            <span className="text-amber-400 font-bold uppercase tracking-wider">
              [✦] OPORTUNIDADES ({opportunityItems.length})
            </span>
          </div>
          <div className="space-y-2.5">
            {opportunityItems.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[#1C1C1C] text-xs font-mono text-[#555555] text-center">
                [OK] NENHUMA OPORTUNIDADE PENDENTE NO MOMENTO
              </div>
            ) : (
              opportunityItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => router.push(item.url || "/ideias")}
                  className="rounded-xl border border-[#1C1C1C] hover:border-amber-500/40 bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-colors space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#F5F5F5]">{item.title}</h4>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 mt-1" />
                  </div>
                  <p className="text-[11px] text-[#8A8A8A] font-sans leading-snug">{item.description}</p>
                  <div className="pt-2 border-t border-[#1C1C1C] flex items-center justify-between text-[10px]">
                    <span className="text-amber-400 font-bold">{item.urgency}</span>
                    <span className="text-[#F5F5F5] hover:text-amber-300 flex items-center gap-1">
                      {item.actionLabel} →
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* PENDÊNCIAS */}
        <div className="space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#7C3AED]/40 text-xs">
            <span className="text-[#7C3AED] font-bold uppercase tracking-wider">
              [◴] PENDÊNCIAS ({pendingItems.length})
            </span>
          </div>
          <div className="space-y-2.5">
            {pendingItems.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-[#1C1C1C] text-xs font-mono text-[#555555] text-center">
                [OK] NENHUMA PENDÊNCIA DETECTADA // TUDO LIMPO
              </div>
            ) : (
              pendingItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => router.push(item.url || "/tarefas")}
                  className="rounded-xl border border-[#1C1C1C] hover:border-[#7C3AED]/40 bg-[#0A0A0A] hover:bg-[#111111] p-4 cursor-pointer transition-colors space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#F5F5F5]">{item.title}</h4>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] shrink-0 mt-1" />
                  </div>
                  <p className="text-[11px] text-[#8A8A8A] font-sans leading-snug">{item.description}</p>
                  <div className="pt-2 border-t border-[#1C1C1C] flex items-center justify-between text-[10px]">
                    <span className="text-[#7C3AED] font-bold">{item.urgency}</span>
                    <span className="text-[#F5F5F5] hover:text-[#7C3AED] flex items-center gap-1">
                      {item.actionLabel} →
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
