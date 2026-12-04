"use client";

import { useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Bot, Sparkles, Send, Copy, Check, Calendar, AlertTriangle, Lightbulb, Mail } from "lucide-react";
import { emitToast } from "@/components/ui/ToastContainer";

interface AiCopilotModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AiCopilotModal({ isOpen, onClose }: AiCopilotModalProps) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ provider: string; analysis: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const runAction = async (
    mode: "sprint_summary" | "daily_plan" | "validate_idea" | "chat",
    customPrompt?: string
  ) => {
    setLoading(true);
    try {
      const res = await fetch("/api/integrations/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, prompt: customPrompt ?? prompt }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setResult({ provider: json.provider, analysis: json.analysis });
        if (customPrompt === undefined) setPrompt("");
      } else {
        emitToast(json.error || "Erro ao consultar Copiloto IA", "error");
      }
    } catch {
      emitToast("Falha de conexão com o Copiloto IA", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.analysis).catch(() => {});
    setCopied(true);
    emitToast("Resposta copiada!", "info");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="COPILOTO IA // ASSISTENTE DO WORKSPACE"
      description="Priorize backlog, planeje seu dia, destrave atrasos ou gere mensagens de status para clientes."
      maxWidth="lg"
    >
      <div className="space-y-4">
        {/* Ações Rápidas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
          <button
            type="button"
            disabled={loading}
            onClick={() => void runAction("sprint_summary")}
            className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/40 text-zinc-200 flex flex-col items-start gap-1 text-left"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-bold">Resumo Sprint</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void runAction("daily_plan")}
            className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-indigo-500/15 border border-white/10 hover:border-indigo-400/40 text-zinc-200 flex flex-col items-start gap-1 text-left"
          >
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-bold">Planejar Dia</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() =>
              void runAction("chat", "Quais tasks estão atrasadas e como destravar agora?")
            }
            className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/40 text-zinc-200 flex flex-col items-start gap-1 text-left"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-bold">Destravar Atrasos</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() =>
              void runAction(
                "chat",
                "Escreva uma mensagem profissional e curta de status para enviar ao cliente no WhatsApp."
              )
            }
            className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-400/40 text-zinc-200 flex flex-col items-start gap-1 text-left"
          >
            <Mail className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-bold">Msg p/ Cliente</span>
          </button>
        </div>

        {/* Input Livre */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!prompt.trim()) return;
            void runAction("chat");
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Pergunte sobre tasks, prazos, ideias ou peça um texto..."
            className="flex-1 bg-black/50 border border-white/10 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-mono text-xs font-bold"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{loading ? "..." : "ENVIAR"}</span>
          </button>
        </form>

        {/* Área de Resposta */}
        {loading ? (
          <div className="p-6 rounded-xl bg-black/40 border border-cyan-400/20 text-center font-mono text-xs text-cyan-300 animate-pulse">
            ⚡ Analisando tasks, projetos e agenda do workspace...
          </div>
        ) : result ? (
          <div className="p-4 rounded-xl bg-black/60 border border-cyan-400/25 space-y-2.5">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-cyan-300 font-bold uppercase">
                <Bot className="w-3.5 h-3.5" />
                {result.provider}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 hover:text-white"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? "COPIADO" : "COPIAR"}</span>
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-mono text-xs text-zinc-200 leading-relaxed max-h-72 overflow-y-auto">
              {result.analysis}
            </pre>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-zinc-400 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
              Dica: dentro do modal de qualquer tarefa você também pode gerar o checklist técnico automaticamente com IA!
            </span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[11px] text-zinc-500 font-mono">
          <span>Lê dados reais da sua empresa</span>
          <Link
            href="/configuracoes"
            onClick={onClose}
            className="text-cyan-400 hover:underline"
          >
            Configurar chave OpenAI / Gemini →
          </Link>
        </div>
      </div>
    </Modal>
  );
}
