"use client";

import { useState, useEffect, useMemo } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Task, TaskStatus, Priority, Project } from "@/types/rag.types";
import { 
  CheckSquare, 
  Plus, 
  LayoutList, 
  Kanban, 
  Calendar as CalendarIcon, 
  Flame, 
  Clock, 
  FolderKanban, 
  CheckCircle2, 
  Circle, 
  Play, 
  Trash2, 
  Edit3,
  Search,
  Filter,
  Check
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { TaskDetailModal } from "@/components/tasks/TaskDetailModal";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import { getPriorityColor, formatMinutes, getLocalDateStr } from "@/lib/utils";
import { useRouter } from "next/navigation";

type TaskViewMode = "lista" | "kanban" | "calendario";

const STATUS_COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: "BACKLOG", label: "Backlog", color: "border-zinc-700 text-zinc-400" },
  { id: "A_FAZER", label: "A Fazer", color: "border-blue-500/30 text-blue-300" },
  { id: "EM_ANDAMENTO", label: "Em Andamento", color: "border-indigo-500/40 text-indigo-300" },
  { id: "EM_REVISAO", label: "Em Revisão", color: "border-purple-500/30 text-purple-300" },
  { id: "CONCLUIDO", label: "Concluído", color: "border-emerald-500/30 text-emerald-300" },
];

export default function TarefasPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [viewMode, setViewMode] = useState<TaskViewMode>("lista");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("ALL");
  const [selectedPriority, setSelectedPriority] = useState<string>("ALL");
  const [selectedAssignee, setSelectedAssignee] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Partial<Task> | null>(null);
  const [viewingTaskId, setViewingTaskId] = useState<string | null>(null);
  const [newChecklistText, setNewChecklistText] = useState("");

  const loadData = () => {
    setTasks(RAGStore.getTasks());
    setProjects(RAGStore.getProjects());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  const filteredTasks = useMemo(() => {
    const myId = RAGStore.getUser().id;
    return tasks.filter((t) => {
      if (selectedAssignee === "MINE" && t.assigneeId !== myId) return false;
      if (selectedAssignee === "UNASSIGNED" && t.assigneeId) return false;
      if (
        selectedAssignee !== "ALL" &&
        selectedAssignee !== "MINE" &&
        selectedAssignee !== "UNASSIGNED" &&
        t.assigneeId !== selectedAssignee
      ) {
        return false;
      }
      if (selectedProjectId !== "ALL" && t.projectId !== selectedProjectId) return false;
      if (selectedPriority !== "ALL" && t.priority !== selectedPriority) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = t.title.toLowerCase().includes(q);
        const matchesDesc = t.description?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc) return false;
      }
      return true;
    });
  }, [tasks, selectedAssignee, selectedProjectId, selectedPriority, searchQuery]);

  const handleToggleTaskStatus = (id: string, currentStatus: TaskStatus) => {
    const newStatus = currentStatus === "CONCLUIDO" ? "A_FAZER" : "CONCLUIDO";
    RAGStore.updateTaskStatus(id, newStatus);
    if (newStatus === "CONCLUIDO") {
      triggerTaskCelebration();
    }
  };

  const handleMoveStatus = (id: string, newStatus: TaskStatus) => {
    RAGStore.updateTaskStatus(id, newStatus);
    if (newStatus === "CONCLUIDO") {
      triggerTaskCelebration();
    }
  };

  const handleOpenNewTask = (presetStatus?: TaskStatus) => {
    setEditingTask({
      title: "",
      description: "",
      status: presetStatus || "A_FAZER",
      priority: "NORMAL",
      dueDate: getLocalDateStr(),
      dueTime: "14:00",
      estimatedMin: 30,
      projectId: projects[0]?.id || "",
      checklist: [],
      tags: [],
    });
    setNewChecklistText("");
    setIsModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editingTask.title) return;

    RAGStore.saveTask({
      id: editingTask.id,
      title: editingTask.title,
      description: editingTask.description,
      status: editingTask.status || "A_FAZER",
      priority: editingTask.priority || "NORMAL",
      dueDate: editingTask.dueDate,
      dueTime: editingTask.dueTime,
      estimatedMin: Number(editingTask.estimatedMin) || 30,
      projectId: editingTask.projectId || undefined,
      assigneeId: editingTask.assigneeId || undefined,
      sprintName: editingTask.sprintName || undefined,
      checklist: editingTask.checklist || [],
      notes: editingTask.notes,
      tags: editingTask.tags || [],
    });

    setIsModalOpen(false);
    setEditingTask(null);
  };

  const handleDeleteTask = (id: string) => {
    RAGStore.deleteTask(id);
    setIsModalOpen(false);
    setEditingTask(null);
  };

  const handleAddChecklistItem = () => {
    if (!newChecklistText.trim() || !editingTask) return;
    const newItem = {
      id: `chk-${Date.now()}`,
      title: newChecklistText.trim(),
      isCompleted: false,
      order: (editingTask.checklist?.length || 0),
    };
    setEditingTask({
      ...editingTask,
      checklist: [...(editingTask.checklist || []), newItem],
    });
    setNewChecklistText("");
  };

  const handleToggleCheckItem = (itemId: string) => {
    if (!editingTask) return;
    const updated = (editingTask.checklist || []).map((c) =>
      c.id === itemId ? { ...c, isCompleted: !c.isCompleted } : c
    );
    setEditingTask({ ...editingTask, checklist: updated });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Tarefas</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Gestão de execução com lista, Kanban, estimativas e foco integrado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center rounded-xl bg-white/5 border border-white/10 p-1">
            <button
              onClick={() => setViewMode("lista")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                viewMode === "lista"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              Lista
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                viewMode === "kanban"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              onClick={() => setViewMode("calendario")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                viewMode === "calendario"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              Calendário
            </button>
          </div>

          <button
            onClick={() => handleOpenNewTask()}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Tarefa</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#11131b] border border-white/10 rounded-2xl p-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar tarefas pelo título ou descrição..."
            className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Project, Team & Priority Selectors */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedAssignee}
            onChange={(e) => setSelectedAssignee(e.target.value)}
            className="bg-[#0c0d14] border border-cyan-400/25 rounded-xl px-2.5 py-1.5 text-xs font-mono text-cyan-200 focus:outline-none focus:border-cyan-400"
          >
            <option value="ALL">Toda a Equipe</option>
            <option value="MINE">Minhas Tasks</option>
            <option value="UNASSIGNED">Sem Responsável</option>
            {RAGStore.getMembers().map((m) => (
              <option key={m.userId} value={m.userId}>
                @{m.name}
              </option>
            ))}
          </select>

          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="bg-[#0c0d14] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">Todos os Projetos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="bg-[#0c0d14] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">Todas as Prioridades</option>
            <option value="URGENTE">Urgente</option>
            <option value="ALTA">Alta</option>
            <option value="NORMAL">Normal</option>
            <option value="BAIXA">Baixa</option>
          </select>
        </div>
      </div>

      {/* 1. LIST VIEW */}
      {viewMode === "lista" && (
        <div className="space-y-3 font-mono">
          {filteredTasks.length === 0 ? (
            <div className="text-center py-16 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-8 space-y-3">
              <span className="text-xs font-bold text-[#7C3AED] uppercase tracking-widest block">
                NO PENDING TASKS // SYSTEM CLEAR
              </span>
              <p className="text-xs text-[#8A8A8A] font-sans max-w-sm mx-auto">
                Todas as tarefas do filtro foram concluídas ou arquivadas. Esse ciclo foi executado com precisão.
              </p>
              <button
                onClick={() => handleOpenNewTask()}
                className="px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-bold border border-[#1C1C1C]"
              >
                [ + CRIAR NOVA TAREFA ]
              </button>
            </div>
          ) : (
            filteredTasks.map((t) => {
              const pColor = getPriorityColor(t.priority);
              const proj = projects.find((p) => p.id === t.projectId);
              const isDone = t.status === "CONCLUIDO";

              return (
                <div
                  key={t.id}
                  onClick={() => setViewingTaskId(t.id)}
                  className={`glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group transition-all cursor-pointer hover:border-indigo-500/35 hover:bg-white/[0.03] ${
                    isDone ? "opacity-60 bg-white/[0.01]" : ""
                  }`}
                >
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleTaskStatus(t.id, t.status);
                      }}
                      className={`mt-0.5 w-5 h-5 rounded-lg border flex items-center justify-center transition-all shrink-0 ${
                        isDone
                          ? "bg-emerald-500 border-emerald-400 text-black shadow-glow-emerald"
                          : "border-zinc-600 hover:border-indigo-400 text-transparent"
                      }`}
                    >
                      {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Priority Badge */}
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${pColor.bg} ${pColor.text} ${pColor.border}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${pColor.dot}`} />
                          {t.priority}
                        </span>

                        {/* Project Tag */}
                        {proj && (
                          <span
                            className="text-[10px] font-medium px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: `${proj.color}15`,
                              borderColor: `${proj.color}35`,
                              color: proj.color,
                            }}
                          >
                            {proj.name}
                          </span>
                        )}

                        {/* Badge do Responsável */}
                        {t.assigneeName && (
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                            @{t.assigneeName}
                          </span>
                        )}

                        {/* Due Date & Time */}
                        {t.dueDate && (
                          <span className="text-[11px] font-mono text-zinc-400 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-zinc-500" />
                            {t.dueDate} {t.dueTime ? `às ${t.dueTime}` : ""}
                          </span>
                        )}

                        {/* Time estimate */}
                        {t.estimatedMin && (
                          <span className="text-[10px] text-zinc-500 font-mono">
                            Estimado: {formatMinutes(t.estimatedMin)}
                          </span>
                        )}
                      </div>

                      <h3
                        className={`text-sm sm:text-base font-semibold transition-all ${
                          isDone ? "line-through text-zinc-400" : "text-white"
                        }`}
                      >
                        {t.title}
                      </h3>

                      {t.description && (
                        <p className="text-xs text-zinc-400 line-clamp-1">{t.description}</p>
                      )}

                      {/* Checklist count + progress bar if any */}
                      {t.checklist && t.checklist.length > 0 && (() => {
                        const doneSub = t.checklist.filter((c) => c.isCompleted).length;
                        const totalSub = t.checklist.length;
                        const pctSub = Math.round((doneSub / totalSub) * 100);
                        return (
                          <div className="flex items-center gap-2.5 pt-1">
                            <span className="text-[11px] text-indigo-300 font-mono">
                              Subtarefas: {doneSub} de {totalSub}
                            </span>
                            <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                                style={{ width: `${pctSub}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-zinc-500 group-hover:text-zinc-300 transition-colors">
                              • Clique para abrir checklist
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Actions */}
                  <div
                    className="flex items-center gap-2 shrink-0 self-end sm:self-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isDone && (
                      <button
                        onClick={() => router.push(`/foco?taskId=${t.id}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-indigo-600 hover:text-white text-zinc-300 text-xs font-semibold border border-white/10 transition-colors"
                        title="Iniciar Foco"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Foco</span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setEditingTask(t);
                        setIsModalOpen(true);
                      }}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 transition-colors"
                      title="Editar"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. KANBAN BOARD */}
      {viewMode === "kanban" && (
        <div className="flex gap-4 overflow-x-auto pb-6 min-h-[550px]">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);

            return (
              <div
                key={col.id}
                className="w-72 shrink-0 flex flex-col rounded-2xl bg-[#0f111a]/80 border border-white/10 p-3"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold uppercase tracking-wider ${col.color}`}>
                      {col.label}
                    </span>
                    <span className="w-5 h-5 rounded-full bg-white/5 text-[10px] font-mono text-zinc-400 flex items-center justify-center">
                      {colTasks.length}
                    </span>
                  </div>

                  <button
                    onClick={() => handleOpenNewTask(col.id)}
                    className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Cards Container */}
                <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {colTasks.map((t) => {
                    const pColor = getPriorityColor(t.priority);
                    const proj = projects.find((p) => p.id === t.projectId);

                    return (
                      <div
                        key={t.id}
                        className="rounded-xl bg-[#151722] hover:bg-[#1a1d2c] border border-white/10 p-3.5 space-y-2 cursor-pointer transition-all shadow-sm group"
                        onClick={() => setViewingTaskId(t.id)}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${pColor.bg} ${pColor.text} ${pColor.border}`}
                          >
                            {t.priority}
                          </span>
                          {proj && (
                            <span
                              className="text-[9px] font-medium px-1.5 py-0.5 rounded-full border truncate max-w-[110px]"
                              style={{
                                backgroundColor: `${proj.color}15`,
                                borderColor: `${proj.color}30`,
                                color: proj.color,
                              }}
                            >
                              {proj.name}
                            </span>
                          )}
                        </div>

                        <h4 className="text-xs font-semibold text-white group-hover:text-indigo-300 transition-colors leading-snug">
                          {t.title}
                        </h4>

                        <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1 border-t border-white/5">
                          <div className="flex items-center gap-2">
                            <span>{t.dueDate || "Sem prazo"}</span>
                            {t.checklist && t.checklist.length > 0 && (
                              <span className="text-indigo-300 font-mono">
                                ☑ {t.checklist.filter((c) => c.isCompleted).length}/{t.checklist.length}
                              </span>
                            )}
                          </div>
                          {/* Quick Column Shift */}
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            {col.id !== "A_FAZER" && (
                              <button
                                onClick={() => handleMoveStatus(t.id, "A_FAZER")}
                                className="hover:text-zinc-200"
                                title="Mover para A Fazer"
                              >
                                ←
                              </button>
                            )}
                            {col.id !== "CONCLUIDO" && (
                              <button
                                onClick={() => handleMoveStatus(t.id, "CONCLUIDO")}
                                className="hover:text-emerald-400"
                                title="Concluir"
                              >
                                →
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. CALENDARIO VIEW */}
      {viewMode === "calendario" && (
        <div className="glass-card rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm text-zinc-400">
            Visualizando tarefas organizadas por data de entrega no calendário geral.
          </p>
          <button
            onClick={() => router.push("/agenda")}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30"
          >
            Abrir Visão Completa da Agenda
          </button>
        </div>
      )}

      {/* Task Detail & Interactive Checklist Modal */}
      <TaskDetailModal
        task={viewingTaskId ? tasks.find((t) => t.id === viewingTaskId) || null : null}
        projects={projects}
        onClose={() => setViewingTaskId(null)}
        onEdit={(taskToEdit) => {
          setEditingTask(taskToEdit);
          setIsModalOpen(true);
        }}
      />

      {/* Task Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTask(null);
        }}
        title={editingTask?.id ? "Editar Tarefa" : "Nova Tarefa"}
        description="Defina prioridade, prazos, estimativa e subtarefas."
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Título</label>
            <input
              type="text"
              required
              value={editingTask?.title || ""}
              onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
              placeholder="Ex: Refatorar tela de login"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Descrição</label>
            <textarea
              rows={2}
              value={editingTask?.description || ""}
              onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
              placeholder="Detalhes e contexto da tarefa..."
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Status</label>
              <select
                value={editingTask?.status || "A_FAZER"}
                onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value as TaskStatus })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                {STATUS_COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Prioridade</label>
              <select
                value={editingTask?.priority || "NORMAL"}
                onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value as Priority })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="URGENTE">Urgente</option>
                <option value="ALTA">Alta</option>
                <option value="NORMAL">Normal</option>
                <option value="BAIXA">Baixa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Projeto Relacionado</label>
              <select
                value={editingTask?.projectId || ""}
                onChange={(e) => setEditingTask({ ...editingTask, projectId: e.target.value || undefined })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">Nenhum (Geral)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Estimativa (Minutos)</label>
              <input
                type="number"
                min="5"
                step="5"
                value={editingTask?.estimatedMin || 30}
                onChange={(e) => setEditingTask({ ...editingTask, estimatedMin: parseInt(e.target.value) || 30 })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Responsável (Dev / Freela)</label>
              <select
                value={editingTask?.assigneeId || ""}
                onChange={(e) => setEditingTask({ ...editingTask, assigneeId: e.target.value || undefined })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">Sem responsável</option>
                {RAGStore.getMembers().map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Sprint / Ciclo</label>
              <input
                type="text"
                value={editingTask?.sprintName || ""}
                onChange={(e) => setEditingTask({ ...editingTask, sprintName: e.target.value })}
                placeholder="Ex: Sprint 01"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Data de Entrega</label>
              <input
                type="date"
                value={editingTask?.dueDate || ""}
                onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Horário Previsto</label>
              <input
                type="text"
                value={editingTask?.dueTime || ""}
                onChange={(e) => setEditingTask({ ...editingTask, dueTime: e.target.value })}
                placeholder="14:00"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
          </div>

          {/* Checklist Subtasks + Gerador IA */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-zinc-300">Checklist de Subtarefas</label>
              <button
                type="button"
                onClick={async () => {
                  if (!editingTask?.title?.trim()) {
                    alert("Digite primeiro o título da tarefa para a IA gerar as subtarefas.");
                    return;
                  }
                  const res = await fetch("/api/integrations/ai/analyze", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      mode: "decompose_task",
                      taskTitle: editingTask.title,
                      taskDescription: editingTask.description || "",
                    }),
                  });
                  const json = await res.json();
                  if (json.success && Array.isArray(json.checklist)) {
                    const startOrder = editingTask.checklist?.length || 0;
                    const generated = json.checklist.map((title: string, i: number) => ({
                      id: `ai-${Date.now()}-${i}`,
                      title,
                      isCompleted: false,
                      order: startOrder + i,
                    }));
                    setEditingTask({
                      ...editingTask,
                      estimatedMin: json.estimatedMin || editingTask.estimatedMin,
                      checklist: [...(editingTask.checklist || []), ...generated],
                    });
                  }
                }}
                className="text-[11px] font-mono px-2.5 py-0.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/30 font-bold"
              >
                ✨ Gerar com IA
              </button>
            </div>
            <div className="space-y-1.5 mb-2">
              {editingTask?.checklist?.map((c) => (
                <div
                  key={c.id}
                  onClick={() => handleToggleCheckItem(c.id)}
                  className="flex items-center gap-2 p-2 rounded-lg bg-white/5 border border-white/5 cursor-pointer text-xs"
                >
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      c.isCompleted
                        ? "bg-emerald-500 border-emerald-400 text-black"
                        : "border-zinc-500"
                    }`}
                  >
                    {c.isCompleted && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <span className={`flex-1 ${c.isCompleted ? "line-through text-zinc-400" : "text-white"}`}>
                    {c.title}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                placeholder="Adicionar subtarefa..."
                className="flex-1 bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddChecklistItem();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleAddChecklistItem}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            {editingTask?.id ? (
              <button
                type="button"
                onClick={() => handleDeleteTask(editingTask.id!)}
                className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir Tarefa
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30"
              >
                Salvar Tarefa
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
