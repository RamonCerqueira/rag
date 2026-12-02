"use client";

import { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { RAGStore } from "@/lib/storage";
import { 
  Plus, 
  CheckSquare, 
  Calendar, 
  Lightbulb, 
  Flame, 
  FolderPlus, 
  Search,
  ArrowRight,
  CornerDownLeft
} from "lucide-react";
import { useRouter } from "next/navigation";

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCapture?: () => void;
}

export function GlobalSearchModal({ isOpen, onClose, onOpenCapture }: GlobalSearchModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{
    tasks: any[];
    projects: any[];
    events: any[];
    ideas: any[];
  }>({ tasks: [], projects: [], events: [], ideas: [] });

  const router = useRouter();

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setResults({ tasks: [], projects: [], events: [], ideas: [] });
    }
  }, [isOpen]);

  useEffect(() => {
    if (query.trim().length > 0) {
      setResults(RAGStore.searchAll(query));
    } else {
      setResults({ tasks: [], projects: [], events: [], ideas: [] });
    }
  }, [query]);

  const handleAction = (route: string) => {
    onClose();
    router.push(route);
  };

  const quickActions = [
    { label: "+ Criar tarefa", action: () => { onClose(); router.push("/tarefas"); }, icon: CheckSquare, key: "T" },
    { label: "+ Criar evento", action: () => { onClose(); router.push("/agenda"); }, icon: Calendar, key: "E" },
    { label: "+ Criar ideia", action: () => { onClose(); router.push("/ideias"); }, icon: Lightbulb, key: "I" },
    { label: "+ Iniciar foco", action: () => { onClose(); router.push("/foco"); }, icon: Flame, key: "F" },
    { label: "+ Criar projeto", action: () => { onClose(); router.push("/projetos"); }, icon: FolderPlus, key: "P" },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="lg">
      <div className="space-y-4 font-mono select-none">
        {/* Command Prompt Header */}
        <div className="relative flex items-center border-b border-[#1C1C1C] pb-3 text-sm">
          <span className="text-[#7C3AED] font-bold text-base mr-2">{">"}</span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="O que você quer fazer?"
            className="w-full bg-transparent text-[#F5F5F5] placeholder-[#555555] focus:outline-none text-sm"
            autoFocus
          />
          <kbd className="px-1.5 py-0.5 rounded bg-[#111111] text-[#8A8A8A] text-[10px] border border-[#1C1C1C]">
            ESC
          </kbd>
        </div>

        {/* If no query, display Developer Command Actions */}
        {!query.trim() ? (
          <div className="space-y-3">
            <div className="text-[10px] uppercase tracking-wider text-[#555555] font-semibold">
              COMANDOS // AÇÕES RÁPIDAS
            </div>
            <div className="space-y-1">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.label}
                    onClick={act.action}
                    className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[#0A0A0A] hover:bg-[#111111] border border-transparent hover:border-[#1C1C1C] text-left transition-colors group"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-[#7C3AED]" />
                      <span className="text-xs text-[#F5F5F5] group-hover:text-white font-medium">
                        {act.label}
                      </span>
                    </div>
                    <kbd className="px-1.5 py-0.5 rounded bg-black text-[#555555] text-[10px] border border-[#1C1C1C] group-hover:text-[#F5F5F5]">
                      {act.key}
                    </kbd>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Search Results */
          <div className="max-h-[50vh] overflow-y-auto space-y-3 pr-1 text-xs">
            {results.tasks.length === 0 &&
            results.projects.length === 0 &&
            results.events.length === 0 &&
            results.ideas.length === 0 ? (
              <div className="text-center py-8 text-[#555555]">
                Nenhum resultado correspondente a "{query}".
              </div>
            ) : null}

            {results.projects.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] uppercase text-[#555555] font-semibold">
                  Projetos ({results.projects.length})
                </div>
                {results.projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleAction(`/projetos/${p.id}`)}
                    className="w-full flex items-center justify-between p-2 rounded-lg bg-[#0A0A0A] hover:bg-[#111111] border border-[#1C1C1C] text-left"
                  >
                    <span className="text-[#F5F5F5] font-semibold">{p.name}</span>
                    <span className="text-[#8A8A8A] text-[10px]">{p.progress}%</span>
                  </button>
                ))}
              </div>
            )}

            {results.tasks.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] uppercase text-[#555555] font-semibold">
                  Tarefas ({results.tasks.length})
                </div>
                {results.tasks.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleAction("/tarefas")}
                    className="w-full flex items-center justify-between p-2 rounded-lg bg-[#0A0A0A] hover:bg-[#111111] border border-[#1C1C1C] text-left"
                  >
                    <span className="text-[#F5F5F5]">{t.title}</span>
                    <span className="text-[#7C3AED] text-[10px]">{t.status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
