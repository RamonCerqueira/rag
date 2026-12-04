"use client";

import { useState, useEffect, useCallback } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Project, ProjectStatus, Priority } from "@/types/rag.types";
import {
  FolderKanban,
  Plus,
  ArrowRight,
  Github,
  Calendar,
  RefreshCw,
  Lock,
  Globe,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useRouter } from "next/navigation";
import { emitToast } from "@/components/ui/ToastContainer";

interface GithubRepoItem {
  id: number;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  homepage: string;
  language: string;
  topics: string[];
  isPrivate: boolean;
}

export default function ProjetosPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Importação GitHub
  const [ghUsername, setGhUsername] = useState("");
  const [ghRepos, setGhRepos] = useState<GithubRepoItem[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);

  const [newProject, setNewProject] = useState({
    name: "",
    description: "",
    status: "ATIVO" as ProjectStatus,
    priority: "NORMAL" as Priority,
    dueDate: "",
    color: "#6366f1",
    technologies: "",
    tags: "",
    githubUrl: "",
    websiteUrl: "",
    clientName: "",
  });

  const loadData = () => {
    setProjects(RAGStore.getProjects());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  const fetchGithubRepos = useCallback(async (userOverride?: string) => {
    setLoadingRepos(true);
    setGhError(null);
    try {
      const qs = userOverride?.trim()
        ? `?username=${encodeURIComponent(userOverride.trim())}`
        : "";
      const res = await fetch(`/api/integrations/github/repos${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setGhRepos(json.repos || []);
        if (json.username && !userOverride) setGhUsername(json.username);
        if (json.repos?.length > 0 && userOverride) {
          emitToast(`${json.repos.length} repositórios carregados do GitHub`, "info");
        }
      } else {
        setGhError(json.error || "Não foi possível carregar repositórios.");
      }
    } catch {
      setGhError("Erro ao consultar GitHub.");
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  // Tenta carregar automaticamente os repos da integração GitHub ao abrir o modal
  useEffect(() => {
    if (isModalOpen && ghRepos.length === 0) {
      void fetchGithubRepos();
    }
  }, [isModalOpen, ghRepos.length, fetchGithubRepos]);

  const handleSelectGithubRepo = (repoIdStr: string) => {
    const repo = ghRepos.find((r) => String(r.id) === repoIdStr);
    if (!repo) return;

    const techList = [
      repo.language,
      ...repo.topics.slice(0, 4),
    ].filter(Boolean);

    setNewProject((prev) => ({
      ...prev,
      name: repo.name,
      description: repo.description || `Repositório ${repo.fullName} integrado via GitHub.`,
      githubUrl: repo.htmlUrl,
      websiteUrl: repo.homepage || prev.websiteUrl,
      technologies: techList.length > 0 ? techList.join(", ") : prev.technologies || "TypeScript",
      tags: repo.isPrivate ? "GitHub, Privado" : "GitHub, Open Source",
    }));
    emitToast(`Dados importados de ${repo.fullName}!`, "info");
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProject.name.trim()) return;

    RAGStore.saveProject({
      name: newProject.name.trim(),
      description: newProject.description.trim(),
      status: newProject.status,
      priority: newProject.priority,
      dueDate: newProject.dueDate || undefined,
      color: newProject.color,
      githubUrl: newProject.githubUrl.trim() || undefined,
      websiteUrl: newProject.websiteUrl.trim() || undefined,
      clientName: newProject.clientName.trim() || undefined,
      technologies: newProject.technologies
        ? newProject.technologies.split(",").map((t) => t.trim()).filter(Boolean)
        : ["TypeScript", "Next.js"],
      tags: newProject.tags
        ? newProject.tags.split(",").map((t) => t.trim()).filter(Boolean)
        : ["Core"],
    });

    setIsModalOpen(false);
    setNewProject({
      name: "",
      description: "",
      status: "ATIVO",
      priority: "NORMAL",
      dueDate: "",
      color: "#6366f1",
      technologies: "",
      tags: "",
      githubUrl: "",
      websiteUrl: "",
      clientName: "",
    });
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Projetos & Portfólio</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Centrais de comando para cada iniciativa da equipe com métricas de entrega, marcos e GitHub.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Projeto</span>
        </button>
      </div>

      {/* Grid de Projetos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {projects.length === 0 ? (
          <div className="col-span-full text-center py-16 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-8 space-y-3">
            <span className="text-xs font-bold text-[#7C3AED] uppercase tracking-widest block font-mono">
              SEM PROJETOS // PORTFÓLIO LIMPO
            </span>
            <p className="text-xs text-[#8A8A8A] font-sans max-w-sm mx-auto">
              Nenhum projeto cadastrado ainda. Crie do zero ou importe direto de um repositório do GitHub.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-bold border border-[#1C1C1C]"
            >
              [ + CRIAR OU IMPORTAR DO GITHUB ]
            </button>
          </div>
        ) : (
          projects.map((p) => (
            <div
              key={p.id}
              onClick={() => router.push(`/projetos/${p.id}`)}
              className="glass-card rounded-2xl p-6 flex flex-col justify-between cursor-pointer group hover:border-white/20 transition-all space-y-4"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span
                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: `${p.color}15`,
                      borderColor: `${p.color}35`,
                      color: p.color,
                    }}
                  >
                    {p.status}
                  </span>
                  <span className="text-xl font-bold text-white font-mono">{p.progress}%</span>
                </div>

                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white group-hover:text-indigo-400 transition-colors truncate">
                    {p.name}
                  </h3>
                  {p.githubUrl && (
                    <Github className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                  {p.description || "Sem descrição informada."}
                </p>

                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden my-4 border border-white/5">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${p.progress}%`,
                      backgroundColor: p.color || "#6366f1",
                    }}
                  />
                </div>

                <div className="grid grid-cols-4 gap-2 text-center py-2 px-3 rounded-xl bg-white/[0.02] border border-white/5">
                  <div>
                    <span className="block text-xs font-bold text-white font-mono">
                      {p.tasksCount?.total || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Tasks</span>
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-emerald-400 font-mono">
                      {p.tasksCount?.completed || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Feitas</span>
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-indigo-400 font-mono">
                      {p.tasksCount?.inProgress || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Ativas</span>
                  </div>
                  <div>
                    <span
                      className={`block text-xs font-bold font-mono ${
                        (p.tasksCount?.delayed || 0) > 0 ? "text-rose-400" : "text-zinc-400"
                      }`}
                    >
                      {p.tasksCount?.delayed || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Atraso</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {p.technologies.slice(0, 3).map((tech) => (
                    <span
                      key={tech}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-zinc-400 border border-white/5 font-mono"
                    >
                      {tech}
                    </span>
                  ))}
                  {p.technologies.length > 3 && (
                    <span className="text-[10px] px-1.5 py-0.5 text-zinc-500">
                      +{p.technologies.length - 3}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                    {p.dueDate || "Sem prazo"}
                  </span>
                  <span className="text-indigo-400 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    Abrir Painel
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal Novo Projeto (com Portal + Scroll + Importar do GitHub) */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Criar Novo Projeto"
        description="Importe direto do GitHub ou cadastre manualmente com stack, cliente e prazo."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          {/* Bloco Importar do GitHub */}
          <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-400/25 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-cyan-300">
                <Github className="w-4 h-4" />
                IMPORTAR DO GITHUB (OPCIONAL)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">
                {ghRepos.length > 0 ? `${ghRepos.length} repos` : "Público ou Token"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={ghUsername}
                onChange={(e) => setGhUsername(e.target.value)}
                placeholder="Usuário GitHub (ex: RamonCerqueira)"
                className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                disabled={loadingRepos}
                onClick={() => void fetchGithubRepos(ghUsername)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-400/30 font-mono text-[11px] font-bold shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${loadingRepos ? "animate-spin" : ""}`} />
                <span>{loadingRepos ? "BUSCANDO..." : "PUXAR REPOS"}</span>
              </button>
            </div>

            {ghError && (
              <p className="text-[11px] font-mono text-rose-400">[!] {ghError}</p>
            )}

            {ghRepos.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => handleSelectGithubRepo(e.target.value)}
                className="w-full bg-black/60 border border-cyan-400/25 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
              >
                <option value="">Selecione um repositório para preencher automaticamente...</option>
                {ghRepos.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.isPrivate ? "🔒 " : "🌐 "}
                    {r.fullName} {r.language ? `(${r.language})` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Nome do Projeto</label>
              <input
                type="text"
                required
                value={newProject.name}
                onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                placeholder="Ex: Plataforma SaaS"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Cliente (Opcional)</label>
              <input
                type="text"
                value={newProject.clientName}
                onChange={(e) => setNewProject({ ...newProject, clientName: e.target.value })}
                placeholder="Ex: Interno ou Nome do Cliente"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Descrição</label>
            <textarea
              rows={2}
              value={newProject.description}
              onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
              placeholder="Objetivo principal e escopo do projeto..."
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Status</label>
              <select
                value={newProject.status}
                onChange={(e) => setNewProject({ ...newProject, status: e.target.value as ProjectStatus })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="ATIVO">Ativo</option>
                <option value="PLANEJAMENTO">Planejamento</option>
                <option value="EM_ESPERA">Em Espera</option>
                <option value="CONCLUIDO">Concluído</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Prioridade</label>
              <select
                value={newProject.priority}
                onChange={(e) => setNewProject({ ...newProject, priority: e.target.value as Priority })}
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
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Prazo de Entrega</label>
              <input
                type="date"
                value={newProject.dueDate}
                onChange={(e) => setNewProject({ ...newProject, dueDate: e.target.value })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Cor do Projeto</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newProject.color}
                  onChange={(e) => setNewProject({ ...newProject, color: e.target.value })}
                  className="w-8 h-8 rounded-lg bg-transparent cursor-pointer border-0"
                />
                <span className="text-xs font-mono text-zinc-400">{newProject.color}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center gap-1">
                <Github className="w-3 h-3" /> Repositório GitHub
              </label>
              <input
                type="url"
                value={newProject.githubUrl}
                onChange={(e) => setNewProject({ ...newProject, githubUrl: e.target.value })}
                placeholder="https://github.com/..."
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center gap-1">
                <Globe className="w-3 h-3" /> URL / Produção
              </label>
              <input
                type="url"
                value={newProject.websiteUrl}
                onChange={(e) => setNewProject({ ...newProject, websiteUrl: e.target.value })}
                placeholder="https://..."
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">
              Tecnologias (separadas por vírgula)
            </label>
            <input
              type="text"
              value={newProject.technologies}
              onChange={(e) => setNewProject({ ...newProject, technologies: e.target.value })}
              placeholder="Next.js 14, TypeScript, PostgreSQL, Prisma"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/5">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg shadow-indigo-600/25"
            >
              Salvar Projeto
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
