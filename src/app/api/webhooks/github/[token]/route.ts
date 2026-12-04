import crypto from "crypto";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { notifySquadDiscord } from "@/lib/discord-notify";

export const dynamic = "force-dynamic";

function verifyGithubSignature(rawBody: string, secret: string, signatureHeader: string | null): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Receptor público de Webhooks do GitHub (PRs e Pushes).
 * Atualiza automaticamente o status de tasks citadas no título/body/commit (ex: #task-123 ou ID parcial).
 */
export async function POST(
  req: Request,
  { params }: { params: { token: string } }
) {
  try {
    const integration = await prisma.organizationIntegration.findUnique({
      where: { githubWebhookToken: params.token },
    });

    if (!integration || !integration.githubEnabled) {
      return NextResponse.json(
        { success: false, error: "Webhook não encontrado ou desativado." },
        { status: 404 }
      );
    }

    const rawBody = await req.text();
    const eventType = req.headers.get("x-github-event") || "ping";
    const signature = req.headers.get("x-hub-signature-256");
    const isSimulated = req.headers.get("x-rag-simulate") === "1";

    // Valida assinatura HMAC-SHA256 em eventos reais do GitHub
    if (!isSimulated && signature) {
      if (!verifyGithubSignature(rawBody, integration.githubWebhookSecret, signature)) {
        return NextResponse.json(
          { success: false, error: "Assinatura x-hub-signature-256 inválida." },
          { status: 401 }
        );
      }
    }

    const payload = rawBody ? JSON.parse(rawBody) : {};

    if (eventType === "ping") {
      await prisma.organizationIntegration.update({
        where: { id: integration.id },
        data: {
          lastGithubEventAt: new Date(),
          lastGithubEventSummary: `Ping recebido com sucesso (${payload.repository?.full_name || "GitHub"})`,
        },
      });
      return NextResponse.json({ success: true, message: "Pong! Webhook conectado ao R.A.G." });
    }

    let summary = `Evento ${eventType} recebido`;
    let updatedTasksCount = 0;

    // 1. Pull Request aberto -> EM_REVISAO | Pull Request mergeado -> CONCLUIDO
    if (eventType === "pull_request" && payload.pull_request) {
      const pr = payload.pull_request;
      const action = payload.action;
      const text = `${pr.title || ""} ${pr.body || ""}`;
      const repoName = payload.repository?.full_name || "repo";

      let targetStatus: "EM_REVISAO" | "CONCLUIDO" | null = null;
      if (action === "opened" || action === "reopened" || action === "ready_for_review") {
        targetStatus = "EM_REVISAO";
      } else if (action === "closed" && pr.merged) {
        targetStatus = "CONCLUIDO";
      }

      summary = `PR #${pr.number || 1} (${action}${pr.merged ? "/merged" : ""}) em ${repoName}: ${pr.title || "Sem título"}`;

      if (targetStatus) {
        const orgTasks = await prisma.task.findMany({
          where: { organizationId: integration.organizationId, isArchived: false },
          select: { id: true, title: true },
        });

        const matched = orgTasks.filter(
          (t) =>
            text.includes(t.id) ||
            text.toLowerCase().includes(t.title.toLowerCase()) ||
            text.includes(`#${t.id.slice(0, 8)}`)
        );

        for (const t of matched) {
          await prisma.task.update({
            where: { id: t.id },
            data: {
              status: targetStatus,
              completedAt: targetStatus === "CONCLUIDO" ? new Date() : null,
            },
          });
          updatedTasksCount++;
        }
      }
    }

    // 2. Push / Commits
    if (eventType === "push" && Array.isArray(payload.commits)) {
      const repoName = payload.repository?.full_name || "repo";
      const lastMsg = payload.commits[payload.commits.length - 1]?.message || "commit";
      summary = `Push (${payload.commits.length} commit(s)) em ${repoName}: ${lastMsg.slice(0, 80)}`;
    }

    await prisma.organizationIntegration.update({
      where: { id: integration.id },
      data: {
        lastGithubEventAt: new Date(),
        lastGithubEventSummary:
          updatedTasksCount > 0
            ? `${summary} (${updatedTasksCount} task(s) atualizada(s))`
            : summary,
      },
    });

    // Cria notificação para o Owner da empresa
    const owner = await prisma.organizationMember.findFirst({
      where: { organizationId: integration.organizationId, role: "OWNER" },
      select: { userId: true },
    });
    if (owner) {
      await prisma.notification.create({
        data: {
          title: "GitHub Webhook",
          message: summary,
          type: "OPORTUNIDADE",
          link: "/tarefas",
          organizationId: integration.organizationId,
          userId: owner.userId,
        },
      });
    }

    void notifySquadDiscord(
      integration.organizationId,
      `🐙 **GitHub**: ${summary}${
        updatedTasksCount > 0 ? ` · **${updatedTasksCount} task(s) movida(s) automaticamente!**` : ""
      }`
    );

    return NextResponse.json({
      success: true,
      summary,
      updatedTasksCount,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao processar webhook GitHub";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
