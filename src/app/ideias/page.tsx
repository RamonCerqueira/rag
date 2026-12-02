"use client";

import { useState, useEffect } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { Idea, IdeaStatus, Priority } from "@/types/rag.types";
import { 
  Lightbulb, 
  Plus, 
  Star, 
  Rocket, 
  FolderPlus, 
  CheckCircle2, 
  Tag, 
  ArrowRight,
  Sparkles,
  Search,
  Filter
} from "lucide-react";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import { getIdeaStatusBadge } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { useRouter } from "next/navigation";

const IDEA_STAGES: IdeaStatus[] = [
  "CAPTURADA",
  "EXPLORANDO",
  "VALIDANDO",
  "MVP",
  "PROJETO",
  "PAUSADA",
  "ARQUIVADA",
];

export default function IdeiasPage() {
  const router = useRouter();
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [selectedStage, setSelectedStage] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newIdea, setNewIdea] = useState({
    title: "",
    description: "",
    problem: "",
    solution: "",
    targetAudience: "",
    potential: 4,
    priority: "NORMAL" as Priority,
    status: "CAPTURADA" as IdeaStatus,
    tags: "",
    notes: "",
  });

  const loadData = () => {
    setIdeas(RAGStore.getIdeas());
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, []);

  const filteredIdeas = ideas.filter((idea) => {
    if (selectedStage !== "ALL" && idea.status !== selectedStage) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = idea.title.toLowerCase().includes(q);
      const matchProblem = idea.problem?.toLowerCase().includes(q);
      const matchSolution = idea.solution?.toLowerCase().includes(q);
      if (!matchTitle && !matchProblem && !matchSolution) return false;
    }
    return true;
  });

  const handleConvertToProject = (ideaId: string) => {
    const newProject = RAGStore.convertIdeaToProject(ideaId);
    if (newProject) {
      triggerTaskCelebration();
      router.push(`/projetos/${newProject.id}`);
    }
  };

  const handleCreateIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdea.title.trim()) return;

    RAGStore.saveIdea({
      title: newIdea.title.trim(),
      description: newIdea.description.trim(),
      problem: newIdea.problem.trim(),
      solution: newIdea.solution.trim(),
      targetAudience: newIdea.targetAudience.trim(),
      potential: newIdea.potential,
      priority: newIdea.priority,
      status: newIdea.status,
      notes: newIdea.notes.trim(),
      tags: newIdea.tags ? newIdea.tags.split(",").map((t) => t.trim()) : ["Ideia"],
    });

    setIsModalOpen(false);
    triggerTaskCelebration();
    setNewIdea({
      title: "",
      description: "",
      problem: "",
      solution: "",
      targetAudience: "",
      potential: 4,
      priority: "NORMAL",
      status: "CAPTURADA",
      tags: "",
      notes: "",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Lightbulb className="w-6 h-6 text-amber-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Laboratório de Ideias</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Incubadora pessoal para validação de problemas, soluções e transformação de ideias em projetos ativos.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-lg shadow-amber-600/25 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Ideia</span>
        </button>
      </div>

      {/* Filter / Funnel Stages Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#11131b] border border-white/10 rounded-2xl p-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por ideia, problema ou solução..."
            className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Funnel Stage Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setSelectedStage("ALL")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
              selectedStage === "ALL"
                ? "bg-white/10 border-white/20 text-white"
                : "border-transparent text-zinc-400 hover:text-white"
            }`}
          >
            Todas ({ideas.length})
          </button>
          {IDEA_STAGES.map((st) => {
            const count = ideas.filter((i) => i.status === st).length;
            return (
              <button
                key={st}
                onClick={() => setSelectedStage(st)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  selectedStage === st
                    ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                    : "border-transparent text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Ideas Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredIdeas.length === 0 ? (
          <div className="col-span-full text-center py-16 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-8 space-y-3">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-widest block font-mono">
              NO IDEAS LOGGED // INCUBATOR CLEAR
            </span>
            <p className="text-xs text-[#8A8A8A] font-sans max-w-sm mx-auto">
              Nenhuma ideia cadastrada no laboratório. Capture problemas e soluções de mercado para validar antes de transformar em projetos.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-bold border border-[#1C1C1C]"
            >
              [ + CAPTURAR NOVA IDEIA ]
            </button>
          </div>
        ) : (
          filteredIdeas.map((idea) => {
          const badge = getIdeaStatusBadge(idea.status);
          const isReadyToProject = idea.status !== "PROJETO";

          return (
            <div
              key={idea.id}
              className="glass-card rounded-3xl p-6 flex flex-col justify-between space-y-4 group hover:border-amber-500/30 transition-all"
            >
              <div className="space-y-3">
                {/* Header: Status and Star Rating */}
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.color}`}>
                    {badge.label}
                  </span>

                  <div className="flex items-center gap-1 bg-white/[0.03] border border-white/5 px-2.5 py-1 rounded-full">
                    <span className="text-[10px] text-zinc-400 font-medium mr-1">Potencial:</span>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3 h-3 ${
                          i < idea.potential ? "fill-amber-400 text-amber-400" : "text-zinc-700"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Title */}
                <h3 className="text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                  {idea.title}
                </h3>

                {/* Problem & Solution Blocks */}
                {idea.problem && (
                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400/80 block">
                      O Problema
                    </span>
                    <p className="text-xs text-zinc-300 leading-relaxed">{idea.problem}</p>
                  </div>
                )}

                {idea.solution && (
                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/80 block">
                      A Solução Proposta
                    </span>
                    <p className="text-xs text-zinc-300 leading-relaxed">{idea.solution}</p>
                  </div>
                )}

                {idea.targetAudience && (
                  <div className="text-xs text-zinc-400">
                    <span className="text-zinc-500 font-medium">Público-alvo:</span> {idea.targetAudience}
                  </div>
                )}

                {/* Tags */}
                {idea.tags && idea.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {idea.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-zinc-400 border border-white/5"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Button: Transformar em Projeto */}
              <div className="pt-4 border-t border-white/5 flex items-center justify-between gap-3">
                <span className="text-[11px] text-zinc-500 font-mono">
                  Criada em {idea.createdAt.split("T")[0]}
                </span>

                {isReadyToProject ? (
                  <button
                    onClick={() => handleConvertToProject(idea.id)}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-white text-xs font-semibold shadow-lg shadow-amber-600/20 transition-all hover:scale-105 active:scale-95"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Transformar em Projeto</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    Já transformado em Projeto
                  </span>
                )}
              </div>
            </div>
          );
        }))}
      </div>

      {/* New Idea Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Capturar Nova Ideia"
        description="Descreva o problema identificado, o público e a solução antes de codificar."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateIdea} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Título da Ideia</label>
            <input
              type="text"
              required
              value={newIdea.title}
              onChange={(e) => setNewIdea({ ...newIdea, title: e.target.value })}
              placeholder="Ex: SaaS de Ordens de Serviço para Técnicos"
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Qual o Problema que ela resolve?</label>
            <textarea
              rows={2}
              value={newIdea.problem}
              onChange={(e) => setNewIdea({ ...newIdea, problem: e.target.value })}
              placeholder="Ex: Técnicos perdem 1h por dia passando notas de papel para o computador..."
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300 mb-1">Solução Proposta</label>
            <textarea
              rows={2}
              value={newIdea.solution}
              onChange={(e) => setNewIdea({ ...newIdea, solution: e.target.value })}
              placeholder="Ex: PWA offline com assinatura eletrônica e envio no WhatsApp..."
              className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Público-Alvo</label>
              <input
                type="text"
                value={newIdea.targetAudience}
                onChange={(e) => setNewIdea({ ...newIdea, targetAudience: e.target.value })}
                placeholder="Ex: Técnicos autônomos, assistências"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Potencial (1 a 5 Estrelas)</label>
              <select
                value={newIdea.potential}
                onChange={(e) => setNewIdea({ ...newIdea, potential: parseInt(e.target.value) })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
              >
                <option value={5}>★★★★★ (5 - Altíssimo Potencial)</option>
                <option value={4}>★★★★☆ (4 - Alto Potencial)</option>
                <option value={3}>★★★☆☆ (3 - Médio Potencial)</option>
                <option value={2}>★★☆☆☆ (2 - Baixo)</option>
                <option value={1}>★☆☆☆☆ (1 - Experimental)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Status no Funil</label>
              <select
                value={newIdea.status}
                onChange={(e) => setNewIdea({ ...newIdea, status: e.target.value as IdeaStatus })}
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                {IDEA_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Tags (separadas por vírgula)</label>
              <input
                type="text"
                value={newIdea.tags}
                onChange={(e) => setNewIdea({ ...newIdea, tags: e.target.value })}
                placeholder="SaaS, Mobile, B2B"
                className="w-full bg-[#0d0e15] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-lg shadow-amber-600/30"
            >
              Salvar no Laboratório
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
