"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

interface ShortcutOptions {
  onNewTask?: () => void;
  onNewEvent?: () => void;
  onNewIdea?: () => void;
  onStartFocus?: () => void;
  onOpenSearch?: () => void;
  onOpenCapture?: () => void;
}

export function useGlobalShortcuts(options: ShortcutOptions = {}) {
  const router = useRouter();

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Não dispara atalhos de tecla única dentro de campos de formulário
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;

      // Cmd + K ou Ctrl + K (Busca Global / Central de Comandos)
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        options.onOpenSearch ? options.onOpenSearch() : null;
        return;
      }

      // Ignora atalhos simples se houver modificador (Ctrl+C, Ctrl+F, Ctrl+A, Ctrl+T, etc.) ou se estiver em input
      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key.toLowerCase()) {
        case "n":
          e.preventDefault();
          if (options.onNewTask) options.onNewTask();
          else if (options.onOpenCapture) options.onOpenCapture();
          break;
        case "e":
          e.preventDefault();
          if (options.onNewEvent) options.onNewEvent();
          else if (options.onOpenCapture) options.onOpenCapture();
          break;
        case "i":
          e.preventDefault();
          if (options.onNewIdea) options.onNewIdea();
          else if (options.onOpenCapture) options.onOpenCapture();
          break;
        case "f":
          e.preventDefault();
          if (options.onStartFocus) options.onStartFocus();
          else router.push("/foco");
          break;
        case "t":
          e.preventDefault();
          router.push("/tarefas");
          break;
        case "p":
          e.preventDefault();
          router.push("/projetos");
          break;
        case "a":
          e.preventDefault();
          router.push("/agenda");
          break;
        case "c":
          // C for capture
          e.preventDefault();
          if (options.onOpenCapture) options.onOpenCapture();
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [options, router]);
}
