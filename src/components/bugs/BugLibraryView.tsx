"use client";

import { useState, useEffect, useMemo } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import {
  BugRecord,
  BugStatus,
  BugSeverity,
  BugEnvironment,
  Project,
  MemberItem,
} from "@/types/rag.types";
import { Modal } from "@/components/ui/Modal";
import { emitToast } from "@/components/ui/ToastContainer";
import { getLocalDateStr } from "@/lib/utils";
import {
  Bug,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronUp,
  ListTodo,
  ShieldAlert,
  Loader2,
  Terminal,
  Wrench,
  BookOpen,
} from "lucide-react";

interface BugLibraryViewProps {
  projectId?: string;
  projectName?: string;
  compact?: boolean;
}

const SEVERITY_META: Record<
  BugSeverity,
  { label: string; cls: string }
> = {
  BAIXA: {
    label: "Baixa",
    cls: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  },
  MEDIA: {
    label: "Média",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  ALTA: {
    label: "Alta",
    cls: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  CRITICA: {
    label: "Crítica",
    cls: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  },
};

const STATUS_META: Record<BugStatus, { label: string; cls: string }> = {
  ABERTO: {
    label: "Aberto",
    cls: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
  INVESTIGANDO: {
    label: "Investigando",
    cls: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  },
  RESOLVIDO: {
    label: "Resolvido",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
};

export function BugLibraryView({
  projectId,
  projectName,
  compact = false,
}: BugLibraryViewProps) {
  const [bugs, setBugs] = useState<BugRecord[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);

  // Filtros
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<"ALL" | BugStatus>("ALL");
  const [filterSeverity, setFilterSeverity] = useState<"ALL" | BugSeverity>("ALL");
  const [filterProject, setFilterProject] = useState<string>(projectId || "ALL");

  // Cards expandidos e cópia
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal de criação / edição / resolução
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBug, setEditingBug] = useState<BugRecord | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formProjectId, setFormProjectId] = useState(projectId || "");
  const [formStatus, setFormStatus] = useState<BugStatus>("ABERTO");
  const [formSeverity, setFormSeverity] = useState<BugSeverity>("MEDIA");
  const [formEnv, setFormEnv] = useState<BugEnvironment>("PROD");
  const [formErrorSnippet, setFormErrorSnippet] = useState("");
  const [formRootCause, setFormRootCause] = useState("");
  const [formSolution, setFormSolution] = useState("");
  const [formPrevention, setFormPrevention] = useState("");
  const [formTags, setFormTags] = useState("");
  const [formCommitUrl, setFormCommitUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Diagnóstico IA
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [similarBugs, setSimilarBugs] = useState<
    Array<{ id: string; title: string; solution?: string | null; projectName?: string }>
  >([]);

  // Modal rápido: criar task a partir do bug
  const [taskBug, setTaskBug] = useState<BugRecord | null>(null);
  const [taskAssigneeId, setTaskAssigneeId] = useState("");

  const loadData = () => {
    setBugs(RAGStore.getBugs());
    setProjects(RAGStore.getProjects());
    setMembers(RAGStore.getMembers());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  useEffect(() => {
    if (projectId) setFilterProject(projectId);
  }, [projectId]);

  const scopedBugs = useMemo(() => {
    return bugs.filter((b) => {
      if (projectId && b.projectId !== projectId) return false;
      if (!projectId && filterProject !== "ALL") {
        if (filterProject === "NONE") {
          if (b.projectId) return false;
        } else if (b.projectId !== filterProject) {
          return false;
        }
      }
      if (filterStatus !== "ALL" && b.status !== filterStatus) return false;
      if (filterSeverity !== "ALL" && b.severity !== filterSeverity) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          b.title,
          b.errorSnippet || "",
          b.rootCause || "",
          b.solution || "",
          b.prevention || "",
          b.projectName || "",
          b.tags.join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [bugs, projectId, filterProject, filterStatus, filterSeverity, searchQuery]);

  const stats = useMemo(() => {
    const base = projectId ? bugs.filter((b) => b.projectId === projectId) : bugs;
    const total = base.length;
    const resolved = base.filter((b) => b.status === "RESOLVIDO").length;
    const open = base.filter((b) => b.status !== "RESOLVIDO").length;
    const recurrent = base.filter((b) => b.occurrences > 1).length;
    return { total, resolved, open, recurrent };
  }, [bugs, projectId]);

  const openCreateModal = () => {
    setEditingBug(null);
    setFormTitle("");
    setFormProjectId(projectId || "");
    setFormStatus("ABERTO");
    setFormSeverity("MEDIA");
    setFormEnv("PROD");
    setFormErrorSnippet("");
    setFormRootCause("");
    setFormSolution("");
    setFormPrevention("");
    setFormTags("");
    setFormCommitUrl("");
    setAiProvider(null);
    setSimilarBugs([]);
    setIsModalOpen(true);
  };

  const openEditModal = (bug: BugRecord, forceResolve = false) => {
    setEditingBug(bug);
    setFormTitle(bug.title);
    setFormProjectId(bug.projectId || projectId || "");
    setFormStatus(forceResolve ? "RESOLVIDO" : bug.status);
    setFormSeverity(bug.severity);
    setFormEnv(bug.environment);
    setFormErrorSnippet(bug.errorSnippet || "");
    setFormRootCause(bug.rootCause || "");
    setFormSolution(bug.solution || "");
    setFormPrevention(bug.prevention || "");
    setFormTags(bug.tags.join(", "));
    setFormCommitUrl(bug.commitOrPrUrl || "");
    setAiProvider(null);
    setSimilarBugs([]);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    setIsSaving(true);

    const parsedTags = formTags
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    await RAGStore.saveBug({
      id: editingBug?.id,
      title: formTitle.trim(),
      projectId: formProjectId || undefined,
      status: formStatus,
      severity: formSeverity,
      environment: formEnv,
      errorSnippet: formErrorSnippet.trim() || undefined,
      rootCause: formRootCause.trim() || undefined,
      solution: formSolution.trim() || undefined,
      prevention: formPrevention.trim() || undefined,
      tags: parsedTags,
      commitOrPrUrl: formCommitUrl.trim() || undefined,
    });

    setIsSaving(false);
    setIsModalOpen(false);
  };

  const handleDiagnoseAI = async () => {
    if (!formTitle.trim() && !formErrorSnippet.trim()) {
      emitToast("Preencha o título ou o trecho do erro para a IA analisar.", "error");
      return;
    }
    setIsDiagnosing(true);
    try {
      const res = await fetch("/api/bugs/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formTitle.trim(),
          errorSnippet: formErrorSnippet.trim(),
          tags: formTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          environment: formEnv,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setAiProvider(json.data.provider);
        setSimilarBugs(json.data.similarBugs || []);
        if (json.data.rootCause && !formRootCause.trim()) {
          setFormRootCause(json.data.rootCause);
        }
        if (json.data.solution && !formSolution.trim()) {
          setFormSolution(json.data.solution);
        }
        if (json.data.prevention && !formPrevention.trim()) {
          setFormPrevention(json.data.prevention);
        }
        emitToast(`Diagnóstico sugerido via ${json.data.provider}`, "info");
      } else {
        emitToast(json.error || "Não foi possível diagnosticar agora", "error");
      }
    } catch {
      emitToast("Erro de conexão ao consultar o diagnóstico IA", "error");
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleCopySolution = (bug: BugRecord) => {
    const content = [
      `# ${bug.title}`,
      bug.rootCause ? `Causa raiz: ${bug.rootCause}` : "",
      bug.solution ? `Solução:\n${bug.solution}` : "",
      bug.prevention ? `Prevenção: ${bug.prevention}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    navigator.clipboard.writeText(content);
    setCopiedId(bug.id);
    emitToast("Solução copiada para a área de transferência");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateTaskFromBug = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskBug) return;

    const priorityMap: Record<BugSeverity, "BAIXA" | "NORMAL" | "ALTA" | "URGENTE"> = {
      BAIXA: "BAIXA",
      MEDIA: "NORMAL",
      ALTA: "ALTA",
      CRITICA: "URGENTE",
    };

    RAGStore.saveTask({
      title: `[BUG] ${taskBug.title}`,
      description: [
        taskBug.errorSnippet ? `Erro:\n${taskBug.errorSnippet}` : "",
        taskBug.rootCause ? `Causa suspeita: ${taskBug.rootCause}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      projectId: taskBug.projectId,
      assigneeId: taskAssigneeId || undefined,
      status: "A_FAZER",
      priority: priorityMap[taskBug.severity],
      dueDate: getLocalDateStr(),
      estimatedMin: 45,
      tags: Array.from(new Set(["bug", ...taskBug.tags])),
    });

    setTaskBug(null);
    setTaskAssigneeId("");
  };

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-card rounded-2xl p-4">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            Total na Biblioteca
          </span>
          <div className="text-2xl font-bold text-white mt-1 font-mono">{stats.total}</div>
        </div>
        <div className="glass-card rounded-2xl p-4 border-emerald-500/20">
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
            Resolvidos (Documentados)
          </span>
          <div className="text-2xl font-bold text-emerald-300 mt-1 font-mono">{stats.resolved}</div>
        </div>
        <div className="glass-card rounded-2xl p-4 border-rose-500/20">
          <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400">
            Em Aberto / Investigando
          </span>
          <div className="text-2xl font-bold text-rose-300 mt-1 font-mono">{stats.open}</div>
        </div>
        <div className="glass-card rounded-2xl p-4 border-amber-500/20">
          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
            Bugs Recorrentes
          </span>
          <div className="text-2xl font-bold text-amber-300 mt-1 font-mono">{stats.recurrent}</div>
        </div>
      </div>

      {/* Barra de busca, filtros e botão Novo Bug */}
      <div className="glass-card rounded-2xl p-3.5 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cole a mensagem de erro, tag, causa ou solução..."
            className="w-full bg-[#0d0e15] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!projectId && (
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="bg-[#0d0e15] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">Todos os Projetos</option>
              <option value="NONE">Geral / Infra</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as "ALL" | BugStatus)}
            className="bg-[#0d0e15] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">Todos Status</option>
            <option value="ABERTO">Aberto</option>
            <option value="INVESTIGANDO">Investigando</option>
            <option value="RESOLVIDO">Resolvido</option>
          </select>

          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value as "ALL" | BugSeverity)}
            className="bg-[#0d0e15] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">Todas Severidades</option>
            <option value="CRITICA">Crítica</option>
            <option value="ALTA">Alta</option>
            <option value="MEDIA">Média</option>
            <option value="BAIXA">Baixa</option>
          </select>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-all shadow-lg shadow-indigo-500/20"
          >
            <Plus className="w-3.5 h-3.5" />
            Registrar Bug
          </button>
        </div>
      </div>

      {/* Lista de Bugs */}
      {scopedBugs.length === 0 ? (
        <div className="glass-card rounded-2xl py-12 px-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6 text-indigo-400" />
          </div>
          <h3 className="text-sm font-semibold text-white">
            {searchQuery
              ? "Nenhum bug encontrado para essa busca"
              : compact
              ? `Nenhum bug registrado em ${projectName || "este projeto"}`
              : "Sua Biblioteca de Bugs ainda está vazia"}
          </h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Registre erros encontrados, stack traces e como foram corrigidos. Da próxima vez que o mesmo erro aparecer, sua equipe encontra o fix em segundos.
          </p>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Registrar Primeiro Bug
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {scopedBugs.map((bug) => {
            const isExpanded = !!expandedIds[bug.id];
            const sev = SEVERITY_META[bug.severity];
            const st = STATUS_META[bug.status];

            return (
              <div
                key={bug.id}
                className={`glass-card rounded-2xl border transition-all overflow-hidden ${
                  bug.status === "RESOLVIDO"
                    ? "border-emerald-500/15 hover:border-emerald-500/30"
                    : bug.severity === "CRITICA"
                    ? "border-rose-500/30"
                    : "border-white/10 hover:border-indigo-500/30"
                }`}
              >
                {/* Cabeçalho do Card */}
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div
                    className="flex-1 cursor-pointer space-y-1.5"
                    onClick={() =>
                      setExpandedIds((prev) => ({ ...prev, [bug.id]: !prev[bug.id] }))
                    }
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${st.cls}`}
                      >
                        {st.label}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border ${sev.cls}`}
                      >
                        {sev.label}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/5 text-zinc-400 border border-white/10">
                        {bug.environment}
                      </span>
                      {bug.projectName && !projectId && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/20">
                          {bug.projectName}
                        </span>
                      )}
                      {bug.occurrences > 1 && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {bug.occurrences}x ocorrências
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
                      <Bug className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>{bug.title}</span>
                    </h3>

                    {bug.errorSnippet && !isExpanded && (
                      <p className="text-xs font-mono text-zinc-400 truncate max-w-2xl bg-black/30 px-2.5 py-1 rounded-lg border border-white/5">
                        {bug.errorSnippet}
                      </p>
                    )}

                    {bug.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {bug.tags.map((tag) => (
                          <span
                            key={tag}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSearchQuery(tag);
                            }}
                            className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-indigo-500/20 text-zinc-400 hover:text-indigo-200 border border-white/5 cursor-pointer transition-colors"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Ações rápidas */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {bug.status !== "RESOLVIDO" && (
                      <>
                        <button
                          onClick={() => openEditModal(bug, true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition-colors"
                          title="Documentar solução e marcar como resolvido"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Resolver
                        </button>
                        <button
                          onClick={() => {
                            setTaskBug(bug);
                            setTaskAssigneeId("");
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-xs font-semibold transition-colors"
                          title="Criar task na sprint para corrigir este bug"
                        >
                          <ListTodo className="w-3.5 h-3.5" />
                          Task
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => RAGStore.incrementBugOccurrence(bug.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-200 border border-white/10 text-xs font-medium transition-colors"
                      title="Aconteceu novamente (+1 ocorrência)"
                    >
                      <RefreshCw className="w-3 h-3" />
                      +1
                    </button>

                    {bug.solution && (
                      <button
                        onClick={() => handleCopySolution(bug)}
                        className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 transition-colors"
                        title="Copiar solução"
                      >
                        {copiedId === bug.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      onClick={() => openEditModal(bug)}
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 transition-colors"
                      title="Editar bug"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => {
                        if (window.confirm(`Remover "${bug.title}" da biblioteca?`)) {
                          RAGStore.deleteBug(bug.id);
                        }
                      }}
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 border border-white/10 transition-colors"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() =>
                        setExpandedIds((prev) => ({ ...prev, [bug.id]: !prev[bug.id] }))
                      }
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 transition-colors"
                      title={isExpanded ? "Recolher detalhes" : "Ver detalhes e solução"}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Detalhes expandidos */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/5 space-y-3 bg-black/20">
                    {bug.errorSnippet && (
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400 flex items-center gap-1.5 mb-1">
                          <Terminal className="w-3 h-3" />
                          Mensagem de Erro / Stack Trace
                        </span>
                        <pre className="text-xs font-mono text-rose-200/90 bg-[#08090e] border border-rose-500/20 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap">
                          {bug.errorSnippet}
                        </pre>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-white/[0.02] border border-white/5 p-3">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1.5 mb-1">
                          <AlertTriangle className="w-3 h-3" />
                          Causa Raiz
                        </span>
                        <p className="text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
                          {bug.rootCause || "Ainda não documentada."}
                        </p>
                      </div>

                      <div className="rounded-xl bg-emerald-500/[0.04] border border-emerald-500/20 p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                            <Wrench className="w-3 h-3" />
                            Solução Aplicada
                          </span>
                          {bug.solution && (
                            <button
                              onClick={() => handleCopySolution(bug)}
                              className="text-[10px] font-mono text-emerald-300 hover:text-white inline-flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              Copiar
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
                          {bug.solution || "Aguardando resolução."}
                        </p>
                      </div>
                    </div>

                    {bug.prevention && (
                      <div className="rounded-xl bg-indigo-500/[0.05] border border-indigo-500/15 p-3">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-300 flex items-center gap-1.5 mb-1">
                          <ShieldAlert className="w-3 h-3" />
                          Como Evitar no Futuro
                        </span>
                        <p className="text-xs text-zinc-300 whitespace-pre-wrap">
                          {bug.prevention}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500 font-mono">
                      <div className="flex flex-wrap items-center gap-3">
                        <span>Reportado por: {bug.reportedByName || "Equipe"}</span>
                        {bug.resolvedByName && (
                          <span className="text-emerald-400">
                            Resolvido por: {bug.resolvedByName}
                          </span>
                        )}
                      </div>
                      {bug.commitOrPrUrl && (
                        <a
                          href={bug.commitOrPrUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                        >
                          Ver Commit / PR
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Criar / Editar / Resolver Bug */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingBug ? "Editar / Documentar Bug" : "Registrar Bug na Biblioteca"}
        description="Documente o erro e o fix para que a equipe resolva ocorrências futuras em segundos."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">
              Título do Bug *
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex: Modal preso dentro de página com animação CSS"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {!projectId && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Projeto</label>
                <select
                  value={formProjectId}
                  onChange={(e) => setFormProjectId(e.target.value)}
                  className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Geral / Infraestrutura</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Status</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as BugStatus)}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="ABERTO">Aberto</option>
                <option value="INVESTIGANDO">Investigando</option>
                <option value="RESOLVIDO">Resolvido</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Severidade</label>
              <select
                value={formSeverity}
                onChange={(e) => setFormSeverity(e.target.value as BugSeverity)}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="BAIXA">Baixa</option>
                <option value="MEDIA">Média</option>
                <option value="ALTA">Alta</option>
                <option value="CRITICA">Crítica</option>
              </select>
            </div>

            {projectId && (
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Ambiente</label>
                <select
                  value={formEnv}
                  onChange={(e) => setFormEnv(e.target.value as BugEnvironment)}
                  className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="PROD">Produção</option>
                  <option value="STAGING">Staging</option>
                  <option value="LOCAL">Local</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!projectId && (
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Ambiente</label>
                <select
                  value={formEnv}
                  onChange={(e) => setFormEnv(e.target.value as BugEnvironment)}
                  className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="PROD">Produção</option>
                  <option value="STAGING">Staging</option>
                  <option value="LOCAL">Local</option>
                </select>
              </div>
            )}
            <div className={projectId ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Tags (separadas por vírgula)
              </label>
              <input
                type="text"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
                placeholder="Ex: nextjs, prisma, nginx, css, cors"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-zinc-300">
                Mensagem de Erro / Stack Trace
              </label>
              <button
                type="button"
                onClick={handleDiagnoseAI}
                disabled={isDiagnosing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 text-violet-300 border border-violet-500/30 text-[11px] font-semibold transition-all disabled:opacity-50"
              >
                {isDiagnosing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {isDiagnosing ? "Analisando..." : "Sugerir Diagnóstico com IA"}
              </button>
            </div>
            <textarea
              rows={3}
              value={formErrorSnippet}
              onChange={(e) => setFormErrorSnippet(e.target.value)}
              placeholder="Cole aqui o erro do console, log do servidor ou código HTTP..."
              className="w-full bg-[#08090e] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-rose-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Matches da Biblioteca + Provedor IA */}
          {aiProvider && (
            <div className="rounded-xl bg-violet-500/10 border border-violet-500/25 p-3 space-y-2">
              <div className="text-[11px] font-mono text-violet-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Sugestão preenchida via {aiProvider}
              </div>
              {similarBugs.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-zinc-400">
                    Bugs semelhantes encontrados na sua biblioteca:
                  </span>
                  {similarBugs.map((sb) => (
                    <div
                      key={sb.id}
                      className="text-xs text-zinc-200 bg-black/30 rounded-lg px-2.5 py-1.5 border border-white/5"
                    >
                      <span className="font-semibold text-emerald-300">{sb.title}</span>
                      {sb.projectName && (
                        <span className="text-zinc-500 ml-1.5">({sb.projectName})</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Causa Raiz
              </label>
              <textarea
                rows={3}
                value={formRootCause}
                onChange={(e) => setFormRootCause(e.target.value)}
                placeholder="Por que o erro aconteceu?"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-emerald-300 mb-1">
                Solução Aplicada (Como foi resolvido)
              </label>
              <textarea
                rows={3}
                value={formSolution}
                onChange={(e) => setFormSolution(e.target.value)}
                placeholder="Passo a passo, comando ou ajuste no código..."
                className="w-full bg-[#0d0e15] border border-emerald-500/25 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Prevenção (Opcional)
              </label>
              <input
                type="text"
                value={formPrevention}
                onChange={(e) => setFormPrevention(e.target.value)}
                placeholder="Ex: Usar Portal no Modal / criar teste unitário"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Link do Commit / PR (Opcional)
              </label>
              <input
                type="url"
                value={formCommitUrl}
                onChange={(e) => setFormCommitUrl(e.target.value)}
                placeholder="https://github.com/org/repo/commit/..."
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-3.5 py-2 text-xs text-zinc-400 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingBug ? "Salvar Alterações" : "Salvar na Biblioteca"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal rápido: Bug -> Task na Sprint */}
      <Modal
        isOpen={!!taskBug}
        onClose={() => setTaskBug(null)}
        title="Criar Task na Sprint a partir do Bug"
        description={taskBug ? `A task será criada com título "[BUG] ${taskBug.title}".` : undefined}
      >
        <form onSubmit={handleCreateTaskFromBug} className="space-y-4">
          {members.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Atribuir Responsável
              </label>
              <select
                value={taskAssigneeId}
                onChange={(e) => setTaskAssigneeId(e.target.value)}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">Sem responsável (livre na sprint)</option>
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
              onClick={() => setTaskBug(null)}
              className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              Criar Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
