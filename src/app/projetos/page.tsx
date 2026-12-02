"use client";

import { useState, useEffect } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Project, ProjectStatus, Priority } from "@/types/rag.types";
import { 
  FolderKanban, 
  Plus, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  ExternalLink,
  Github,
  Code2,
  Calendar
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useRouter } from "next/navigation";

export default function ProjetosPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProject, setNewProject] = useState({
    name: "",
    description: "",
    status: "ATIVO" as ProjectStatus,
    priority: "NORMAL" as Priority,
    dueDate: "",
    color: "#6366f1",
    technologies: "",
    tags: "",
  });

  const loadData = () => {
    setProjects(RAGStore.getProjects());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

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
      technologies: newProject.technologies
        ? newProject.technologies.split(",").map((t) => t.trim())
        : ["TypeScript", "Next.js"],
      tags: newProject.tags ? newProject.tags.split(",").map((t) => t.trim()) : ["Core"],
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
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Projetos & Portfólio</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Centrais de comando para cada iniciativa de Ramon com métricas de entrega e milestones.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Projeto</span>
        </button>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {projects.length === 0 ? (
          <div className="col-span-full text-center py-16 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-8 space-y-3">
            <span className="text-xs font-bold text-[#7C3AED] uppercase tracking-widest block font-mono">
              NO PROJECTS REGISTERED // PORTFOLIO CLEAR
            </span>
            <p className="text-xs text-[#8A8A8A] font-sans max-w-sm mx-auto">
              Nenhum projeto registrado no sistema. Cadastre seu primeiro projeto para acompanhar metas, tarefas e foco.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-bold border border-[#1C1C1C]"
            >
              [ + CRIAR PRIMEIRO PROJETO ]
            </button>
          </div>
        ) : (
          projects.map((p) => {
          return (
            <div
              key={p.id}
              onClick={() => router.push(`/projetos/${p.id}`)}
              className="glass-card rounded-2xl p-6 flex flex-col justify-between cursor-pointer group hover:border-white/20 transition-all space-y-4"
            >
              <div>
                {/* Header Badge & Priority */}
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

                <h3 className="text-lg font-bold text-white group-hover:text-indigo-400 transition-colors">
                  {p.name}
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                  {p.description || "Sem descrição informada."}
                </p>

                {/* Progress bar */}
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden my-4 border border-white/5">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${p.progress}%`,
                      backgroundColor: p.color || "#6366f1",
                    }}
                  />
                </div>

                {/* Stats Matrix */}
                <div className="grid grid-cols-4 gap-2 text-center py-2 px-3 rounded-xl bg-white/[0.02] border border-white/5">
                  <div>
                    <span className="block text-xs font-bold text-white font-mono">
                      {p.tasksCount?.total || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Tarefas</span>
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-emerald-400 font-mono">
                      {p.tasksCount?.completed || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Concluídas</span>
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-indigo-400 font-mono">
                      {p.tasksCount?.inProgress || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Andamento</span>
                  </div>
                  <div>
                    <span
                      className={`block text-xs font-bold font-mono ${
                        (p.tasksCount?.delayed || 0) > 0 ? "text-rose-400" : "text-zinc-400"
                      }`}
                    >
                      {p.tasksCount?.delayed || 0}
                    </span>
                    <span className="text-[10px] text-zinc-500">Atrasadas</span>
                  </div>
                </div>
              </div>

              {/* Technologies & Footer */}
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
          );
        }))}
      </div>

      {/* New Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Criar Novo Projeto"
        description="Cadastre uma nova iniciativa com stack, metas e prioridade."
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Nome do Projeto</label>
            <input
              type="text"
              required
              value={newProject.name}
              onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
              placeholder="Ex: Care System"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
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

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Tecnologias (separadas por vírgula)</label>
            <input
              type="text"
              value={newProject.technologies}
              onChange={(e) => setNewProject({ ...newProject, technologies: e.target.value })}
              placeholder="Next.js 14, TypeScript, PostgreSQL, Prisma"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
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
              Salvar Projeto
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
