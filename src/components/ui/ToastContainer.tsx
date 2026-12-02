"use client";

import { useState, useEffect } from "react";
import { CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";

export interface ToastMessage {
  id: string;
  text: string;
  tone?: "success" | "info" | "error";
}

type ToastListener = (toast: ToastMessage) => void;
const toastListeners = new Set<ToastListener>();

export function emitToast(text: string, tone: ToastMessage["tone"] = "success") {
  if (typeof window === "undefined") return;
  const msg: ToastMessage = {
    id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    tone,
  };
  toastListeners.forEach((l) => l(msg));
}

export function ToastContainer() {
  const [items, setItems] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handler: ToastListener = (toast) => {
      setItems((prev) => [...prev.slice(-2), toast]);
      setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== toast.id));
      }, 2800);
    };
    toastListeners.add(handler);
    return () => {
      toastListeners.delete(handler);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex flex-col gap-2 pointer-events-none">
      {items.map((t) => (
        <div
          key={t.id}
          className={`animate-toast-in pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border backdrop-blur-xl font-mono text-xs shadow-xl ${
            t.tone === "error"
              ? "bg-rose-950/90 border-rose-500/40 text-rose-200"
              : t.tone === "info"
              ? "bg-[#060d18]/90 border-cyan-400/35 text-cyan-200"
              : "bg-[#06120e]/90 border-emerald-500/35 text-emerald-200"
          }`}
        >
          {t.tone === "error" ? (
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          ) : t.tone === "info" ? (
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          )}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}
