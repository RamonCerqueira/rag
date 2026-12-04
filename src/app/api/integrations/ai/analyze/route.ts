import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import { formatDateOnly } from "@/lib/server-user";

export const dynamic = "force-dynamic";

/**
 * Assistente IA do Workspace:
 * Analisa backlog, atrasos, projetos e horas de foco para gerar priorização + resumo da sprint.
 * Suporta OpenAI, Gemini ou motor heurístico local (funciona mesmo sem API key externa).
 */
export async function POST() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const todayStr = new Date().toISOString().split("T")[0];

    const [integration, tasks, projects, focusSessions] = await Promise.all([
      prisma.organizationIntegration.findUnique({ where: { organizationId: orgId } }),
      prisma.task.findMany({
        where: { organizationId: orgId, isArchived: false },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.project.findMany({
        where: { organizationId: orgId, isArchived: false },
        take: 15,
      }),
      prisma.focusSession.findMany({
        where: { organizationId: orgId },
        orderBy: { startedAt: "desc" },
        take: 25,
      }),
    ]);

    const openTasks = tasks.filter((t) => t.status !== "CONCLUIDO");
    const doneTasks = tasks.filter((t) => t.status === "CONCLUIDO");
    const delayed = openTasks.filter((t) => {
      const d = formatDateOnly(t.dueDate);
      return d && d < todayStr;
    });
    const urgent = openTasks.filter((t) => t.priority === "URGENTE" || t.priority === "ALTA");
    const totalFocusMin = focusSessions.reduce((acc, f) => acc + f.durationMin, 0);

    const contextSummary = `Empresa: ${auth.ctx.organization.name}.
Projetos ativos: ${projects.filter((p) => p.status === "ATIVO").map((p) => p.name).join(", ") || "Nenhum"}.
Tasks concluídas: ${doneTasks.length}. Tasks abertas: ${openTasks.length}. Tasks atrasadas: ${delayed.length}.
Horas de foco recentes: ${Math.round((totalFocusMin / 60) * 10) / 10}h.
Principais tasks abertas: ${openTasks
      .slice(0, 12)
      .map((t) => `[${t.priority}/${t.status}] ${t.title} (prazo: ${formatDateOnly(t.dueDate) || "aberto"})`)
      .join(" | ")}.`;

    const prompt = `Você é o Assistente Tech Lead do sistema R.A.G. Responda em português do Brasil direto, usando gírias tech naturais (sprint, backlog, deploy, destravar), em no máximo 180 palavras, estruturado em 3 tópicos curtos:
1) Top prioridades para atacar agora
2) Resumo da sprint e gargalos
3) Próxima ação recomendada

Dados reais do workspace:
${contextSummary}`;

    // 1. OpenAI se configurado
    if (integration?.aiProvider === "openai" && integration.aiApiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${integration.aiApiKey}`,
        },
        body: JSON.stringify({
          model: integration.aiModel || "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.4,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json.choices?.[0]?.message?.content;
        if (text) {
          return NextResponse.json({
            success: true,
            provider: `OpenAI (${integration.aiModel || "gpt-4o-mini"})`,
            analysis: text,
          });
        }
      }
    }

    // 2. Google Gemini se configurado
    if (integration?.aiProvider === "gemini" && integration.aiApiKey) {
      const model = integration.aiModel || "gemini-2.0-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(integration.aiApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return NextResponse.json({
            success: true,
            provider: `Gemini (${model})`,
            analysis: text,
          });
        }
      }
    }

    // 3. Motor Inteligente Local (sempre disponível, zero custo)
    const topPriorityList = [...delayed, ...urgent, ...openTasks]
      .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx)
      .slice(0, 3);

    const localAnalysis = [
      `1) TOP PRIORIDADES PARA ATACAR AGORA:`,
      topPriorityList.length > 0
        ? topPriorityList
            .map((t, i) => `   • #${i + 1} [${t.priority}] ${t.title}`)
            .join("\n")
        : `   • Backlog zerado! Hora de planejar a próxima sprint ou converter uma ideia do Lab.`,
      ``,
      `2) RESUMO DA SPRINT & GARGALOS:`,
      `   • ${doneTasks.length} concluída(s) · ${openTasks.length} aberta(s) · ${delayed.length} atrasada(s) · ${Math.round((totalFocusMin / 60) * 10) / 10}h de foco registradas.`,
      delayed.length > 0
        ? `   • Gargalo detectado: existem ${delayed.length} task(s) com prazo estourado precisando de destravamento.`
        : `   • Ritmo saudável: nenhum prazo estourado na sprint atual.`,
      ``,
      `3) PRÓXIMA AÇÃO RECOMENDADA:`,
      topPriorityList[0]
        ? `   • Inicie um bloco de 50m Deep Work em "${topPriorityList[0].title}" e mova para Em Revisão assim que abrir o PR.`
        : `   • Crie as tasks principais dos seus ${projects.length} projeto(s) para manter o velocity alto.`,
    ].join("\n");

    return NextResponse.json({
      success: true,
      provider: "Motor Inteligente R.A.G. (Local)",
      analysis: localAnalysis,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao executar Assistente IA";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
