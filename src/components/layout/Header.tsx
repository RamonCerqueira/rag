"use client";

import { useState, useEffect } from "react";
import { Search, Bell, Plus, Sparkles } from "lucide-react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { NotificationItem } from "@/types/rag.types";
import { Modal } from "@/components/ui/Modal";

interface HeaderProps {
  onOpenCapture: () => void;
  onOpenSearch: () => void;
  onOpenAI?: () => void;
}

export function Header({ onOpenCapture, onOpenSearch, onOpenAI }: HeaderProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [syncStatus, setSyncStatus] = useState(RAGStore.getSyncState().status);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [timeStr, setTimeStr] = useState("");

  useEffect(() => {
    setNotifications(RAGStore.getNotifications());
    setSyncStatus(RAGStore.getSyncState().status);
    const unsub = subscribeToStore(() => {
      setNotifications(RAGStore.getNotifications());
      setSyncStatus(RAGStore.getSyncState().status);
    });

    const updateClock = () => {
      const d = new Date();
      const h = d.getHours().toString().padStart(2, "0");
      const m = d.getMinutes().toString().padStart(2, "0");
      const s = d.getSeconds().toString().padStart(2, "0");
      setTimeStr(`${h}:${m}:${s}`);
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => {
      unsub();
      clearInterval(interval);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <>
      <header className="sticky top-0 z-20 flex h-12 w-full items-center justify-between border-b border-[#1C1C1C] bg-[#050505]/95 backdrop-blur-md px-4 sm:px-6 select-none font-mono">
        {/* Compact Search Bar Launcher */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenSearch}
            className="flex items-center gap-2.5 rounded-md border border-[#1C1C1C] bg-[#0A0A0A] hover:bg-[#111111] hover:border-[#333333] px-3 py-1 text-xs text-[#8A8A8A] hover:text-[#F5F5F5] transition-all"
          >
            <kbd className="text-[11px] font-bold text-[#7C3AED]">⌘ K</kbd>
            <span className="text-[11px]">Buscar qualquer coisa... (CTRL + K)</span>
          </button>
        </div>

        {/* Right Status & Actions */}
        <div className="flex items-center gap-3">
          {/* Live Monospace Clock */}
          {timeStr && (
            <span className="hidden sm:inline-block text-xs font-mono text-[#8A8A8A] tracking-wider">
              {timeStr}
            </span>
          )}

          {/* Botão Copiloto IA Global */}
          {onOpenAI && (
            <button
              onClick={onOpenAI}
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 px-2.5 py-1 text-xs font-semibold text-cyan-200 transition-all"
              title="Abrir Copiloto IA do Workspace"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-[11px]">IA</span>
            </button>
          )}

          {/* Quick Capture Button */}
          <button
            onClick={onOpenCapture}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#111111] hover:bg-[#171717] border border-[#1C1C1C] hover:border-[#7C3AED]/50 px-2.5 py-1 text-xs font-semibold text-[#F5F5F5] transition-all group"
          >
            <Plus className="w-3.5 h-3.5 text-[#7C3AED] group-hover:scale-110 transition-transform" />
            <span className="text-[11px]">+ Capturar</span>
          </button>

          {/* Notifications / Radar Bell */}
          <button
            onClick={() => setIsNotifOpen(true)}
            className="relative p-1.5 rounded-md border border-[#1C1C1C] bg-[#0A0A0A] hover:bg-[#111111] text-[#8A8A8A] hover:text-[#F5F5F5] transition-colors"
            aria-label="Alertas do Sistema"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
            )}
          </button>

          {/* Indicador de conexão real com PostgreSQL */}
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#8A8A8A] pl-2 border-l border-[#1C1C1C]">
            <span
              className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                syncStatus === "online"
                  ? "bg-emerald-400"
                  : syncStatus === "connecting"
                  ? "bg-amber-400"
                  : "bg-zinc-500"
              }`}
            />
            <span
              className={`text-[10px] uppercase tracking-wider font-semibold ${
                syncStatus === "online"
                  ? "text-emerald-400"
                  : syncStatus === "connecting"
                  ? "text-amber-400"
                  : "text-zinc-400"
              }`}
            >
              {syncStatus === "online"
                ? "PG Online"
                : syncStatus === "connecting"
                ? "Sync..."
                : "Local"}
            </span>
          </div>
        </div>
      </header>

      {/* Drawer de Alertas */}
      <Modal
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        title="TELEMETRIA // ALERTAS"
        description="Alertas do seu sistema pessoal em tempo real."
        maxWidth="md"
      >
        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1 font-mono text-xs">
          {notifications.length === 0 ? (
            <div className="text-center py-8 text-[#555555]">
              [OK] NENHUM ALERTA PENDENTE
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => RAGStore.markNotificationRead(n.id)}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  n.isRead
                    ? "bg-[#0A0A0A] border-[#1C1C1C] text-[#8A8A8A]"
                    : "bg-[#111111] border-[#7C3AED]/40 text-[#F5F5F5]"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs">{n.title}</span>
                  {!n.isRead && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
                  )}
                </div>
                <p className="text-[11px] text-[#8A8A8A] font-sans">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </Modal>
    </>
  );
}
