"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Plus, Building2, LogOut, ChevronDown } from "lucide-react";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { OrganizationSummary, User } from "@/types/rag.types";

interface SidebarProps {
  onOpenCapture: () => void;
}

export function Sidebar({ onOpenCapture }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [user, setUser] = useState<User>(RAGStore.getUser());
  const [activeOrg, setActiveOrg] = useState<OrganizationSummary | null>(RAGStore.getOrganization());
  const [orgs, setOrgs] = useState<OrganizationSummary[]>(RAGStore.getOrganizations());
  const [isOrgMenuOpen, setIsOrgMenuOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setUser(RAGStore.getUser());
      setActiveOrg(RAGStore.getOrganization());
      setOrgs(RAGStore.getOrganizations());
    };
    sync();
    return subscribeToStore(sync);
  }, []);

  const handleSwitchOrg = async (orgId: string) => {
    setIsOrgMenuOpen(false);
    await RAGStore.switchOrganization(orgId);
    router.refresh();
  };

  const handleLogout = async () => {
    await RAGStore.logout();
    router.push("/login");
    router.refresh();
  };

  const navigation = [
    { name: "DASHBOARD", href: "/dashboard", glyph: "◫", hotkey: "D" },
    { name: "HOJE", href: "/hoje", glyph: "◉", hotkey: "H" },
    { name: "AGENDA", href: "/agenda", glyph: "◫", hotkey: "A" },
    { name: "TAREFAS", href: "/tarefas", glyph: "✓", hotkey: "T" },
    { name: "PROJETOS", href: "/projetos", glyph: "◈", hotkey: "P" },
    { name: "BUGS", href: "/bugs", glyph: "❖", hotkey: "B" },
    { name: "IDEIAS", href: "/ideias", glyph: "✦", hotkey: "I" },
    { name: "FOCO", href: "/foco", glyph: "◴", hotkey: "F" },
    { name: "DIÁRIO", href: "/diario", glyph: "≡", hotkey: "L" },
    { name: "RADAR", href: "/radar", glyph: "◌", hotkey: "R" },
    { name: "RELATÓRIOS", href: "/relatorios", glyph: "▤", hotkey: "M" },
  ];

  const workspaceNav = [
    { name: "EQUIPE & EMPRESAS", href: "/equipe", glyph: "◎" },
    { name: "FINANCEIRO / HORAS", href: "/financeiro", glyph: "$" },
    { name: "CONFIG", href: "/configuracoes", glyph: "⚙" },
  ];

  return (
    <aside className="hidden lg:flex w-60 flex-col border-r border-[#1C1C1C] bg-[#050505]/95 backdrop-blur-xl h-screen sticky top-0 shrink-0 select-none z-30 font-sans">
      {/* Brand Header */}
      <div className="p-4 border-b border-[#1C1C1C]">
        <Link href="/dashboard" className="flex items-center justify-between gap-2 group">
          <BrandLogo size="sm" showWordmark />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" title="Sistema Online" />
        </Link>

        {/* Seletor de Empresa / Workspace */}
        <div className="relative mt-3">
          <button
            onClick={() => setIsOrgMenuOpen(!isOrgMenuOpen)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0A0A0A] hover:bg-[#111111] border border-[#1C1C1C] text-left transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
              <span className="font-mono text-[11px] font-semibold text-[#F5F5F5] truncate">
                {activeOrg?.name || "Workspace Local"}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-zinc-500 shrink-0" />
          </button>

          {isOrgMenuOpen && (
            <div className="absolute left-0 right-0 mt-1 rounded-xl bg-[#0A0A0A] border border-[#1C1C1C] shadow-xl p-1.5 z-50 space-y-1">
              {orgs.map((org) => (
                <button
                  key={org.id}
                  onClick={() => void handleSwitchOrg(org.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg font-mono text-[11px] flex items-center justify-between transition-colors ${
                    org.id === activeOrg?.id
                      ? "bg-[#7C3AED]/20 text-white font-bold"
                      : "text-zinc-400 hover:bg-[#111111] hover:text-white"
                  }`}
                >
                  <span className="truncate">{org.name}</span>
                  <span className="text-[9px] text-zinc-500">{org.myRole}</span>
                </button>
              ))}
              <Link
                href="/equipe"
                onClick={() => setIsOrgMenuOpen(false)}
                className="block w-full text-center px-2 py-1.5 rounded-lg bg-[#111111] hover:bg-[#1C1C1C] text-[#A78BFA] font-mono text-[10px] font-bold border-t border-[#1C1C1C]"
              >
                + GERENCIAR / NOVA EMPRESA
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Quick Action Button */}
      <div className="p-3">
        <button
          onClick={onOpenCapture}
          className="w-full flex items-center justify-between py-2 px-3 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] font-mono text-xs border border-[#1C1C1C] hover:border-[#7C3AED]/40 transition-all group"
        >
          <div className="flex items-center gap-2">
            <Plus className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span className="font-semibold">+ CAPTURAR</span>
          </div>
          <kbd className="px-1.5 py-0.5 rounded bg-black text-[#8A8A8A] text-[10px] border border-[#1C1C1C] group-hover:text-white">
            N
          </kbd>
        </button>
      </div>

      {/* Primary Navigation Links */}
      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
        <div className="px-2 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#555555]">
          NAVEGAÇÃO // CORE
        </div>
        {navigation.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`relative flex items-center gap-2.5 px-3 py-2 rounded-lg font-mono text-xs transition-all ${
                isActive
                  ? "bg-[#111111] text-[#F5F5F5] border border-[#1C1C1C] font-semibold"
                  : "text-[#8A8A8A] hover:text-[#F5F5F5] hover:bg-[#0A0A0A]"
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-[#7C3AED] shadow-accent-glow" />
              )}
              <span className={`w-4 text-center font-bold ${isActive ? "text-[#7C3AED]" : "text-[#555555]"}`}>
                {item.glyph}
              </span>
              <span className="flex-1 tracking-wider text-[11px]">{item.name}</span>
              {item.name === "RADAR" && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              )}
            </Link>
          );
        })}

        {/* SEÇÃO EMPRESA & GESTÃO */}
        <div className="pt-4 px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-[#555555]">
          EMPRESA // GESTÃO
        </div>
        {workspaceNav.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`relative flex items-center gap-2.5 px-3 py-1.5 rounded-lg font-mono text-[11px] transition-colors ${
                isActive
                  ? "bg-[#111111] text-white border border-[#1C1C1C] font-semibold"
                  : "text-[#8A8A8A] hover:text-white hover:bg-[#0A0A0A]"
              }`}
            >
              <span className={`w-4 text-center ${isActive ? "text-[#7C3AED]" : "text-[#555555]"}`}>
                {item.glyph}
              </span>
              <span className="tracking-wider">{item.name}</span>
            </Link>
          );
        })}
      </div>

      {/* Footer User Card + Logout */}
      <div className="p-3 border-t border-[#1C1C1C] bg-[#050505]">
        <div className="flex items-center justify-between p-2 rounded-lg bg-[#0A0A0A] border border-[#1C1C1C]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded bg-[#111111] border border-[#1C1C1C] flex items-center justify-center font-mono text-[11px] font-bold text-[#F5F5F5] shrink-0">
              {(user.name || "R").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold text-[#F5F5F5] leading-none truncate">
                {user.name}
              </p>
              <p className="font-mono text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
                {activeOrg?.myRole || "ONLINE"}
              </p>
            </div>
          </div>
          <button
            onClick={() => void handleLogout()}
            title="Sair da conta"
            className="p-1.5 rounded hover:bg-[#161616] text-zinc-500 hover:text-rose-400 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
