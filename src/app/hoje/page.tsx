"use client";

import { useState, useEffect, useMemo } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Task, Event, Project } from "@/types/rag.types";
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  Play, 
  Calendar, 
  Sparkles, 
  SunMedium, 
  Sun, 
  Moon, 
  ArrowRight,
  MoreVertical,
  Edit2,
  Trash2,
  Plus
} from "lucide-react";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import { getLocalDateStr } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";

interface TimelineEntry {
  id: string;
  sourceType: "task" | "event";
  title: string;
  description?: string;
  time: string; // HH:mm
  isDone: boolean;
  projectId?: string;
  project?: Project;
  period: "manha" | "tarde" | "noite";
}

function parsePeriod(time: string): "manha" | "tarde" | "noite" {
  const hour = parseInt(time.split(":")[0], 10);
  if (hour < 12) return "manha";
  if (hour < 18) return "tarde";
  return "noite";
}

export default function HojePage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [scope, setScope] = useState<"mine" | "team">("mine");

  const loadData = () => {
    setTasks(RAGStore.getTasks());
    setEvents(RAGStore.getEvents());
    setProjects(RAGStore.getProjects());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  const todayStr = getLocalDateStr();

  // Merge today tasks and events into a unified chronological timeline
  const timelineItems: TimelineEntry[] = useMemo(() => {
    const items: TimelineEntry[] = [];

    const myId = RAGStore.getUser().id;
    // Today tasks with dueTime or default time
    tasks
      .filter((t) => {
        if (t.dueDate !== todayStr) return false;
        if (scope === "mine" && t.assigneeId && t.assigneeId !== myId) return false;
        return true;
      })
      .forEach((t) => {
        const time = t.dueTime || "12:00";
        const proj = projects.find((p) => p.id === t.projectId);
        items.push({
          id: t.id,
          sourceType: "task",
          title: t.title,
          description: t.description,
          time,
          isDone: t.status === "CONCLUIDO",
          projectId: t.projectId,
          project: proj,
          period: parsePeriod(time),
        });
      });

    // Today events
    events
      .filter((e) => e.startDate === todayStr)
      .forEach((e) => {
        const proj = projects.find((p) => p.id === e.projectId);
        items.push({
          id: e.id,
          sourceType: "event",
          title: e.title,
          description: e.description,
          time: e.startTime,
          isDone: e.isDone,
          projectId: e.projectId,
          project: proj,
          period: parsePeriod(e.startTime),
        });
      });

    // Sort by time ascending
    return items.sort((a, b) => a.time.localeCompare(b.time));
  }, [tasks, events, projects, todayStr, scope]);

  // Determine current active item
  const currentTimeStr = `${new Date().getHours().toString().padStart(2, "0")}:${new Date().getMinutes().toString().padStart(2, "0")}`;
  
  // Find item closest to current time that is not completed
  const activeItemId = useMemo(() => {
    const pending = timelineItems.filter((i) => !i.isDone);
    if (pending.length === 0) return null;
    return pending[0].id;
  }, [timelineItems]);

  const handleToggle = (item: TimelineEntry) => {
    if (item.sourceType === "task") {
      const newStatus = item.isDone ? "A_FAZER" : "CONCLUIDO";
      RAGStore.updateTaskStatus(item.id, newStatus);
      if (!item.isDone) triggerTaskCelebration();
    } else {
      RAGStore.toggleEventDone(item.id);
      if (!item.isDone) triggerTaskCelebration();
    }
  };

  const handleStartFocus = (item: TimelineEntry) => {
    if (item.sourceType === "task") {
      router.push(`/foco?taskId=${item.id}`);
    } else {
      router.push(`/foco?title=${encodeURIComponent(item.title)}`);
    }
  };

  const renderSection = (
    title: string, 
    period: "manha" | "tarde" | "noite", 
    icon: any, 
    timeRange: string
  ) => {
    const Icon = icon;
    const items = timelineItems.filter((i) => i.period === period);

    return (
      <div className="space-y-3">
        {/* Section Header */}
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400">
              <Icon className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">{title}</h2>
              <span className="text-[11px] text-zinc-500 font-mono">{timeRange}</span>
            </div>
          </div>
          <span className="text-xs text-zinc-500 font-medium font-mono">
            {items.filter((i) => i.isDone).length}/{items.length} concluídos
          </span>
        </div>

        {/* Section Timeline Rail */}
        <div className="relative pl-6 space-y-3 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-white/10">
          {items.length === 0 ? (
            <p className="text-xs text-zinc-500 py-3 italic">Nenhum compromisso ou tarefa programada.</p>
          ) : (
            items.map((item) => {
              const isCurrent = item.id === activeItemId;
              return (
                <div
                  key={item.id}
                  className={`group relative rounded-2xl p-4 transition-all border ${
                    isCurrent
                      ? "bg-gradient-to-r from-indigo-950/40 via-indigo-900/20 to-transparent border-indigo-500/40 shadow-glow"
                      : item.isDone
                      ? "bg-white/[0.02] border-white/5 opacity-70"
                      : "glass-card hover:border-white/20"
                  }`}
                >
                  {/* Timeline Dot Indicator */}
                  <div
                    className={`absolute -left-6 top-5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                      item.isDone
                        ? "bg-emerald-500 border-emerald-400 text-black shadow-glow-emerald"
                        : isCurrent
                        ? "bg-indigo-600 border-indigo-300 text-white shadow-glow animate-pulse"
                        : "bg-[#090a0f] border-zinc-600 text-transparent hover:border-zinc-400"
                    }`}
                  >
                    {item.isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 fill-black text-emerald-400" />
                    ) : isCurrent ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-bold text-indigo-400">
                          {item.time}
                        </span>
                        {item.project && (
                          <span
                            className="text-[10px] font-medium px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: `${item.project.color}15`,
                              borderColor: `${item.project.color}35`,
                              color: item.project.color,
                            }}
                          >
                            {item.project.name}
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-500 text-white">
                            Em Execução Agora
                          </span>
                        )}
                      </div>

                      <h3
                        className={`text-sm sm:text-base font-semibold transition-all ${
                          item.isDone
                            ? "text-zinc-400 line-through decoration-zinc-600"
                            : "text-white"
                        }`}
                      >
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>

                    {/* Quick Item Actions */}
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      {!item.isDone && (
                        <button
                          onClick={() => handleStartFocus(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-[#7C3AED] hover:text-white text-zinc-300 text-xs font-semibold border border-white/10 transition-all shadow-sm"
                          title="Focar nesta atividade"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span className="hidden sm:inline">Focar</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          if (item.sourceType === "task") {
                            const t = tasks.find(tsk => tsk.id === item.id);
                            if (t) setEditingTask(t);
                          } else {
                            router.push("/agenda");
                          }
                        }}
                        className="p-1.5 rounded-xl border bg-white/5 border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                        title="Editar ou Reagendar"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleToggle(item)}
                        className={`p-1.5 rounded-xl border transition-all ${
                          item.isDone
                            ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30"
                            : "bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10 hover:text-white"
                        }`}
                        title={item.isDone ? "Marcar como pendente" : "Concluir"}
                      >
                        {item.isDone ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Hoje — Timeline Diária</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Linha do tempo contínua do dia dividida por períodos com foco na próxima ação.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/10">
            <button
              onClick={() => setScope("mine")}
              className={`px-3 py-1 rounded-lg font-mono text-[10px] font-bold uppercase tracking-wider transition-all ${
                scope === "mine"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Minha Visão
            </button>
            <button
              onClick={() => setScope("team")}
              className={`px-3 py-1 rounded-lg font-mono text-[10px] font-bold uppercase tracking-wider transition-all ${
                scope === "team"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Equipe
            </button>
          </div>
          <button
            onClick={() => router.push("/agenda")}
            className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-medium border border-white/10 transition-colors"
          >
            Ver Calendário Completo →
          </button>
        </div>
      </div>

      {/* 3 Time Blocks */}
      <div className="space-y-8">
        {renderSection("Manhã", "manha", SunMedium, "06:00 – 12:00")}
        {renderSection("Tarde", "tarde", Sun, "12:00 – 18:00")}
        {renderSection("Noite", "noite", Moon, "18:00 – 23:59")}
      </div>

      {/* Edit / Reschedule Modal */}
      {editingTask && (
        <Modal
          isOpen={!!editingTask}
          onClose={() => setEditingTask(null)}
          title="Editar ou Reagendar Atividade"
          description="Altere título, horário ou reagende para outro dia."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              RAGStore.saveTask(editingTask as any);
              setEditingTask(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Título</label>
              <input
                type="text"
                required
                value={editingTask.title}
                onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Data (Reagendar)</label>
                <input
                  type="date"
                  value={editingTask.dueDate || ""}
                  onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })}
                  className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Horário (HH:mm)</label>
                <input
                  type="text"
                  value={editingTask.dueTime || "14:00"}
                  onChange={(e) => setEditingTask({ ...editingTask, dueTime: e.target.value })}
                  placeholder="14:00"
                  className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold shadow-lg"
              >
                Salvar Alterações
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
