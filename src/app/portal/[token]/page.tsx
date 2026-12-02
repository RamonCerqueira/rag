"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Circle, Calendar, ExternalLink, Layers } from "lucide-react";

interface PortalData {
  organizationName: string;
  name: string;
  description?: string;
  clientName?: string;
  status: string;
  progress: number;
  startDate?: string;
  dueDate?: string;
  technologies: string[];
  websiteUrl?: string;
  stats: { total: number; completed: number; inProgress: number };
  milestones: { id: string; title: string; dueDate?: string; isCompleted: boolean }[];
  tasks: { id: string; title: string; status: string; dueDate?: string }[];
}

export default function ClientPortalPage() {
  const params = useParams();
  const token = params.token as string;
  const [data, setData] = useState<PortalData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/portal/${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) setData(res.data);
        else setError(res.error || "Portal indisponível.");
      })
      .catch(() => setError("Não foi possível carregar o portal do projeto."));
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#050505] text-zinc-200 flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-2 border border-[#1C1C1C] bg-[#0A0A0A] p-8 rounded-2xl">
          <p className="font-mono text-sm font-bold text-rose-400">[!] {error}</p>
          <p className="text-xs text-zinc-500">
            Solicite um novo link de acompanhamento à equipe responsável.
          </p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#050505] text-zinc-500 flex items-center justify-center font-mono text-xs">
        CARREGANDO PORTAL DO CLIENTE...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#7C3AED] font-bold">
              {data.organizationName} // PORTAL DO CLIENTE
            </span>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {data.status}
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-white">{data.name}</h1>
            {data.clientName && (
              <p className="text-xs font-mono text-zinc-400 mt-0.5">Cliente: {data.clientName}</p>
            )}
            {data.description && (
              <p className="text-sm text-zinc-400 mt-2">{data.description}</p>
            )}
          </div>

          {/* Barra de Progresso */}
          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-zinc-400">PROGRESSO GERAL</span>
              <span className="text-white font-bold">{data.progress}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#111111] border border-[#1C1C1C] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#7C3AED] to-cyan-400 transition-all"
                style={{ width: `${data.progress}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-zinc-500 pt-1">
              <span>
                {data.stats.completed} de {data.stats.total} entregas concluídas ·{" "}
                {data.stats.inProgress} em andamento
              </span>
              {data.dueDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Previsão: {data.dueDate}
                </span>
              )}
            </div>
          </div>

          {data.websiteUrl && (
            <a
              href={data.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-indigo-400 hover:underline"
            >
              <span>Acessar ambiente / preview</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Marcos */}
        <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-6 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-[#1C1C1C]">
            <Layers className="w-4 h-4 text-[#7C3AED]" />
            <h2 className="font-mono text-xs font-bold uppercase text-white">
              MARCOS DO PROJETO ({data.milestones.length})
            </h2>
          </div>

          {data.milestones.length === 0 ? (
            <p className="text-xs text-zinc-500 font-mono">Nenhum marco cadastrado.</p>
          ) : (
            <div className="space-y-2">
              {data.milestones.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[#050505] border border-[#1C1C1C] flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    {m.isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-600" />
                    )}
                    <span
                      className={`text-xs font-medium ${
                        m.isCompleted ? "text-zinc-400 line-through" : "text-white"
                      }`}
                    >
                      {m.title}
                    </span>
                  </div>
                  {m.dueDate && (
                    <span className="text-[11px] font-mono text-zinc-500">{m.dueDate}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Entregas */}
        <div className="rounded-2xl border border-[#1C1C1C] bg-[#0A0A0A] p-6 space-y-3">
          <h2 className="font-mono text-xs font-bold uppercase text-white pb-2 border-b border-[#1C1C1C]">
            ENTREGAS & STATUS ({data.tasks.length})
          </h2>
          <div className="space-y-2">
            {data.tasks.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-xl bg-[#050505] border border-[#1C1C1C] flex items-center justify-between gap-2"
              >
                <span className="text-xs text-zinc-200">{t.title}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#111111] text-zinc-400 border border-[#1C1C1C]">
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
