"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { RAGStore, subscribeToStore } from "@/lib/storage";
import { FocusSession, Project, Task } from "@/types/rag.types";
import { DollarSign, Clock, Download, FolderKanban, Users, Crown, Lock } from "lucide-react";
import { formatMinutes, formatBRL } from "@/lib/utils";
import { calculatePlanBilling, getPlanConfig } from "@/lib/plans";

export default function FinanceiroPage() {
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("ALL");

  const loadData = () => {
    setSessions(RAGStore.getFocusSessions());
    setProjects(RAGStore.getProjects());
    setTasks(RAGStore.getTasks());
  };

  useEffect(() => {
    loadData();
    return subscribeToStore(loadData);
  }, []);

  const org = RAGStore.getOrganization();
  const planCfg = getPlanConfig(org?.plan);
  const billing = calculatePlanBilling(org?.plan ?? "STARTER", org?.maxSeats ?? 1);
  const defaultRate = org?.defaultHourlyRate ?? 120;

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (selectedProjectId !== "ALL" && s.projectId !== selectedProjectId) return false;
      return true;
    });
  }, [sessions, selectedProjectId]);

  const summary = useMemo(() => {
    let totalMin = 0;
    let billableMin = 0;
    let totalAmount = 0;

    const byProject = new Map<
      string,
      { name: string; clientName: string; minutes: number; rate: number; amount: number }
    >();
    const byDev = new Map<string, { name: string; minutes: number; amount: number }>();

    for (const s of filteredSessions) {
      const proj = projects.find((p) => p.id === s.projectId);
      const rate = s.hourlyRate ?? proj?.hourlyRate ?? defaultRate;
      const isBillable = s.billable !== false;
      const hours = s.durationMin / 60;
      const amount = isBillable ? hours * rate : 0;

      totalMin += s.durationMin;
      if (isBillable) {
        billableMin += s.durationMin;
        totalAmount += amount;
      }

      const pKey = proj?.id || "sem-projeto";
      const prevP = byProject.get(pKey) || {
        name: proj?.name || "Sem Projeto Vinculado",
        clientName: proj?.clientName || "Interno",
        minutes: 0,
        rate,
        amount: 0,
      };
      prevP.minutes += s.durationMin;
      prevP.amount += amount;
      byProject.set(pKey, prevP);

      const devName = s.userName || RAGStore.getUser().name;
      const prevD = byDev.get(devName) || { name: devName, minutes: 0, amount: 0 };
      prevD.minutes += s.durationMin;
      prevD.amount += amount;
      byDev.set(devName, prevD);
    }

    return {
      totalMin,
      billableMin,
      totalAmount,
      byProject: Array.from(byProject.values()).sort((a, b) => b.amount - a.amount),
      byDev: Array.from(byDev.values()).sort((a, b) => b.amount - a.amount),
    };
  }, [filteredSessions, projects, defaultRate]);

  const handleExportCSV = () => {
    if (!planCfg.features.timesheetExport) return;
    const header = "Data,Titulo,Projeto,Dev,Minutos,Faturavel,ValorHora,TotalBRL\n";
    const rows = filteredSessions
      .map((s) => {
        const proj = projects.find((p) => p.id === s.projectId);
        const rate = s.hourlyRate ?? proj?.hourlyRate ?? defaultRate;
        const isBillable = s.billable !== false;
        const total = isBillable ? ((s.durationMin / 60) * rate).toFixed(2) : "0.00";
        return [
          s.startedAt.split("T")[0],
          `"${(s.title || "").replace(/"/g, '""')}"`,
          `"${(proj?.name || "Geral").replace(/"/g, '""')}"`,
          `"${(s.userName || RAGStore.getUser().name).replace(/"/g, '""')}"`,
          s.durationMin,
          isBillable ? "Sim" : "Nao",
          rate,
          total,
        ].join(",");
      })
      .join("\n");

    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `timesheet-${org?.slug || "rag"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalSpentOnTasks = tasks.reduce((acc, t) => acc + (t.spentMin || 0), 0);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1C1C1C]">
        <div>
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            <h1 className="font-mono font-bold text-xl text-white uppercase tracking-wider">
              ASSINATURA & TIMESHEET // FINANCEIRO
            </h1>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Acompanhe sua assinatura por licenças de usuário e o apontamento de horas dos projetos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="bg-[#0A0A0A] border border-[#1C1C1C] rounded-xl px-3 py-2 text-xs font-mono text-white"
          >
            <option value="ALL">Todos os Projetos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {planCfg.features.timesheetExport ? (
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-mono text-xs font-bold"
            >
              <Download className="w-4 h-4" />
              <span>EXPORTAR CSV</span>
            </button>
          ) : (
            <Link
              href="/equipe"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-xs font-bold"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>CSV NO PRO+</span>
            </Link>
          )}
        </div>
      </div>

      {/* Card da Assinatura & Licenças */}
      <div className="rounded-2xl border border-[#7C3AED]/30 bg-[#0A0A0A] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-[#A78BFA]" />
            <span className="font-mono text-xs font-bold text-white uppercase">
              ASSINATURA ATUAL: PLANO {planCfg.name} ({billing.contractedSeats} LICENÇAS)
            </span>
          </div>
          <p className="text-xs text-zinc-400 font-mono">
            Base: {formatBRL(billing.basePrice)} ({billing.includedSeats} incluso
            {billing.includedSeats > 1 ? "s" : ""})
            {billing.extraSeats > 0
              ? ` + ${billing.extraSeats} extra(s) × ${formatBRL(billing.extraSeatPrice)}`
              : ""}
            {" · "}
            Anual (2 meses grátis): <span className="text-cyan-300">{formatBRL(billing.annualTotal)}/ano</span>
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right font-mono">
            <span className="text-[10px] text-zinc-500 block">MENSALIDADE</span>
            <span className="text-2xl font-extrabold text-white">
              {formatBRL(billing.monthlyTotal)}
              <span className="text-xs font-normal text-zinc-500">/mês</span>
            </span>
          </div>
          <Link
            href="/equipe"
            className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono text-xs font-bold"
          >
            GERENCIAR / UPGRADE
          </Link>
        </div>
      </div>

      {/* KPIs de Horas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
        <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5">
          <span className="text-[10px] text-zinc-500 uppercase">HORAS EM PROJETOS (EST.)</span>
          <p className="text-3xl font-extrabold text-emerald-400 mt-1">
            {formatBRL(summary.totalAmount)}
          </p>
          <span className="text-[11px] text-zinc-500 mt-1 block">
            Baseado nas sessões de foco
          </span>
        </div>

        <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5">
          <span className="text-[10px] text-zinc-500 uppercase">HORAS APONTADAS</span>
          <p className="text-3xl font-extrabold text-white mt-1">
            {formatMinutes(summary.billableMin)}
          </p>
          <span className="text-[11px] text-zinc-500 mt-1 block">
            {filteredSessions.length} sessões registradas
          </span>
        </div>

        <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5">
          <span className="text-[10px] text-zinc-500 uppercase">TEMPO TOTAL EM TASKS</span>
          <p className="text-3xl font-extrabold text-[#7C3AED] mt-1">
            {formatMinutes(totalSpentOnTasks)}
          </p>
          <span className="text-[11px] text-zinc-500 mt-1 block">
            Integrado com Modo Foco
          </span>
        </div>
      </div>

      {/* Por Projeto e Por Dev */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-[#1C1C1C]">
            <FolderKanban className="w-4 h-4 text-[#7C3AED]" />
            <h2 className="font-mono text-xs font-bold text-white uppercase">
              HORAS POR PROJETO / CLIENTE
            </h2>
          </div>

          {summary.byProject.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center font-mono">
              Nenhuma sessão de foco registrada ainda. Use o Modo Foco para apontar horas!
            </p>
          ) : (
            <div className="space-y-2">
              {summary.byProject.map((row) => (
                <div
                  key={row.name}
                  className="p-3 rounded-xl bg-[#050505] border border-[#1C1C1C] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-white">{row.name}</p>
                    <p className="text-[11px] text-zinc-500 font-mono">
                      Cliente: {row.clientName}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-sm font-bold text-emerald-400">{formatBRL(row.amount)}</p>
                    <p className="text-[11px] text-zinc-400 flex items-center justify-end gap-1">
                      <Clock className="w-3 h-3" />
                      {formatMinutes(row.minutes)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-5 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-[#1C1C1C]">
            <Users className="w-4 h-4 text-cyan-400" />
            <h2 className="font-mono text-xs font-bold text-white uppercase">
              HORAS POR DEV / MEMBRO
            </h2>
          </div>

          {summary.byDev.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center font-mono">
              Sem apontamentos por membro.
            </p>
          ) : (
            <div className="space-y-2">
              {summary.byDev.map((dev) => (
                <div
                  key={dev.name}
                  className="p-3 rounded-xl bg-[#050505] border border-[#1C1C1C] flex items-center justify-between"
                >
                  <span className="text-xs font-bold text-white">{dev.name}</span>
                  <div className="text-right font-mono">
                    <span className="text-xs font-bold text-cyan-300 block">
                      {formatBRL(dev.amount)}
                    </span>
                    <span className="text-[10px] text-zinc-500">{formatMinutes(dev.minutes)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
