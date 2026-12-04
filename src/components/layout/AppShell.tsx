"use client";

import { useState, useEffect, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { MobileNav } from "@/components/layout/MobileNav";
import { CommandCenterModal } from "@/components/command/CommandCenterModal";
import { GlobalSearchModal } from "@/components/command/GlobalSearchModal";
import { AiCopilotModal } from "@/components/command/AiCopilotModal";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { useGlobalShortcuts } from "@/lib/shortcuts";
import { RAGStore } from "@/lib/storage";

interface AppShellProps {
  children: ReactNode;
}

const STANDALONE_PREFIXES = ["/login", "/cadastro", "/portal"];

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const isStandalone = STANDALONE_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  const [isCaptureOpen, setIsCaptureOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);

  useEffect(() => {
    if (!isStandalone) {
      void RAGStore.hydrateFromServer();
    }
  }, [isStandalone]);

  useGlobalShortcuts(
    isStandalone
      ? {}
      : {
          onOpenCapture: () => setIsCaptureOpen(true),
          onOpenSearch: () => setIsSearchOpen(true),
          onNewTask: () => setIsCaptureOpen(true),
          onNewEvent: () => setIsCaptureOpen(true),
          onNewIdea: () => setIsCaptureOpen(true),
        }
  );

  if (isStandalone) {
    return (
      <>
        <div key={pathname} className="animate-page-enter">
          {children}
        </div>
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#090a0f] text-zinc-100 font-sans antialiased">
      {/* Desktop Sidebar */}
      <Sidebar onOpenCapture={() => setIsCaptureOpen(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <Header
          onOpenCapture={() => setIsCaptureOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenAI={() => setIsAiOpen(true)}
        />

        {/* Page Content Viewport com transição suave em todas as rotas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          <div key={pathname} className="animate-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Navigation */}
      <MobileNav onOpenCapture={() => setIsCaptureOpen(true)} />

      {/* Modals */}
      <CommandCenterModal
        isOpen={isCaptureOpen}
        onClose={() => setIsCaptureOpen(false)}
      />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      <AiCopilotModal
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
      />

      {/* Micro-toasts globais */}
      <ToastContainer />
    </div>
  );
}
