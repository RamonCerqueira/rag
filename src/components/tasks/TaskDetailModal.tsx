"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Task, Project, TaskStatus } from "@/types/rag.types";
import { RAGStore } from "@/lib/storage";
import { Modal } from "@/components/ui/Modal";
import { formatMinutes, getPriorityColor } from "@/lib/utils";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import {
  Check,
  Clock,
  Play,
  Edit3,
  Trash2,
  Plus,
  X,
  FolderKanban,
  User as UserIcon,
  Calendar,
  ListChecks,
  CheckCircle2,
  Sparkles,
  ChevronDown,
} from "lucide-react";

interface TaskDetailModalProps {
  task: Task | null;
  projects: Project[];
  onClose: () => void;
  onEdit?: (task: Task) => void;
}

const STATUS_OPTIONS: { id: TaskStatus; label: string; dot: string; cls: string }[] = [
  { id: "BACKLOG", label: "Backlog", dot: "bg-zinc-400", cls: "bg-zinc-500/15 text-zinc-200 border-zinc-500/30" },
  { id: "A_FAZER", label: "A Fazer", dot: "bg-indigo-400", cls: "bg-indigo-500/15 text-indigo-200 border-indigo-500/35" },
  { id: "EM_ANDAMENTO", label: "Em Andamento", dot: "bg-amber-400", cls: "bg-amber-500/15 text-amber-200 border-amber-500/35" },
  { id: "EM_REVISAO", label: "Em Revisão", dot: "bg-cyan-400", cls: "bg-cyan-500/15 text-cyan-200 border-cyan-500/35" },
  { id: "CONCLUIDO", label: "Concluído", dot: "bg-emerald-400", cls: "bg-emerald-500/15 text-emerald-200 border-emerald-500/35" },
];

export function TaskDetailModal({
  task,
  projects,
  onClose,
  onEdit,
}: TaskDetailModalProps) {
  const router = useRouter();
  const [localTask, setLocalTask] = useState<Task | null>(task);
  const [newSubtask, setNewSubtask] = useState("");
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalTask(task);
    setNewSubtask("");
    setStatusMenuOpen(false);
  }, [task]);

  useEffect(() => {
    if (!statusMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setStatusMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [statusMenuOpen]);

  if (!localTask) return null;

  const pColor = getPriorityColor(localTask.priority);
  const proj = projects.find((p) => p.id === localTask.projectId);
  const checklist = localTask.checklist || [];
  const completedCount = checklist.filter((c) => c.isCompleted).length;
  const progressPct = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;
  const isDone = localTask.status === "CONCLUIDO";

  const persistUpdate = (patch: Partial<Task>) => {
    const updated: Task = { ...localTask, ...patch };
    setLocalTask(updated);
    RAGStore.saveTask(updated);
  };

  const handleToggleSubtask = (itemId: string) => {
    const updatedChecklist = checklist.map((c) =>
      c.id === itemId ? { ...c, isCompleted: !c.isCompleted } : c
    );
    const allCompleted =
      updatedChecklist.length > 0 && updatedChecklist.every((c) => c.isCompleted);
    persistUpdate({ checklist: updatedChecklist });
    if (allCompleted) triggerTaskCelebration();
  };

  const handleAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    const updatedChecklist = [
      ...checklist,
      {
        id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: newSubtask.trim(),
        isCompleted: false,
        order: checklist.length,
      },
    ];
    persistUpdate({ checklist: updatedChecklist });
    setNewSubtask("");
  };

  const handleRemoveSubtask = (itemId: string) => {
    const updatedChecklist = checklist.filter((c) => c.id !== itemId);
    persistUpdate({ checklist: updatedChecklist });
  };

  const handleStatusChange = (nextStatus: TaskStatus) => {
    persistUpdate({ status: nextStatus });
    if (nextStatus === "CONCLUIDO") triggerTaskCelebration();
  };

  const handleDelete = () => {
    if (window.confirm(`Excluir a tarefa "${localTask.title}"?`)) {
      RAGStore.deleteTask(localTask.id);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={!!localTask}
      onClose={onClose}
      title={localTask.title}
      description="Visualize detalhes completos, altere o status e acompanhe o checklist em tempo real."
    >
      <div className="space-y-5">
        {/* Badges e metadados */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded-full border ${pColor.bg} ${pColor.text} ${pColor.border}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${pColor.dot}`} />
            {localTask.priority}
          </span>

          {/* Status Dropdown customizado dark */}
          <div className="relative" ref={statusMenuRef}>
            {(() => {
              const currentStatus =
                STATUS_OPTIONS.find((s) => s.id === localTask.status) || STATUS_OPTIONS[1];
              return (
                <>
                  <button
                    type="button"
                    onClick={() => setStatusMenuOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full border transition-all hover:brightness-110 ${currentStatus.cls}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${currentStatus.dot}`} />
                    <span>{currentStatus.label}</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform ${statusMenuOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {statusMenuOpen && (
                    <div className="absolute left-0 mt-1.5 w-44 rounded-xl bg-[#0b0c12]/95 backdrop-blur-xl border border-white/15 shadow-2xl shadow-black/70 p-1.5 z-50 space-y-0.5">
                      {STATUS_OPTIONS.map((opt) => {
                        const active = opt.id === localTask.status;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              handleStatusChange(opt.id);
                              setStatusMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-mono uppercase transition-colors ${
                              active
                                ? "bg-indigo-600/25 text-white font-semibold"
                                : "text-zinc-300 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
                              {opt.label}
                            </span>
                            {active && <Check className="w-3 h-3 text-indigo-300" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {proj && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border"
              style={{
                backgroundColor: `${proj.color}15`,
                borderColor: `${proj.color}35`,
                color: proj.color,
              }}
            >
              <FolderKanban className="w-3 h-3" />
              {proj.name}
            </span>
          )}

          {localTask.assigneeName && (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
              <UserIcon className="w-3 h-3" />
              @{localTask.assigneeName}
            </span>
          )}

          {localTask.sprintName && (
            <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-400/30">
              {localTask.sprintName}
            </span>
          )}
        </div>

        {/* Linha de Prazo e Estimativa */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-white/[0.03] border border-white/5 p-3 flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-indigo-400 shrink-0" />
            <div>
              <span className="block text-[10px] font-mono uppercase text-zinc-500">Entrega</span>
              <span className="text-zinc-200 font-mono">
                {localTask.dueDate
                  ? `${localTask.dueDate}${localTask.dueTime ? ` às ${localTask.dueTime}` : ""}`
                  : "Sem prazo definido"}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.03] border border-white/5 p-3 flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <span className="block text-[10px] font-mono uppercase text-zinc-500">Estimativa</span>
              <span className="text-zinc-200 font-mono">
                {localTask.estimatedMin ? formatMinutes(localTask.estimatedMin) : "Não estimada"}
              </span>
            </div>
          </div>
        </div>

        {/* Descrição */}
        {localTask.description && (
          <div className="rounded-xl bg-white/[0.02] border border-white/5 p-3.5 space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Descrição & Contexto
            </span>
            <p className="text-xs sm:text-sm text-zinc-200 whitespace-pre-wrap leading-relaxed">
              {localTask.description}
            </p>
          </div>
        )}

        {/* Checklist Interativo */}
        <div className="rounded-2xl bg-[#0b0c12] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-indigo-400" />
              Checklist de Subtarefas
            </span>
            {checklist.length > 0 && (
              <span className="text-[11px] font-mono text-emerald-300">
                {completedCount}/{checklist.length} ({progressPct}%)
              </span>
            )}
          </div>

          {checklist.length > 0 && (
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {checklist.length === 0 ? (
            <p className="text-xs text-zinc-500 py-1">
              Nenhuma subtarefa cadastrada ainda. Adicione abaixo para quebrar a execução em passos.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-all group ${
                    item.isCompleted
                      ? "bg-emerald-500/[0.06] border-emerald-500/20"
                      : "bg-white/[0.02] hover:bg-white/[0.05] border-white/5"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSubtask(item.id)}
                    className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                  >
                    <span
                      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                        item.isCompleted
                          ? "bg-emerald-500 border-emerald-400 text-black"
                          : "border-zinc-500 group-hover:border-indigo-400"
                      }`}
                    >
                      {item.isCompleted && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span
                      className={`text-xs leading-snug ${
                        item.isCompleted ? "line-through text-zinc-500" : "text-zinc-100"
                      }`}
                    >
                      {item.title}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoveSubtask(item.id)}
                    className="p-1 rounded-lg text-zinc-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all"
                    title="Remover subtarefa"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Adicionar subtarefa rápida */}
          <form onSubmit={handleAddSubtask} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder="Adicionar nova subtarefa..."
              className="flex-1 bg-[#12131c] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={!newSubtask.trim()}
              className="p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white transition-colors"
              title="Adicionar subtarefa"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Notas extras */}
        {localTask.notes && (
          <div className="rounded-xl bg-white/[0.02] border border-white/5 p-3 space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-violet-400" />
              Notas
            </span>
            <p className="text-xs text-zinc-300 whitespace-pre-wrap">{localTask.notes}</p>
          </div>
        )}

        {/* Rodapé de Ações */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-semibold transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Excluir
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {!isDone && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push(`/foco?taskId=${localTask.id}`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-indigo-600 text-zinc-200 hover:text-white border border-white/10 text-xs font-semibold transition-colors"
              >
                <Play className="w-3 h-3 fill-current" />
                Foco
              </button>
            )}

            <button
              type="button"
              onClick={() => handleStatusChange(isDone ? "A_FAZER" : "CONCLUIDO")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                isDone
                  ? "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"
                  : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isDone ? "Reabrir" : "Concluir"}
            </button>

            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  const target = localTask;
                  onClose();
                  onEdit(target);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Editar
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
