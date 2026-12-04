"use client";

export const dynamic = "force-dynamic";

import { Bug } from "lucide-react";
import { BugLibraryView } from "@/components/bugs/BugLibraryView";

export default function BugsPage() {
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="border-b border-white/5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <Bug className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Biblioteca de Bugs & Soluções
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Base de conhecimento técnica da equipe: pesquise erros anteriores, causa raiz, correções aplicadas e peça diagnóstico à IA.
            </p>
          </div>
        </div>
      </div>

      <BugLibraryView />
    </div>
  );
}
