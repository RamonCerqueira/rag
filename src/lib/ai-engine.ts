import prisma from "@/lib/prisma";
import { formatDateOnly } from "@/lib/server-user";

export type AIMode =
  | "sprint_summary"
  | "daily_plan"
  | "decompose_task"
  | "validate_idea"
  | "chat";

interface CallLLMOptions {
  provider: string;
  apiKey?: string | null;
  model?: string | null;
  systemPrompt: string;
  userPrompt: string;
}

async function callExternalLLM({
  provider,
  apiKey,
  model,
  systemPrompt,
  userPrompt,
}: CallLLMOptions): Promise<{ provider: string; text: string } | null> {
  if (!apiKey || !apiKey.trim()) return null;

  // Provedores compatíveis com protocolo OpenAI (OpenAI, Groq, DeepSeek, OpenRouter)
  const openAiCompatible: Record<string, { url: string; label: string; defaultModel: string }> = {
    openai: {
      url: "https://api.openai.com/v1/chat/completions",
      label: "OpenAI",
      defaultModel: "gpt-4o-mini",
    },
    groq: {
      url: "https://api.groq.com/openai/v1/chat/completions",
      label: "Groq",
      defaultModel: "llama-3.3-70b-versatile",
    },
    deepseek: {
      url: "https://api.deepseek.com/v1/chat/completions",
      label: "DeepSeek",
      defaultModel: "deepseek-chat",
    },
    openrouter: {
      url: "https://openrouter.ai/api/v1/chat/completions",
      label: "OpenRouter",
      defaultModel: "openai/gpt-4o-mini",
    },
  };

  if (openAiCompatible[provider]) {
    const target = openAiCompatible[provider];
    const usedModel = model || target.defaultModel;
    const res = await fetch(target.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: usedModel,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.4,
      }),
    }).catch(() => null);

    if (res && res.ok) {
      const json = await res.json();
      const text = json.choices?.[0]?.message?.content?.trim();
      if (text) return { provider: `${target.label} (${usedModel})`, text };
    }
  }

  if (provider === "anthropic") {
    const usedModel = model || "claude-3-5-sonnet-latest";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: usedModel,
        max_tokens: 700,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
    }).catch(() => null);

    if (res && res.ok) {
      const json = await res.json();
      const text = json.content?.[0]?.text?.trim();
      if (text) return { provider: `Claude (${usedModel})`, text };
    }
  }

  if (provider === "gemini") {
    const usedModel = model || "gemini-2.0-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        usedModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        }),
      }
    ).catch(() => null);

    if (res && res.ok) {
      const json = await res.json();
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return { provider: `Gemini (${usedModel})`, text };
    }
  }

  return null;
}

export async function runWorkspaceAI(params: {
  organizationId: string;
  organizationName: string;
  mode: AIMode;
  prompt?: string;
  taskTitle?: string;
  taskDescription?: string;
  ideaTitle?: string;
}) {
  const { organizationId, organizationName, mode } = params;
  const todayStr = new Date().toISOString().split("T")[0];

  const [integration, tasks, projects, events, focusSessions, ideas] = await Promise.all([
    prisma.organizationIntegration.findUnique({ where: { organizationId } }),
    prisma.task.findMany({
      where: { organizationId, isArchived: false },
      orderBy: { createdAt: "desc" },
      take: 45,
    }),
    prisma.project.findMany({
      where: { organizationId, isArchived: false },
      take: 15,
    }),
    prisma.event.findMany({
      where: { organizationId },
      orderBy: [{ startDate: "asc" }, { startTime: "asc" }],
      take: 20,
    }),
    prisma.focusSession.findMany({
      where: { organizationId },
      orderBy: { startedAt: "desc" },
      take: 25,
    }),
    prisma.idea.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const openTasks = tasks.filter((t) => t.status !== "CONCLUIDO");
  const doneTasks = tasks.filter((t) => t.status === "CONCLUIDO");
  const delayed = openTasks.filter((t) => {
    const d = formatDateOnly(t.dueDate);
    return d && d < todayStr;
  });
  const urgent = openTasks.filter((t) => t.priority === "URGENTE" || t.priority === "ALTA");
  const todayEvents = events.filter((e) => formatDateOnly(e.startDate) === todayStr && !e.isDone);
  const totalFocusMin = focusSessions.reduce((acc, f) => acc + f.durationMin, 0);
  const totalHours = Math.round((totalFocusMin / 60) * 10) / 10;

  const workspaceContext = `Workspace: ${organizationName} | Data: ${todayStr}
Projetos ativos (${projects.filter((p) => p.status === "ATIVO").length}): ${
    projects.map((p) => `${p.name} (${p.status}, ${p.progress}%)`).join("; ") || "Nenhum"
  }
Tasks: ${doneTasks.length} concluídas, ${openTasks.length} abertas, ${delayed.length} atrasadas.
Horas de foco registradas: ${totalHours}h.
Eventos de hoje: ${
    todayEvents.map((e) => `${e.startTime}-${e.endTime} ${e.title}`).join("; ") || "Nenhum"
  }
Principais tasks abertas: ${
    openTasks
      .slice(0, 15)
      .map(
        (t) =>
          `[${t.priority}/${t.status}] ${t.title} (prazo: ${formatDateOnly(t.dueDate) || "aberto"}, est: ${t.estimatedMin || 30}m)`
      )
      .join(" | ") || "Nenhuma"
  }
Ideias no Lab: ${ideas.slice(0, 5).map((i) => `${i.title} (${i.potential}/5)`).join("; ") || "Nenhuma"}`;

  const systemPrompt =
    "Você é o Copiloto Tech Lead do sistema R.A.G. Responda sempre em português do Brasil direto, prático e com gírias tech naturais (sprint, backlog, deploy, PR, deep work, destravar). Sem enrolação.";

  // MODO 1: Quebrar Task em Subtarefas (retorna checklist estruturado)
  if (mode === "decompose_task") {
    const title = (params.taskTitle || params.prompt || "Nova tarefa").trim();
    const desc = (params.taskDescription || "").trim();

    const llm = await callExternalLLM({
      provider: integration?.aiProvider || "local",
      apiKey: integration?.aiApiKey,
      model: integration?.aiModel,
      systemPrompt,
      userPrompt: `Quebre a task abaixo em 5 subtarefas técnicas curtas e objetivas (uma por linha, começando com "- ", sem numeração nem texto extra):
Task: ${title}
Descrição: ${desc || "Não informada"}`,
    });

    if (llm) {
      const checklist = llm.text
        .split("\n")
        .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
        .filter((l) => l.length > 2)
        .slice(0, 6);
      if (checklist.length > 0) {
        return {
          provider: llm.provider,
          analysis: checklist.map((c) => `• ${c}`).join("\n"),
          checklist,
          estimatedMin: checklist.length * 15,
        };
      }
    }

    // Fallback inteligente por palavras-chave técnicas
    const lower = `${title} ${desc}`.toLowerCase();
    let checklist: string[];
    if (lower.includes("api") || lower.includes("backend") || lower.includes("endpoint") || lower.includes("banco")) {
      checklist = [
        `Definir contrato JSON e schema Zod para ${title}`,
        "Criar/ajustar migration e queries no Prisma/PostgreSQL",
        "Implementar validações de autenticação e tratamento de erros",
        "Testar cenários de sucesso e erro (400/401/500)",
        "Abrir PR e revisar logs antes do deploy",
      ];
    } else if (lower.includes("tela") || lower.includes("ui") || lower.includes("front") || lower.includes("login") || lower.includes("layout")) {
      checklist = [
        `Estruturar layout responsivo (mobile + desktop) de ${title}`,
        "Conectar estados de loading, erro e sucesso com a API",
        "Adicionar microinterações, feedback visual e acessibilidade",
        "Validar tipagem TypeScript e testar nos breakpoints principais",
      ];
    } else {
      checklist = [
        `Mapear requisitos e critérios de pronto para "${title}"`,
        "Implementar a parte principal da entrega",
        "Tratar casos de borda e validações",
        "Testar fluxo ponta a ponta e validar com a equipe",
        "Fazer commit limpo e atualizar status para Em Revisão",
      ];
    }

    return {
      provider: "Motor Inteligente R.A.G. (Local)",
      analysis: checklist.map((c) => `• ${c}`).join("\n"),
      checklist,
      estimatedMin: checklist.length * 15,
    };
  }

  // MODO 2: Planejar Meu Dia
  if (mode === "daily_plan") {
    const llm = await callExternalLLM({
      provider: integration?.aiProvider || "local",
      apiKey: integration?.aiApiKey,
      model: integration?.aiModel,
      systemPrompt,
      userPrompt: `Monte um plano prático de execução para HOJE dividido em MANHÃ (Deep Work), TARDE (Entregas & Reuniões) e FECHAMENTO, usando os dados reais abaixo (máx. 180 palavras):\n${workspaceContext}`,
    });
    if (llm) return { provider: llm.provider, analysis: llm.text };

    const top = [...delayed, ...urgent, ...openTasks]
      .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx)
      .slice(0, 4);

    const planText = [
      `🌅 MANHÃ — DEEP WORK (foco total):`,
      top[0]
        ? `   • 09:00–10:30: Atacar [${top[0].priority}] ${top[0].title} (${top[0].estimatedMin || 45}m)`
        : `   • 09:00–10:30: Planejar backlog da sprint e priorizar entregas`,
      top[1] ? `   • 10:45–11:45: Avançar em ${top[1].title}` : `   • 10:45–11:45: Revisar PRs e organizar projetos`,
      ``,
      `☀️ TARDE — REUNIÕES & EXECUÇÃO:`,
      todayEvents.length > 0
        ? todayEvents.map((e) => `   • ${e.startTime}–${e.endTime}: ${e.title}`).join("\n")
        : `   • Agenda livre de reuniões — ótimo para mais 1 bloco de 50m Deep Work`,
      top[2] ? `   • Execução rápida: ${top[2].title}` : ``,
      ``,
      `🌙 FECHAMENTO (15 min):`,
      `   • Atualizar status das tasks, registrar log no Diário e preparar o topo da lista de amanhã.`,
    ]
      .filter(Boolean)
      .join("\n");

    return { provider: "Motor Inteligente R.A.G. (Local)", analysis: planText };
  }

  // MODO 3: Validar Ideia
  if (mode === "validate_idea") {
    const ideaTitle = (params.ideaTitle || params.prompt || ideas[0]?.title || "Nova Ideia").trim();
    const llm = await callExternalLLM({
      provider: integration?.aiProvider || "local",
      apiKey: integration?.aiApiKey,
      model: integration?.aiModel,
      systemPrompt,
      userPrompt: `Valide esta ideia de produto/SaaS em formato enxuto (Problema, MVP em 2 semanas, Monetização sugerida e 3 primeiros marcos):\nIdeia: ${ideaTitle}`,
    });
    if (llm) return { provider: llm.provider, analysis: llm.text };

    const analysis = [
      `💡 VALIDAÇÃO RÁPIDA: ${ideaTitle}`,
      `• MVP Enxuto (2 semanas): Foque em 1 fluxo central funcional + login + 1 métrica de valor claro.`,
      `• Monetização: Assinatura mensal recorrente com 14 dias de trial grátis e cobrança por licença/uso.`,
      `• 3 Marcos iniciais:`,
      `  1) Protótipo navegável e validação com 5 potenciais clientes`,
      `  2) MVP conectado ao PostgreSQL em produção na VPS`,
      `  3) Primeiros usuários pagantes + feedback semanal`,
    ].join("\n");
    return { provider: "Motor Inteligente R.A.G. (Local)", analysis };
  }

  // MODO 4: Chat livre sobre o Workspace
  if (mode === "chat" && params.prompt?.trim()) {
    const userQuestion = params.prompt.trim();
    const llm = await callExternalLLM({
      provider: integration?.aiProvider || "local",
      apiKey: integration?.aiApiKey,
      model: integration?.aiModel,
      systemPrompt,
      userPrompt: `Contexto real do workspace:\n${workspaceContext}\n\nPergunta/Pedido do usuário:\n${userQuestion}`,
    });
    if (llm) return { provider: llm.provider, analysis: llm.text };

    const q = userQuestion.toLowerCase();
    if (q.includes("cliente") || q.includes("mensagem") || q.includes("status") || q.includes("relat")) {
      const proj = projects[0];
      const msg = [
        `📩 RASCUNHO DE STATUS PARA CLIENTE:`,
        ``,
        `Olá! Segue atualização rápida${proj ? ` do projeto ${proj.name}` : ""}:`,
        `• Concluímos ${doneTasks.length} entrega(s) nesta etapa (${totalHours}h dedicadas).`,
        `• Estamos atuando agora em ${openTasks.length} item(ns) do backlog${
          openTasks[0] ? `, com foco principal em "${openTasks[0].title}"` : ""
        }.`,
        `• Qualquer ajuste de prioridade, me avise por aqui!`,
      ].join("\n");
      return { provider: "Motor Inteligente R.A.G. (Local)", analysis: msg };
    }

    if (q.includes("atras") || q.includes("gargalo") || q.includes("destrav")) {
      const msg =
        delayed.length > 0
          ? `⚠️ ${delayed.length} TASK(S) ATRASADA(S) PARA DESTRAVAR:\n` +
            delayed
              .slice(0, 5)
              .map((t) => `• [${t.priority}] ${t.title} (prazo: ${formatDateOnly(t.dueDate)})`)
              .join("\n")
          : `✅ Nenhuma task atrasada no momento! Seu backlog está em dia (${openTasks.length} aberta(s)).`;
      return { provider: "Motor Inteligente R.A.G. (Local)", analysis: msg };
    }
  }

  // MODO PADRÃO: Resumo da Sprint & Priorização
  const llm = await callExternalLLM({
    provider: integration?.aiProvider || "local",
    apiKey: integration?.aiApiKey,
    model: integration?.aiModel,
    systemPrompt,
    userPrompt: `Gere um diagnóstico curto em 3 tópicos (1. Top 3 prioridades agora, 2. Resumo da sprint e gargalos, 3. Próxima ação recomendada) com base nos dados reais:\n${workspaceContext}`,
  });
  if (llm) return { provider: llm.provider, analysis: llm.text };

  const topPriorityList = [...delayed, ...urgent, ...openTasks]
    .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx)
    .slice(0, 3);

  const localAnalysis = [
    `1) TOP PRIORIDADES PARA ATACAR AGORA:`,
    topPriorityList.length > 0
      ? topPriorityList.map((t, i) => `   • #${i + 1} [${t.priority}] ${t.title}`).join("\n")
      : `   • Backlog zerado! Hora de planejar a próxima sprint ou converter uma ideia do Lab.`,
    ``,
    `2) RESUMO DA SPRINT & GARGALOS:`,
    `   • ${doneTasks.length} concluída(s) · ${openTasks.length} aberta(s) · ${delayed.length} atrasada(s) · ${totalHours}h de foco.`,
    delayed.length > 0
      ? `   • Gargalo: ${delayed.length} task(s) com prazo estourado aguardando destravamento.`
      : `   • Ritmo saudável: nenhum prazo estourado na sprint atual.`,
    ``,
    `3) PRÓXIMA AÇÃO RECOMENDADA:`,
    topPriorityList[0]
      ? `   • Inicie um bloco de 50m Deep Work em "${topPriorityList[0].title}" e abra o PR para mover para Em Revisão.`
      : `   • Cadastre as próximas tasks nos seus ${projects.length} projeto(s) para manter o velocity alto.`,
  ].join("\n");

  return {
    provider: "Motor Inteligente R.A.G. (Local)",
    analysis: localAnalysis,
  };
}

export async function diagnoseBugWithAI(params: {
  organizationId: string;
  title: string;
  errorSnippet?: string;
  tags?: string[];
  environment?: string;
}): Promise<{
  provider: string;
  rootCause: string;
  solution: string;
  prevention: string;
  similarBugs: Array<{ id: string; title: string; solution?: string | null; projectName?: string }>;
}> {
  const [integration, resolvedBugs] = await Promise.all([
    prisma.organizationIntegration.findUnique({ where: { organizationId: params.organizationId } }),
    prisma.bugRecord.findMany({
      where: { organizationId: params.organizationId, status: "RESOLVIDO" },
      include: { project: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
      take: 60,
    }),
  ]);

  const needleText = `${params.title} ${params.errorSnippet || ""} ${(params.tags || []).join(" ")}`.toLowerCase();
  const tokens = Array.from(
    new Set(
      needleText
        .replace(/[^a-z0-9áéíóúâêîôûãõç_.-]+/gi, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    )
  );

  const scored = resolvedBugs
    .map((b) => {
      const hay = `${b.title} ${b.errorSnippet || ""} ${b.rootCause || ""} ${b.solution || ""} ${b.tags.join(" ")}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += t.length >= 6 ? 3 : 1;
      }
      return { bug: b, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const similarBugs = scored.map(({ bug }) => ({
    id: bug.id,
    title: bug.title,
    solution: bug.solution,
    projectName: bug.project?.name,
  }));

  const libraryContext =
    scored.length > 0
      ? scored
          .map(
            ({ bug }, idx) =>
              `#${idx + 1} [${bug.project?.name || "Geral"}] ${bug.title}\nErro: ${bug.errorSnippet || "—"}\nCausa: ${bug.rootCause || "—"}\nSolução: ${bug.solution || "—"}`
          )
          .join("\n\n")
      : "Nenhum bug semelhante resolvido ainda na biblioteca interna.";

  const systemPrompt =
    "Você é o Tech Lead de Debugging do R.A.G. Responda EXCLUSIVAMENTE em JSON válido (sem markdown) no formato: {\"rootCause\":\"...\",\"solution\":\"...\",\"prevention\":\"...\"}. Seja objetivo, técnico e em PT-BR.";

  const userPrompt = [
    `Novo bug relatado (${params.environment || "PROD"}):`,
    `Título: ${params.title}`,
    `Erro / Stack trace: ${params.errorSnippet || "Não informado"}`,
    `Tags: ${(params.tags || []).join(", ") || "Nenhuma"}`,
    ``,
    `Bugs parecidos já resolvidos na biblioteca da equipe:`,
    libraryContext,
  ].join("\n");

  const llm = await callExternalLLM({
    provider: integration?.aiProvider || "local",
    apiKey: integration?.aiApiKey,
    model: integration?.aiModel,
    systemPrompt,
    userPrompt,
  });

  if (llm) {
    try {
      const cleaned = llm.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.rootCause || parsed.solution) {
        return {
          provider: llm.provider,
          rootCause: String(parsed.rootCause || ""),
          solution: String(parsed.solution || ""),
          prevention: String(parsed.prevention || ""),
          similarBugs,
        };
      }
    } catch {
      return {
        provider: llm.provider,
        rootCause: "Diagnóstico gerado pela IA",
        solution: llm.text,
        prevention: "Adicionar teste automatizado cobrindo este cenário.",
        similarBugs,
      };
    }
  }

  // Fallback local inteligente usando a própria Biblioteca de Bugs da equipe
  if (scored.length > 0) {
    const top = scored[0].bug;
    return {
      provider: "Biblioteca R.A.G. (Match Local)",
      rootCause:
        top.rootCause ||
        `Padrão muito semelhante ao bug já resolvido "${top.title}".`,
      solution:
        top.solution ||
        `Consulte o registro "${top.title}" na biblioteca para reaplicar o fix.`,
      prevention:
        top.prevention ||
        "Documentar a solução definitiva e considerar um teste de regressão para evitar recorrência.",
      similarBugs,
    };
  }

  return {
    provider: "Motor Inteligente R.A.G. (Local)",
    rootCause:
      "Sem match prévio na biblioteca da equipe. Verifique logs completos, variáveis de ambiente e tipos/contratos de API envolvidos.",
    solution:
      "1) Reproduza o erro isoladamente em ambiente LOCAL.\n2) Valide payload, schema do banco e versão de dependências.\n3) Ao corrigir, salve o diff/PR aqui para acelerar futuras ocorrências.",
    prevention:
      "Adicionar validação de entrada e cobertura de teste para este fluxo crítico.",
    similarBugs: [],
  };
}
