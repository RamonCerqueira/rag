"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Project, Task, FocusSession, MemberItem } from "@/types/rag.types";
import { 
  FolderKanban, 
  ArrowLeft, 
  Plus, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  ExternalLink, 
  Github, 
  Code2, 
  Check, 
  Play, 
  Flame,
  FileText,
  Milestone as MilestoneIcon
} from "lucide-react";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import { formatMinutes, getLocalDateStr } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { BugLibraryView } from "@/components/bugs/BugLibraryView";
import { TaskDetailModal } from "@/components/tasks/TaskDetailModal";

export default function ProjetoDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [bugsCount, setBugsCount] = useState(0);
  const [activeTab, setActiveTab] = useState<"tarefas" | "bugs" | "milestones" | "stack" | "foco">("tarefas");

  // New task modal
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState("");
  const [viewingTaskId, setViewingTaskId] = useState<string | null>(null);

  const loadData = () => {
    const p = RAGStore.getProjectById(projectId);
    setProject(p || null);
    const allTasks = RAGStore.getTasks().filter((t) => t.projectId === projectId);
    setTasks(allTasks);
    const sessions = RAGStore.getFocusSessions().filter((f) => f.projectId === projectId);
    setFocusSessions(sessions);
    setMembers(RAGStore.getMembers());
    setBugsCount(RAGStore.getBugs().filter((b) => b.projectId === projectId).length);
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, [projectId]);

  if (!project) {
    return (
      <div className="py-20 text-center space-y-4">
        <p className="text-zinc-500">Projeto não encontrado.</p>
        <button
          onClick={() => router.push("/projetos")}
          className="text-xs text-indigo-400 hover:underline"
        >
          ← Voltar para Projetos
        </button>
      </div>
    );
  }

  const handleToggleTask = (task: Task) => {
    const nextStatus = task.status === "CONCLUIDO" ? "A_FAZER" : "CONCLUIDO";
    RAGStore.updateTaskStatus(task.id, nextStatus);
    if (nextStatus === "CONCLUIDO") triggerTaskCelebration();
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    RAGStore.saveTask({
      title: newTaskTitle.trim(),
      projectId: project.id,
      status: "A_FAZER",
      priority: "NORMAL",
      dueDate: getLocalDateStr(),
      estimatedMin: 30,
      assigneeId: newTaskAssigneeId || undefined,
    });

    setNewTaskTitle("");
    setNewTaskAssigneeId("");
    setIsNewTaskOpen(false);
    triggerTaskCelebration();
  };

  return (
    <div className="space-y-6">
      {/* Back button */}
      <button
        onClick={() => router.push("/projetos")}
        className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para todos os projetos
      </button>

      {/* Project Hero Header */}
      <div className="glass-card rounded-3xl p-6 relative overflow-hidden border-indigo-500/20 bg-gradient-to-br from-[#121524] via-[#0f111a] to-[#090a0f]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className="text-xs font-semibold px-2.5 py-0.5 rounded-full border"
                style={{
                  backgroundColor: `${project.color}15`,
                  borderColor: `${project.color}35`,
                  color: project.color,
                }}
              >
                {project.status}
              </span>
              <span className="text-xs text-zinc-400 font-mono">
                Prioridade: {project.priority}
              </span>
              {project.hourlyRate ? (
                <span className="text-xs text-emerald-400 font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                  R$ {project.hourlyRate}/h
                </span>
              ) : null}
              <button
                onClick={async () => {
                  const nextVal = !project.isPublicPortal;
                  const res = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isPublicPortal: nextVal }),
                  });
                  const json = await res.json();
                  if (json.success && json.data) {
                    setProject(json.data);
                    if (json.data.isPublicPortal && json.data.publicToken) {
                      const link = `${window.location.origin}/portal/${json.data.publicToken}`;
                      await navigator.clipboard.writeText(link).catch(() => {});
                      alert(`Portal do Cliente ativado! Link copiado:\n${link}`);
                    }
                  } else if (json.error) {
                    if (confirm(`${json.error}\n\nDeseja ir para a tela de Upgrade agora?`)) {
                      router.push("/equipe");
                    }
                  }
                }}
                className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border transition-colors ${
                  project.isPublicPortal
                    ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                    : "bg-white/5 text-zinc-400 border-white/10 hover:text-white"
                }`}
              >
                {project.isPublicPortal ? "Portal do Cliente: ATIVO (Desativar)" : "Ativar Portal do Cliente"}
              </button>
              {project.isPublicPortal && project.publicToken && (
                <button
                  onClick={async () => {
                    const link = `${window.location.origin}/portal/${project.publicToken}`;
                    await navigator.clipboard.writeText(link).catch(() => {});
                    alert(`Link do Portal copiado:\n${link}`);
                  }}
                  className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25"
                >
                  Copiar Link do Cliente
                </button>
              )}
              {project.githubUrl && (
                <button
                  onClick={async () => {
                    const res = await fetch("/api/integrations/github/sync-issues", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ projectId: project.id }),
                    });
                    const json = await res.json();
                    if (res.ok && json.success) {
                      await RAGStore.hydrateFromServer(true);
                      loadData();
                      alert(json.message);
                    } else {
                      alert(json.error || "Erro ao sincronizar issues do GitHub.");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/15"
                >
                  <Github className="w-3 h-3" />
                  <span>Sincronizar Issues</span>
                </button>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {project.name}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1 max-w-2xl leading-relaxed">
              {project.description}
            </p>
          </div>

          {/* Big Progress Ring / Box */}
          <div className="flex items-center gap-6 bg-white/[0.03] border border-white/5 p-4 rounded-2xl shrink-0">
            <div>
              <span className="block text-3xl font-black text-white font-mono tracking-tight">
                {project.progress}%
              </span>
              <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                Progresso Geral
              </span>
            </div>
            <div className="w-24 bg-white/10 h-2.5 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${project.progress}%`,
                  backgroundColor: project.color || "#6366f1",
                }}
              />
            </div>
          </div>
        </div>

        {/* 4 Stats Cards Matrix (Requested in Spec) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10">
          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-xs text-zinc-400 font-medium">Tarefas</span>
            <span className="block text-2xl font-bold text-white font-mono mt-1">
              {project.tasksCount?.total || tasks.length}
            </span>
          </div>
          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-xs text-emerald-400 font-medium">Concluídas</span>
            <span className="block text-2xl font-bold text-emerald-400 font-mono mt-1">
              {project.tasksCount?.completed || 0}
            </span>
          </div>
          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-xs text-indigo-400 font-medium">Em andamento</span>
            <span className="block text-2xl font-bold text-indigo-400 font-mono mt-1">
              {project.tasksCount?.inProgress || 0}
            </span>
          </div>
          <div className="bg-black/30 p-3 rounded-xl border border-white/5">
            <span className="text-xs text-rose-400 font-medium">Atrasadas</span>
            <span className="block text-2xl font-bold text-rose-400 font-mono mt-1">
              {project.tasksCount?.delayed || 0}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-2">
        <button
          onClick={() => setActiveTab("tarefas")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "tarefas"
              ? "bg-indigo-600 text-white"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Tarefas do Projeto ({tasks.length})
        </button>
        <button
          onClick={() => setActiveTab("bugs")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "bugs"
              ? "bg-rose-600 text-white"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Bugs & Soluções ({bugsCount})
        </button>
        <button
          onClick={() => setActiveTab("milestones")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "milestones"
              ? "bg-indigo-600 text-white"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Milestones ({project.milestones.length})
        </button>
        <button
          onClick={() => setActiveTab("stack")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "stack"
              ? "bg-indigo-600 text-white"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Tecnologias & Links
        </button>
        <button
          onClick={() => setActiveTab("foco")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "foco"
              ? "bg-indigo-600 text-white"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Histórico de Foco ({focusSessions.length})
        </button>
      </div>

      {/* Tab: TAREFAS */}
      {activeTab === "tarefas" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">Tarefas associadas ao {project.name}</span>
            <button
              onClick={() => setIsNewTaskOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Tarefa
            </button>
          </div>

          <div className="space-y-2.5">
            {tasks.length === 0 ? (
              <div className="text-center py-12 glass-card rounded-2xl text-zinc-500 text-sm">
                Nenhuma tarefa vinculada a este projeto ainda.
              </div>
            ) : (
              tasks.map((t) => {
                const isDone = t.status === "CONCLUIDO";
                return (
                  <div
                    key={t.id}
                    onClick={() => setViewingTaskId(t.id)}
                    className={`glass-card rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer hover:border-indigo-500/35 transition-all ${
                      isDone ? "opacity-60 bg-white/[0.01]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleTask(t);
                        }}
                        className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all ${
                          isDone
                            ? "bg-emerald-500 border-emerald-400 text-black shadow-glow-emerald"
                            : "border-zinc-600 hover:border-indigo-400 text-transparent"
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                      <div>
                        <h4 className={`text-sm font-semibold ${isDone ? "line-through text-zinc-400" : "text-white"}`}>
                          {t.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 font-mono">
                          <span>{t.priority}</span>
                          {t.assigneeName && <span className="text-cyan-300">@{t.assigneeName}</span>}
                          {t.dueDate && <span>• Prazo: {t.dueDate}</span>}
                          {t.checklist && t.checklist.length > 0 && (
                            <span className="text-indigo-300">
                              • Subtarefas: {t.checklist.filter((c) => c.isCompleted).length}/{t.checklist.length}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/foco?taskId=${t.id}`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-indigo-600 hover:text-white text-zinc-400 text-xs font-medium border border-white/10"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Focar
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab: BUGS & SOLUÇÕES */}
      {activeTab === "bugs" && (
        <BugLibraryView projectId={project.id} projectName={project.name} compact />
      )}

      {/* Tab: MILESTONES */}
      {activeTab === "milestones" && (
        <div className="space-y-3">
          {project.milestones.map((m) => (
            <div
              key={m.id}
              className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    m.isCompleted
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      : "bg-white/5 text-zinc-500 border border-white/10"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h4 className={`text-sm font-semibold ${m.isCompleted ? "text-zinc-400 line-through" : "text-white"}`}>
                    {m.title}
                  </h4>
                  <p className="text-[11px] text-zinc-500 font-mono">
                    {m.isCompleted ? `Concluído em ${m.completedAt}` : `Prazo: ${m.dueDate || "A definir"}`}
                  </p>
                </div>
              </div>
              <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                m.isCompleted ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-800 text-zinc-400"
              }`}>
                {m.isCompleted ? "Entregue" : "Pendente"}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Tab: STACK & LINKS */}
      {activeTab === "stack" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Tech stack */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-400" />
              Stack Tecnológica
            </h3>
            <div className="flex flex-wrap gap-2 pt-1">
              {project.technologies.map((tech) => (
                <span
                  key={tech}
                  className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-zinc-300"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Links & Repos */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-cyan-400" />
              Links & Repositórios
            </h3>
            <div className="space-y-2 pt-1">
              {project.websiteUrl && (
                <a
                  href={project.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/10 border border-white/5 text-xs text-zinc-300 transition-colors"
                >
                  <span>Ambiente de Produção / Demo</span>
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
                </a>
              )}
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/10 border border-white/5 text-xs text-zinc-300 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Github className="w-4 h-4" />
                    Repositório no GitHub
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: FOCO */}
      {activeTab === "foco" && (
        <div className="space-y-3">
          {focusSessions.length === 0 ? (
            <div className="text-center py-12 glass-card rounded-2xl text-zinc-500 text-sm">
              Nenhuma sessão de foco registrada para este projeto ainda.
            </div>
          ) : (
            focusSessions.map((s) => (
              <div
                key={s.id}
                className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <h4 className="text-sm font-semibold text-white">{s.title}</h4>
                  <p className="text-xs text-zinc-400 mt-0.5">{s.notes || "Sessão finalizada"}</p>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-amber-400 font-mono">
                    {formatMinutes(s.durationMin)}
                  </span>
                  <span className="block text-[10px] text-zinc-500">
                    {s.startedAt.split("T")[0]}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Task Detail & Interactive Checklist Modal */}
      <TaskDetailModal
        task={viewingTaskId ? tasks.find((t) => t.id === viewingTaskId) || null : null}
        projects={project ? [project] : []}
        onClose={() => setViewingTaskId(null)}
      />

      {/* Quick Add Task Modal for this project */}
      <Modal
        isOpen={isNewTaskOpen}
        onClose={() => setIsNewTaskOpen(false)}
        title={`Nova Tarefa para ${project.name}`}
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Título da Tarefa</label>
            <input
              type="text"
              required
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Ex: Criar migration para tabela de prontuário"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              autoFocus
            />
          </div>

          {members.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Responsável (Opcional)</label>
              <select
                value={newTaskAssigneeId}
                onChange={(e) => setNewTaskAssigneeId(e.target.value)}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">Sem responsável (livre)</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    @{m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsNewTaskOpen(false)}
              className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              Adicionar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
