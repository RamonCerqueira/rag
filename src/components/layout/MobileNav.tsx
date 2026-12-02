"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { 
  Clock, 
  Calendar, 
  CheckSquare, 
  FolderKanban, 
  MoreHorizontal, 
  Plus,
  Lightbulb,
  Flame,
  BookOpen,
  Radar,
  BarChart3,
  Settings,
  LayoutDashboard,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface MobileNavProps {
  onOpenCapture: () => void;
}

export function MobileNav({ onOpenCapture }: MobileNavProps) {
  const pathname = usePathname();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const mainItems = [
    { name: "Hoje", href: "/hoje", icon: Clock },
    { name: "Agenda", href: "/agenda", icon: Calendar },
    // Center is + Capturar
    { name: "Tarefas", href: "/tarefas", icon: CheckSquare },
    { name: "Projetos", href: "/projetos", icon: FolderKanban },
  ];

  const moreItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Ideias", href: "/ideias", icon: Lightbulb },
    { name: "Foco", href: "/foco", icon: Flame },
    { name: "Diário", href: "/diario", icon: BookOpen },
    { name: "Radar", href: "/radar", icon: Radar },
    { name: "Relatórios", href: "/relatorios", icon: BarChart3 },
    { name: "Configurações", href: "/configuracoes", icon: Settings },
  ];

  return (
    <>
      {/* Mobile Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0c0d14]/95 backdrop-blur-2xl border-t border-white/10 pb-safe">
        <div className="flex items-center justify-around px-2 py-2 relative">
          {/* Hoje */}
          <a
            href="/hoje"
            className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
              pathname === "/hoje" ? "text-indigo-400 font-semibold" : "text-zinc-400"
            }`}
          >
            <Clock className="w-5 h-5 mb-0.5" />
            <span>Hoje</span>
          </a>

          {/* Agenda */}
          <a
            href="/agenda"
            className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
              pathname === "/agenda" ? "text-indigo-400 font-semibold" : "text-zinc-400"
            }`}
          >
            <Calendar className="w-5 h-5 mb-0.5" />
            <span>Agenda</span>
          </a>

          {/* Floating Center Button: + Capturar */}
          <div className="-mt-6 flex flex-col items-center">
            <button
              onClick={onOpenCapture}
              className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-xl shadow-indigo-600/40 border-2 border-[#0c0d14] active:scale-95 transition-transform"
              aria-label="Capturar rápido"
            >
              <Plus className="w-6 h-6" />
            </button>
            <span className="text-[10px] text-zinc-400 mt-0.5 font-medium">Capturar</span>
          </div>

          {/* Tarefas */}
          <a
            href="/tarefas"
            className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
              pathname === "/tarefas" ? "text-indigo-400 font-semibold" : "text-zinc-400"
            }`}
          >
            <CheckSquare className="w-5 h-5 mb-0.5" />
            <span>Tarefas</span>
          </a>

          {/* Projetos or Mais */}
          <a
            href="/projetos"
            className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
              pathname.startsWith("/projetos") ? "text-indigo-400 font-semibold" : "text-zinc-400"
            }`}
          >
            <FolderKanban className="w-5 h-5 mb-0.5" />
            <span>Projetos</span>
          </a>

          {/* Mais Toggle */}
          <button
            onClick={() => setIsMoreOpen(!isMoreOpen)}
            className={`flex flex-col items-center py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
              isMoreOpen ? "text-indigo-400" : "text-zinc-400"
            }`}
          >
            <MoreHorizontal className="w-5 h-5 mb-0.5" />
            <span>Mais</span>
          </button>
        </div>
      </nav>

      {/* "Mais" Mobile Drawer */}
      <AnimatePresence>
        {isMoreOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMoreOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative z-10 bg-[#12141e] border-t border-white/10 rounded-t-3xl p-6 pb-12 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/5">
                <span className="font-semibold text-white text-base">Outras Áreas</span>
                <button
                  onClick={() => setIsMoreOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-4">
                {moreItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <a
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsMoreOpen(false)}
                      className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all ${
                        isActive
                          ? "bg-indigo-600/15 border-indigo-500/40 text-indigo-300"
                          : "bg-white/[0.03] border-white/5 text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      <Icon className="w-6 h-6 mb-1.5 text-indigo-400" />
                      <span className="text-xs font-medium">{item.name}</span>
                    </a>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
