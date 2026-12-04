"use client";

import { useState, useEffect, useMemo } from "react";
import { Modal } from "@/components/ui/Modal";
import { parseNaturalLanguageCommand } from "@/lib/nlp-parser";
import { RAGStore } from "@/lib/storage";
import { getLocalDateStr } from "@/lib/utils";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import { 
  Sparkles, 
  CheckCircle2, 
  Lightbulb, 
  Calendar, 
  Clock, 
  FolderKanban, 
  ArrowRight,
  Flame,
  SendHorizontal
} from "lucide-react";
import { Priority, Project } from "@/types/rag.types";

interface CommandCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export function CommandCenterModal({ isOpen, onClose, initialQuery = "" }: CommandCenterModalProps) {
  const [input, setInput] = useState(initialQuery);
  const [projects, setProjects] = useState<Project[]>([]);
  const [manualTypeOverride, setManualTypeOverride] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setProjects(RAGStore.getProjects());
      setInput(initialQuery || "");
      setManualTypeOverride(null);
    }
  }, [isOpen, initialQuery]);

  // Parse natural language in real-time (inclui @menção de membros da equipe)
  const parsed = useMemo(() => {
    const result = parseNaturalLanguageCommand(input, projects, RAGStore.getMembers());
    if (manualTypeOverride) {
      return { ...result, type: manualTypeOverride as any };
    }
    return result;
  }, [input, projects, manualTypeOverride]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim()) return;

    if (parsed.type === "idea") {
      RAGStore.saveIdea({
        title: parsed.title || input,
        description: `Capturado via Central de Comandos.`,
        potential: 4,
        priority: parsed.priority || "NORMAL",
        status: "CAPTURADA",
        tags: ["Captura Rápida"],
      });
    } else if (parsed.type === "event") {
      RAGStore.saveEvent({
        title: parsed.title || input,
        description: `Lembrete agendado via Captura Rápida.`,
        type: "LEMBRETE",
        startDate: parsed.date || getLocalDateStr(),
        startTime: parsed.time || "09:00",
        endTime: parsed.time ? `${parseInt(parsed.time.split(":")[0]) + 1}:00` : "10:00",
        projectId: parsed.projectId,
      });
    } else {
      // Padrão: Tarefa
      RAGStore.saveTask({
        title: parsed.title || input,
        description: `Adicionado via Central de Comandos.`,
        status: "A_FAZER",
        priority: parsed.priority || "NORMAL",
        dueDate: parsed.date,
        dueTime: parsed.time,
        projectId: parsed.projectId,
        assigneeId: parsed.assigneeId,
        tags: ["Captura Rápida"],
        estimatedMin: 30,
      });
    }

    triggerTaskCelebration();
    setInput("");
    onClose();
  };

  const samplePrompts = [
    "Criar tela de login do Care System amanhã às 14h",
    "Ideia: criar SaaS para técnicos",
    "Lembrar de verificar servidor SQL sexta às 9h",
    "Estudar arquitetura de microsserviços hoje às 18h",
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="xl"
      title="Central de Captura Rápida"
      description="Digite naturalmente em uma única linha. O R.A.G. detecta intenção, prazos, projetos e prioridade."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Main Smart Input */}
        <div className="relative rounded-xl border border-indigo-500/30 bg-[#0d0e15] p-3 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all shadow-inner">
          <div className="flex items-start gap-2">
            <Sparkles className="w-5 h-5 text-indigo-400 mt-1 shrink-0 animate-pulse" />
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="Ex: Criar tela de login do Care System amanhã às 14h urgente..."
              rows={2}
              className="w-full bg-transparent text-base text-white placeholder-zinc-500 focus:outline-none resize-none font-medium"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/5 mt-2">
            <span className="text-xs text-zinc-500 flex items-center gap-1.5">
              Pressione <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-300 font-mono text-[10px]">Enter</kbd> para salvar
            </span>
            <button
              type="submit"
              disabled={!input.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold transition-colors"
            >
              Capturar
              <SendHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Live Detected Entity Pill Preview */}
        {input.trim() && (
          <div className="rounded-xl border border-white/10 bg-[#161824] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-zinc-400 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-indigo-400" />
                Interpretação Inteligente
              </span>
              <span className="text-[11px] text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">
                {(parsed.confidence * 100).toFixed(0)}% Confiança
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Type Badge with toggle */}
              <div className="flex items-center rounded-lg bg-white/5 border border-white/10 p-0.5">
                <button
                  type="button"
                  onClick={() => setManualTypeOverride("task")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    parsed.type === "task"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Tarefa
                </button>
                <button
                  type="button"
                  onClick={() => setManualTypeOverride("idea")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    parsed.type === "idea"
                      ? "bg-amber-600 text-white shadow-sm"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Ideia
                </button>
                <button
                  type="button"
                  onClick={() => setManualTypeOverride("event")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    parsed.type === "event"
                      ? "bg-cyan-600 text-white shadow-sm"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Evento / Lembrete
                </button>
              </div>

              {/* Project Badge */}
              {parsed.projectName && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-medium">
                  <FolderKanban className="w-3.5 h-3.5" />
                  {parsed.projectName}
                </span>
              )}

              {/* Date Badge */}
              {parsed.date && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  {parsed.date}
                </span>
              )}

              {/* Time Badge */}
              {parsed.time && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  {parsed.time}
                </span>
              )}

              {/* Priority Badge */}
              {parsed.priority && (
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                  parsed.priority === "URGENTE"
                    ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                    : parsed.priority === "ALTA"
                    ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                    : "bg-zinc-800 border-white/10 text-zinc-300"
                }`}>
                  <Flame className="w-3.5 h-3.5" />
                  {parsed.priority}
                </span>
              )}
            </div>

            {/* Extracted Clean Title */}
            <div className="pt-2 border-t border-white/5 text-xs text-zinc-300 flex items-center gap-2">
              <span className="text-zinc-500 font-medium">Item a ser gravado:</span>
              <span className="text-white font-semibold">{parsed.title || input}</span>
            </div>
          </div>
        )}

        {/* Quick sample prompt chips */}
        <div className="pt-1">
          <div className="text-[11px] uppercase tracking-wider text-zinc-500 mb-2 font-medium">
            Exemplos Rápidos para Testar
          </div>
          <div className="flex flex-wrap gap-1.5">
            {samplePrompts.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setInput(prompt)}
                className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-200 border border-white/5 transition-all flex items-center gap-1.5"
              >
                <ArrowRight className="w-3 h-3 text-indigo-400" />
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
