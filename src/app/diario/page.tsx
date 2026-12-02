"use client";

import { useState, useEffect } from "react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { JournalEntry } from "@/types/rag.types";
import { 
  BookOpen, 
  Clock, 
  Code2, 
  Palette, 
  GraduationCap, 
  Users, 
  Sparkles, 
  Trophy, 
  AlertCircle, 
  Lightbulb, 
  Check, 
  Save, 
  Calendar,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { triggerTaskCelebration } from "@/components/ui/Confetti";
import { formatMinutes } from "@/lib/utils";
import { format, subDays, addDays } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function DiarioPage() {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  const dateStr = format(currentDate, "yyyy-MM-dd");

  const loadData = () => {
    const entries = RAGStore.getJournalEntries();
    const found = entries.find((e) => e.date === dateStr);
    if (found) {
      setEntry(found);
    } else {
      // Fallback empty entry for the day
      setEntry({
        id: `jrn-${dateStr}`,
        date: dateStr,
        happenings: "",
        learnings: "",
        decisions: "",
        achievements: "",
        issues: "",
        timeCodingMin: 0,
        timeDesignMin: 0,
        timeStudyMin: 0,
        timeMeetingMin: 0,
        createdAt: new Date().toISOString(),
      });
    }
  };

  useEffect(() => {
    loadData();
    const unsub = subscribeToStore(loadData);
    return unsub;
  }, [dateStr]);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!entry) return;

    RAGStore.saveJournalEntry(entry);
    triggerTaskCelebration();
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  if (!entry) return null;

  const totalMinutes =
    entry.timeCodingMin +
    entry.timeDesignMin +
    entry.timeStudyMin +
    entry.timeMeetingMin;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Diário de Produtividade</h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Registro executivo diário: aprendizados, decisões tomadas, conquistas e distribuição de tempo.
          </p>
        </div>

        {/* Date Navigator */}
        <div className="flex items-center gap-2 bg-[#11131b] border border-white/10 rounded-2xl p-1.5 self-start sm:self-auto">
          <button
            onClick={() => setCurrentDate(subDays(currentDate, 1))}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-white font-mono px-2">
            {format(currentDate, "dd 'de' MMMM", { locale: ptBR })}
          </span>
          <button
            onClick={() => setCurrentDate(addDays(currentDate, 1))}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 1. Time Distribution Dashboard (Requested in Spec) */}
      <div className="glass-card rounded-3xl p-6 space-y-4 border-indigo-500/20 bg-gradient-to-br from-[#121524] via-[#0f111a] to-[#090a0f]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Distribuição de Tempo do Dia
            </span>
          </div>
          <span className="text-xs font-mono font-bold text-indigo-300">
            Total: {formatMinutes(totalMinutes)}
          </span>
        </div>

        {/* 4 Time Categories Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Código */}
          <div className="p-3.5 rounded-2xl bg-black/30 border border-white/5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-indigo-400 font-medium">
              <Code2 className="w-3.5 h-3.5" />
              Código
            </div>
            <span className="text-xl font-bold font-mono text-white block">
              {formatMinutes(entry.timeCodingMin)}
            </span>
            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
              <input
                type="number"
                step="15"
                min="0"
                value={entry.timeCodingMin}
                onChange={(e) =>
                  setEntry({ ...entry, timeCodingMin: parseInt(e.target.value) || 0 })
                }
                className="w-16 bg-[#090a0f] border border-white/10 rounded px-1.5 py-0.5 text-zinc-300 font-mono text-center focus:outline-none"
              />
              <span>minutos</span>
            </div>
          </div>

          {/* Design */}
          <div className="p-3.5 rounded-2xl bg-black/30 border border-white/5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-purple-400 font-medium">
              <Palette className="w-3.5 h-3.5" />
              Design
            </div>
            <span className="text-xl font-bold font-mono text-white block">
              {formatMinutes(entry.timeDesignMin)}
            </span>
            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
              <input
                type="number"
                step="15"
                min="0"
                value={entry.timeDesignMin}
                onChange={(e) =>
                  setEntry({ ...entry, timeDesignMin: parseInt(e.target.value) || 0 })
                }
                className="w-16 bg-[#090a0f] border border-white/10 rounded px-1.5 py-0.5 text-zinc-300 font-mono text-center focus:outline-none"
              />
              <span>minutos</span>
            </div>
          </div>

          {/* Estudo */}
          <div className="p-3.5 rounded-2xl bg-black/30 border border-white/5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-medium">
              <GraduationCap className="w-3.5 h-3.5" />
              Estudo
            </div>
            <span className="text-xl font-bold font-mono text-white block">
              {formatMinutes(entry.timeStudyMin)}
            </span>
            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
              <input
                type="number"
                step="15"
                min="0"
                value={entry.timeStudyMin}
                onChange={(e) =>
                  setEntry({ ...entry, timeStudyMin: parseInt(e.target.value) || 0 })
                }
                className="w-16 bg-[#090a0f] border border-white/10 rounded px-1.5 py-0.5 text-zinc-300 font-mono text-center focus:outline-none"
              />
              <span>minutos</span>
            </div>
          </div>

          {/* Reuniões */}
          <div className="p-3.5 rounded-2xl bg-black/30 border border-white/5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-amber-400 font-medium">
              <Users className="w-3.5 h-3.5" />
              Reuniões
            </div>
            <span className="text-xl font-bold font-mono text-white block">
              {formatMinutes(entry.timeMeetingMin)}
            </span>
            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
              <input
                type="number"
                step="15"
                min="0"
                value={entry.timeMeetingMin}
                onChange={(e) =>
                  setEntry({ ...entry, timeMeetingMin: parseInt(e.target.value) || 0 })
                }
                className="w-16 bg-[#090a0f] border border-white/10 rounded px-1.5 py-0.5 text-zinc-300 font-mono text-center focus:outline-none"
              />
              <span>minutos</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Structured Executive Journal Sections */}
      <form onSubmit={handleSave} className="space-y-4">
        {/* Conquistas */}
        <div className="glass-card rounded-2xl p-5 space-y-2 border-emerald-500/20">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <Trophy className="w-4 h-4" />
            Conquistas & Vitórias do Dia
          </div>
          <textarea
            rows={2}
            value={entry.achievements || ""}
            onChange={(e) => setEntry({ ...entry, achievements: e.target.value })}
            placeholder="O que foi concluído com excelência hoje? Marcos atingidos, sprints finalizadas..."
            className="w-full bg-[#0d0e15] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Aprendizados */}
        <div className="glass-card rounded-2xl p-5 space-y-2 border-cyan-500/20">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
            <Sparkles className="w-4 h-4" />
            Aprendizados & Insights
          </div>
          <textarea
            rows={2}
            value={entry.learnings || ""}
            onChange={(e) => setEntry({ ...entry, learnings: e.target.value })}
            placeholder="Novas tecnologias descobertas, boas práticas, leitura técnica..."
            className="w-full bg-[#0d0e15] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-cyan-500"
          />
        </div>

        {/* Decisões */}
        <div className="glass-card rounded-2xl p-5 space-y-2 border-indigo-500/20">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-400">
            <Check className="w-4 h-4" />
            Decisões Tomadas
          </div>
          <textarea
            rows={2}
            value={entry.decisions || ""}
            onChange={(e) => setEntry({ ...entry, decisions: e.target.value })}
            placeholder="Decisões de arquitetura, contratação, escopo ou priorização..."
            className="w-full bg-[#0d0e15] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Acontecimentos Gerais */}
        <div className="glass-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
            <BookOpen className="w-4 h-4 text-zinc-400" />
            Acontecimentos Relevantes
          </div>
          <textarea
            rows={2}
            value={entry.happenings || ""}
            onChange={(e) => setEntry({ ...entry, happenings: e.target.value })}
            placeholder="Resumo das interações, conversas com parceiros, reuniões..."
            className="w-full bg-[#0d0e15] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Problemas / Impedimentos */}
        <div className="glass-card rounded-2xl p-5 space-y-2 border-rose-500/20">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-400">
            <AlertCircle className="w-4 h-4" />
            Problemas & Impedimentos
          </div>
          <textarea
            rows={2}
            value={entry.issues || ""}
            onChange={(e) => setEntry({ ...entry, issues: e.target.value })}
            placeholder="Bottlenecks, bugs críticos, gargalos de infra ou dependências externas..."
            className="w-full bg-[#0d0e15] border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-rose-500"
          />
        </div>

        {/* Save bar */}
        <div className="flex items-center justify-end gap-3 pt-3">
          {isSaved && (
            <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 animate-in fade-in">
              <Check className="w-4 h-4" />
              Diário salvo com sucesso!
            </span>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all hover:scale-105 active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>Salvar Diário</span>
          </button>
        </div>
      </form>
    </div>
  );
}
