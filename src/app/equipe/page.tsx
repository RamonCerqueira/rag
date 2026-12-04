"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Building2,
  Users,
  UserPlus,
  Copy,
  Check,
  Plus,
  Trash2,
  Shield,
  Layers,
  Sparkles,
  Crown,
  Lock,
} from "lucide-react";
import {
  OrganizationSummary,
  MemberItem,
  TeamItem,
  InvitationItem,
  OrgRole,
  OrgPlan,
} from "@/types/rag.types";
import { RAGStore } from "@/lib/storage";
import { PLAN_LIST, calculatePlanBilling, getPlanConfig } from "@/lib/plans";
import { formatBRL } from "@/lib/utils";

const ROLE_LABELS: Record<OrgRole, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  TECH_LEAD: "Tech Lead",
  DEV: "Dev / Freela",
  CLIENT: "Cliente (Grátis)",
};

export default function EquipePage() {
  const [organization, setOrganization] = useState<OrganizationSummary | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [myRole, setMyRole] = useState<OrgRole>("OWNER");
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Painel de Upgrade de Plano
  const [showUpgradePanel, setShowUpgradePanel] = useState(false);
  const [busyBilling, setBusyBilling] = useState(false);

  // Form nova equipe
  const [teamName, setTeamName] = useState("");
  const [teamDesc, setTeamDesc] = useState("");

  // Form convite
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("DEV");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Form nova empresa
  const [showNewOrg, setShowNewOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgSegment, setNewOrgSegment] = useState("Software & Freela");
  const [newOrgPlan, setNewOrgPlan] = useState<OrgPlan>("STARTER");
  const [newOrgSeats, setNewOrgSeats] = useState(1);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/organizations/current", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        setOrganization(json.data.organization);
        setOrganizations(json.data.organizations);
        setMyRole(json.data.myRole);
        setMembers(json.data.members);
        setTeams(json.data.teams);
        setInvitations(json.data.invitations);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const canManage = myRole === "OWNER" || myRole === "ADMIN";
  const planCfg = getPlanConfig(organization?.plan);
  const usedSeats = members.filter((m) => m.role !== "CLIENT").length;
  const maxSeats = organization?.maxSeats ?? planCfg.includedSeats;
  const billing = calculatePlanBilling(organization?.plan ?? "STARTER", maxSeats);
  const seatPercent = Math.min(100, Math.round((usedSeats / Math.max(1, maxSeats)) * 100));

  const flash = (msg: string, type: "ok" | "err" = "ok") => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleSwitchOrg = async (orgId: string) => {
    const res = await fetch("/api/organizations/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId: orgId }),
    });
    if (res.ok) {
      await RAGStore.hydrateFromServer(true);
      await loadWorkspace();
      flash("Workspace alternado com sucesso!");
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    const res = await fetch("/api/organizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newOrgName.trim(),
        segment: newOrgSegment,
        plan: newOrgPlan,
        seats: newOrgSeats,
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setNewOrgName("");
      setShowNewOrg(false);
      await RAGStore.hydrateFromServer(true);
      await loadWorkspace();
      flash("Nova empresa criada e ativada!");
    } else {
      flash(json.error || "Não foi possível criar nova empresa.", "err");
      if (json.code === "PLAN_LIMIT_REACHED") setShowUpgradePanel(true);
    }
  };

  const handleAddExtraSeat = async (delta = 1) => {
    setBusyBilling(true);
    try {
      const res = await fetch("/api/organizations/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addSeats: delta }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await RAGStore.hydrateFromServer(true);
        await loadWorkspace();
        flash(`+${delta} licença de usuário adicionada! Novo total: ${formatBRL(json.data.billing.monthlyTotal)}/mês.`);
      } else {
        flash(json.error || "Não foi possível adicionar licença.", "err");
        if (json.code === "PLAN_SEAT_CAP") setShowUpgradePanel(true);
      }
    } finally {
      setBusyBilling(false);
    }
  };

  const handleChangePlan = async (targetPlan: OrgPlan) => {
    setBusyBilling(true);
    try {
      const targetCfg = getPlanConfig(targetPlan);
      const nextSeats = Math.max(usedSeats, targetCfg.includedSeats);
      const res = await fetch("/api/organizations/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: targetPlan, maxSeats: nextSeats }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        await RAGStore.hydrateFromServer(true);
        await loadWorkspace();
        setShowUpgradePanel(false);
        flash(`Plano atualizado para ${targetCfg.name} (${formatBRL(json.data.billing.monthlyTotal)}/mês)!`);
      } else {
        flash(json.error || "Erro ao alterar plano.", "err");
      }
    } finally {
      setBusyBilling(false);
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    const res = await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: teamName.trim(),
        description: teamDesc.trim(),
        memberIds: members.map((m) => m.id),
      }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setTeamName("");
      setTeamDesc("");
      await RAGStore.hydrateFromServer(true);
      await loadWorkspace();
      flash("Squad criada com sucesso!");
    } else {
      flash(json.error || "Não foi possível criar a squad.", "err");
      if (json.code === "PLAN_LIMIT_REACHED") setShowUpgradePanel(true);
    }
  };

  const handleDeleteTeam = async (id: string) => {
    const res = await fetch(`/api/teams?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      await loadWorkspace();
      flash("Squad removida.");
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setInviteEmail("");
      await loadWorkspace();
      const url = `${window.location.origin}/cadastro?convite=${json.data.token}`;
      await navigator.clipboard.writeText(url).catch(() => {});
      setCopiedToken(json.data.token);
      setTimeout(() => setCopiedToken(null), 3000);
      flash("Link de convite gerado e copiado!");
    } else {
      flash(json.error || "Não foi possível gerar convite.", "err");
      if (json.code === "SEAT_LIMIT_REACHED") setShowUpgradePanel(true);
    }
  };

  const handleUpdateMemberRole = async (memberId: string, role: OrgRole) => {
    const res = await fetch("/api/organizations/current", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId, role }),
    });
    if (res.ok) {
      await RAGStore.hydrateFromServer(true);
      await loadWorkspace();
      flash("Permissão atualizada!");
    }
  };

  const copyInviteLink = async (token: string) => {
    const url = `${window.location.origin}/cadastro?convite=${token}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2500);
  };

  if (loading && !organization) {
    return (
      <div className="py-20 text-center font-mono text-xs text-zinc-500">
        CARREGANDO WORKSPACE DA EMPRESA...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1C1C1C]">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#7C3AED]" />
            <h1 className="font-mono font-bold text-xl text-white uppercase tracking-wider">
              EMPRESAS, EQUIPES & PLANO // {organization?.name || "WORKSPACE"}
            </h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Gerencie licenças de usuários, upgrade de plano, squads dev e convites da sua empresa.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {canManage && (
            <button
              onClick={() => setShowUpgradePanel(!showUpgradePanel)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-mono text-xs font-bold transition-colors"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>UPGRADE / PLANOS</span>
            </button>
          )}
          <button
            onClick={() => setShowNewOrg(!showNewOrg)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>NOVA EMPRESA</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-mono ${
            feedback.type === "ok"
              ? "bg-emerald-950/30 border-emerald-500/30 text-emerald-300"
              : "bg-rose-950/30 border-rose-500/30 text-rose-300"
          }`}
        >
          {feedback.type === "ok" ? "✓" : "[!]"} {feedback.msg}
        </div>
      )}

      {/* Card de Plano Atual + Licenças + Botão +1 Usuário Extra */}
      <div className="rounded-2xl border border-[#7C3AED]/30 bg-[#0A0A0A] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#7C3AED]/20 text-[#C4B5FD] border border-[#7C3AED]/40 uppercase">
                PLANO {planCfg.name}
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {organization?.subscriptionStatus === "TRIAL" ? "TRIAL 14 DIAS" : "ATIVO"}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Base {formatBRL(billing.basePrice)} ({billing.includedSeats} incluso
              {billing.includedSeats > 1 ? "s" : ""})
              {billing.extraSeats > 0
                ? ` + ${billing.extraSeats} extra(s) × ${formatBRL(billing.extraSeatPrice)}`
                : ` · usuário extra: ${formatBRL(billing.extraSeatPrice)}/mês`}
              {" · "}
              <strong className="text-white font-mono">{formatBRL(billing.monthlyTotal)}/mês</strong>
            </p>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={busyBilling}
                onClick={() => void handleAddExtraSeat(1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-300 border border-emerald-500/30 font-mono text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+1 USUÁRIO EXTRA ({formatBRL(planCfg.extraSeatPrice)})</span>
              </button>
              <button
                onClick={() => setShowUpgradePanel(!showUpgradePanel)}
                className="px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-[#1C1C1C] text-zinc-200 border border-[#1C1C1C] font-mono text-xs font-bold"
              >
                TROCAR PLANO
              </button>
            </div>
          )}
        </div>

        {/* Barra de Uso de Licenças */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-zinc-400">
              LICENÇAS EM USO: <strong className="text-white">{usedSeats} / {maxSeats}</strong>{" "}
              (limite do plano: {planCfg.maxAllowedSeats ?? "ilimitado"})
            </span>
            <span className="text-zinc-500">
              Squads: {teams.length} / {planCfg.maxTeams ?? "∞"} · Portal do Cliente:{" "}
              {planCfg.features.clientPortal ? "Liberado" : "Bloqueado (Pro+)"}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#111111] border border-[#1C1C1C] overflow-hidden">
            <div
              className={`h-full transition-all ${
                seatPercent >= 90 ? "bg-rose-500" : "bg-[#7C3AED]"
              }`}
              style={{ width: `${seatPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Painel Comparativo de Upgrade */}
      {showUpgradePanel && canManage && (
        <div className="rounded-2xl border border-amber-500/30 bg-[#0A0A0A] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h2 className="font-mono text-xs font-bold text-white uppercase">
                ESCOLHA O PLANO IDEAL PARA SUA EQUIPE
              </h2>
            </div>
            <button
              onClick={() => setShowUpgradePanel(false)}
              className="text-xs font-mono text-zinc-500 hover:text-white"
            >
              [ FECHAR ]
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PLAN_LIST.map((p) => {
              const isCurrent = p.id === organization?.plan;
              return (
                <div
                  key={p.id}
                  className={`p-4 rounded-xl border flex flex-col justify-between space-y-4 ${
                    isCurrent
                      ? "bg-[#111111] border-[#7C3AED]"
                      : "bg-[#050505] border-[#1C1C1C]"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-white uppercase">
                        {p.name}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-[#7C3AED]/20 text-[#C4B5FD]">
                          SEU PLANO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">{p.tagline}</p>
                    <p className="font-mono text-2xl font-extrabold text-white">
                      {formatBRL(p.basePrice)}
                      <span className="text-xs font-normal text-zinc-500">/mês</span>
                    </p>
                    <p className="text-[11px] font-mono text-emerald-400">
                      {p.includedSeats} incluso(s) · +{formatBRL(p.extraSeatPrice)}/usuário extra
                    </p>
                    <ul className="space-y-1.5 pt-2 text-xs text-zinc-300">
                      {p.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    disabled={isCurrent || busyBilling}
                    onClick={() => void handleChangePlan(p.id)}
                    className={`w-full py-2 rounded-xl font-mono text-xs font-bold transition-colors ${
                      isCurrent
                        ? "bg-white/5 text-zinc-500 cursor-default"
                        : "bg-[#7C3AED] hover:bg-[#6D28D9] text-white"
                    }`}
                  >
                    {isCurrent ? "PLANO ATUAL" : `ATIVAR ${p.name.toUpperCase()}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Form Nova Empresa */}
      {showNewOrg && (
        <form
          onSubmit={handleCreateOrg}
          className="rounded-2xl border border-[#7C3AED]/40 bg-[#0A0A0A] p-5 space-y-4"
        >
          <h2 className="font-mono text-xs font-bold text-white uppercase">
            Cadastrar Nova Empresa / Filial
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="Nome da empresa"
              className="bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
            />
            <input
              type="text"
              value={newOrgSegment}
              onChange={(e) => setNewOrgSegment(e.target.value)}
              placeholder="Segmento"
              className="bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
            />
            <select
              value={newOrgPlan}
              onChange={(e) => {
                const nextP = e.target.value as OrgPlan;
                setNewOrgPlan(nextP);
                setNewOrgSeats(getPlanConfig(nextP).includedSeats);
              }}
              className="bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs font-mono text-white"
            >
              <option value="STARTER">Starter (R$ 59,90)</option>
              <option value="PRO">Pro (R$ 99,90)</option>
              <option value="STUDIO">Studio (R$ 199,90)</option>
            </select>
            <input
              type="number"
              min={1}
              value={newOrgSeats}
              onChange={(e) => setNewOrgSeats(Math.max(1, Number(e.target.value) || 1))}
              placeholder="Qtd. usuários"
              className="bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono text-xs font-bold"
            >
              CRIAR E ATIVAR
            </button>
            <button
              type="button"
              onClick={() => setShowNewOrg(false)}
              className="px-4 py-2 rounded-xl bg-white/5 text-zinc-400 font-mono text-xs"
            >
              CANCELAR
            </button>
          </div>
        </form>
      )}

      {/* Seus Workspaces */}
      <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 space-y-3">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
          SEUS WORKSPACES ({organizations.length})
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {organizations.map((org) => {
            const active = org.id === organization?.id;
            return (
              <button
                key={org.id}
                onClick={() => !active && void handleSwitchOrg(org.id)}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  active
                    ? "bg-[#111111] border-[#7C3AED] text-white"
                    : "bg-[#050505] border-[#1C1C1C] text-zinc-400 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs truncate">{org.name}</span>
                  {active && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#7C3AED]/20 text-[#A78BFA]">
                      ATIVO
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-500 font-mono mt-1 flex items-center justify-between">
                  <span>{org.plan}</span>
                  <span>{org.maxSeats} licenças</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Membros & Convites */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#1C1C1C]">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#7C3AED]" />
              <h2 className="font-mono text-xs font-bold text-white uppercase">
                MEMBROS DA EMPRESA ({members.length})
              </h2>
            </div>
          </div>

          <div className="space-y-2.5">
            {members.map((m) => {
              const allTasks = RAGStore.getTasks();
              const mTasks = allTasks.filter((t) => t.assigneeId === m.userId);
              const mOpen = mTasks.filter((t) => t.status !== "CONCLUIDO" && t.status !== "ARQUIVADO").length;
              const mDone = mTasks.filter((t) => t.status === "CONCLUIDO").length;
              const mFocusMin = RAGStore.getFocusSessions()
                .filter((f) => f.userId === m.userId)
                .reduce((acc, f) => acc + f.durationMin, 0);

              return (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[#050505] border border-[#1C1C1C] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white truncate">{m.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#111111] text-indigo-300 border border-[#1C1C1C]">
                        {ROLE_LABELS[m.role]}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 font-mono truncate">{m.email}</p>
                    <div className="flex items-center gap-3 mt-1.5 text-[10px] font-mono">
                      <span className="text-cyan-300">{mOpen} ativas</span>
                      <span className="text-emerald-400">{mDone} concluídas</span>
                      <span className="text-zinc-500">
                        {Math.round((mFocusMin / 60) * 10) / 10}h foco
                      </span>
                    </div>
                  </div>

                  {canManage && m.role !== "OWNER" && (
                    <select
                      value={m.role}
                      onChange={(e) => void handleUpdateMemberRole(m.id, e.target.value as OrgRole)}
                      className="bg-[#0A0A0A] border border-[#1C1C1C] rounded-lg px-2.5 py-1 text-[11px] font-mono text-zinc-200"
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="TECH_LEAD">Tech Lead</option>
                      <option value="DEV">Dev / Freela</option>
                      <option value="CLIENT">Cliente (Grátis)</option>
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Convidar */}
        <div className="lg:col-span-5 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#1C1C1C]">
            <UserPlus className="w-4 h-4 text-cyan-400" />
            <h2 className="font-mono text-xs font-bold text-white uppercase">
              CONVIDAR PARA A EQUIPE
            </h2>
          </div>

          {canManage ? (
            <form onSubmit={handleCreateInvite} className="space-y-3">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="E-mail do dev/freela (opcional)"
                className="w-full bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                className="w-full bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#7C3AED]"
              >
                <option value="DEV">Dev / Freelancer (usa 1 licença)</option>
                <option value="TECH_LEAD">Tech Lead (usa 1 licença)</option>
                <option value="ADMIN">Administrador (usa 1 licença)</option>
                <option value="CLIENT">Cliente — somente leitura (grátis)</option>
              </select>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 font-mono text-xs font-bold"
              >
                GERAR LINK DE CONVITE
              </button>
            </form>
          ) : (
            <p className="text-xs text-zinc-500 flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Apenas Owner/Admin pode gerar links de convite.
            </p>
          )}

          {invitations.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#1C1C1C]">
              <span className="text-[10px] font-mono text-zinc-500 uppercase">
                CONVITES PENDENTES ({invitations.length})
              </span>
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="p-2.5 rounded-xl bg-[#050505] border border-[#1C1C1C] flex items-center justify-between gap-2 text-xs"
                >
                  <p className="font-mono text-[11px] text-white truncate">
                    {inv.email || "Link aberto"} · {ROLE_LABELS[inv.role]}
                  </p>
                  <button
                    onClick={() => void copyInviteLink(inv.token)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#111111] hover:bg-[#1C1C1C] text-zinc-300 font-mono text-[10px]"
                  >
                    {copiedToken === inv.token ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>COPIADO</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>COPIAR LINK</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Squads */}
      <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-[#1C1C1C]">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#7C3AED]" />
            <h2 className="font-mono text-xs font-bold text-white uppercase">
              SQUADS / EQUIPES DE TRABALHO ({teams.length} / {planCfg.maxTeams ?? "∞"})
            </h2>
          </div>
          {planCfg.maxTeams !== null && teams.length >= planCfg.maxTeams && (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-400">
              <Lock className="w-3 h-3" /> Limite do plano {planCfg.name}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {teams.map((t) => (
            <div
              key={t.id}
              className="p-4 rounded-xl bg-[#050505] border border-[#1C1C1C] flex flex-col justify-between space-y-2"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">{t.name}</h3>
                  {t.description && (
                    <p className="text-xs text-zinc-500 mt-0.5">{t.description}</p>
                  )}
                </div>
                {canManage && (
                  <button
                    onClick={() => void handleDeleteTeam(t.id)}
                    className="text-zinc-600 hover:text-rose-400 p-1"
                    title="Remover squad"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 pt-2 border-t border-[#1C1C1C]">
                <span>{t.memberIds.length} membros</span>
                <span>{t.projectsCount ?? 0} projetos</span>
              </div>
            </div>
          ))}
        </div>

        {canManage && (
          <form onSubmit={handleCreateTeam} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2">
            <input
              type="text"
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Nome da nova squad (ex: Frontend, Mobile, Freelas)"
              className="sm:col-span-5 bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
            />
            <input
              type="text"
              value={teamDesc}
              onChange={(e) => setTeamDesc(e.target.value)}
              placeholder="Descrição rápida"
              className="sm:col-span-5 bg-[#050505] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2 px-3 rounded-xl bg-[#111111] hover:bg-[#1C1C1C] text-white border border-[#1C1C1C] font-mono text-xs font-bold"
            >
              + SQUAD
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
