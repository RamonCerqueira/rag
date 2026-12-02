"use client";

import { useState, useEffect } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Task, Project, FocusSession, Idea } from "@/types/rag.types";
import { 
  BarChart3, 
  TrendingUp, 
  CheckCircle2, 
  Flame, 
  Clock, 
  FolderKanban, 
  Lightbulb,
  Calendar
} from "lucide-react";
import { formatMinutes } from "@/lib/utils";

export default function RelatoriosPage() {
  const [period, setPeriod] = useState<"semana" | "mes">("semana");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);

  const loadData = () => {
    setTasks(RAGStore.getTasks());
    setProjects(RAGStore.getProjects());
    setFocusSessions(RAGStore.getFocusSessions());
    setIdeas(RAGStore.getIdeas());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  // Compute metrics for the period
  const completedTasks = tasks.filter((t) => t.status === "CONCLUIDO");
  const totalFocusMinutes = focusSessions.reduce((acc, f) => acc + f.durationMin, 0);
  const totalWorkedMinutes = totalFocusMinutes;
  const activeProjectsCount = projects.filter((p) => p.status === "ATIVO").length;

  // Chart data: 7 days of completion based on actual completed tasks
  const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const weeklyDays = dayNames.map((day, idx) => {
    return {
      day,
      completed: completedTasks.filter((t) => {
        if (!t.completedAt) return false;
        return new Date(t.completedAt).getDay() === idx;
      }).length,
      focusMin: focusSessions.filter((f) => {
        return new Date(f.startedAt).getDay() === idx;
      }).reduce((acc, f) => acc + f.durationMin, 0),
    };
  });

  const maxCompleted = Math.max(1, ...weeklyDays.map((d) => d.completed));

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Relatórios & Evolução</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Métricas executivas de velocidade, consistência e entrega de valor de Ramon.
          </p>
        </div>

        {/* Period Switcher */}
        <div className="flex items-center rounded-xl bg-white/5 border border-white/10 p-1">
          <button
            onClick={() => setPeriod("semana")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              period === "semana"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Semana Atual
          </button>
          <button
            onClick={() => setPeriod("mes")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              period === "mes"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Mês de Setembro
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Tarefas Concluídas */}
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Concluídas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-2xl font-bold text-white font-mono block">
            {completedTasks.length}
          </span>
          <span className="text-[10px] text-emerald-400 font-medium">
            {completedTasks.length} entregas realizadas
          </span>
        </div>

        {/* Horas Trabalhadas */}
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Horas Produtivas</span>
            <Clock className="w-4 h-4 text-indigo-400" />
          </div>
          <span className="text-2xl font-bold text-white font-mono block">
            {formatMinutes(totalWorkedMinutes)}
          </span>
          <span className="text-[10px] text-indigo-400 font-medium">
            Horas registradas
          </span>
        </div>

        {/* Horas de Foco */}
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Deep Work</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <span className="text-2xl font-bold text-white font-mono block">
            {formatMinutes(totalFocusMinutes)}
          </span>
          <span className="text-[10px] text-amber-400 font-medium">
            Pomodoros & Blocos
          </span>
        </div>

        {/* Projetos Movimentados */}
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Projetos Vivos</span>
            <FolderKanban className="w-4 h-4 text-purple-400" />
          </div>
          <span className="text-2xl font-bold text-white font-mono block">
            {activeProjectsCount}
          </span>
          <span className="text-[10px] text-purple-400 font-medium">
            {activeProjectsCount > 0 ? `${activeProjectsCount} em andamento` : "Standby"}
          </span>
        </div>

        {/* Ideias Capturadas */}
        <div className="glass-card rounded-2xl p-4 space-y-1 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Ideias Lab</span>
            <Lightbulb className="w-4 h-4 text-cyan-400" />
          </div>
          <span className="text-2xl font-bold text-white font-mono block">
            {ideas.length}
          </span>
          <span className="text-[10px] text-cyan-400 font-medium">
            No radar de validação
          </span>
        </div>
      </div>

      {/* Visual Chart 1: Daily Velocity (SVG Bar Chart) */}
      <div className="glass-card rounded-3xl p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Velocidade de Execução Diária
            </h3>
            <p className="text-xs text-zinc-400">Tarefas concluídas por dia na semana</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" />
            Tarefas entregues
          </div>
        </div>

        {/* Minimal Bar Chart */}
        <div className="pt-4 pb-2">
          <div className="flex items-end justify-between gap-2 sm:gap-6 h-48 border-b border-white/10 px-2">
            {weeklyDays.map((d) => {
              const heightPct = Math.round((d.completed / maxCompleted) * 100);
              const isToday = d.day === dayNames[new Date().getDay()];

              return (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <span className="text-[11px] font-mono text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    {d.completed}
                  </span>
                  <div
                    className={`w-full max-w-[48px] rounded-t-xl transition-all duration-500 ${
                      isToday
                        ? "bg-gradient-to-t from-indigo-600 to-cyan-400 shadow-glow"
                        : "bg-white/10 hover:bg-white/20"
                    }`}
                    style={{ height: `${Math.max(12, heightPct)}%` }}
                  />
                  <span
                    className={`text-xs font-mono mt-2 ${
                      isToday ? "text-indigo-400 font-bold" : "text-zinc-500"
                    }`}
                  >
                    {d.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Visual Section 2: Distribution by Project */}
      <div className="glass-card rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
          Dedicação por Projeto
        </h3>

        <div className="space-y-3">
          {projects.length === 0 ? (
            <p className="text-xs text-zinc-500 italic py-3">Nenhum projeto registrado no sistema.</p>
          ) : (
            projects.map((p) => (
              <div key={p.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{p.name}</span>
                  <span className="font-mono text-zinc-400">{p.progress}% concluído</span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden border border-white/5">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${p.progress}%`,
                      backgroundColor: p.color || "#6366f1",
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
