import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { canManageOrg, generateToken, requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function getOrCreateIntegration(organizationId: string) {
  let cfg = await prisma.organizationIntegration.findUnique({
    where: { organizationId },
  });
  if (!cfg) {
    cfg = await prisma.organizationIntegration.create({
      data: {
        organizationId,
        githubWebhookToken: generateToken(16),
        githubWebhookSecret: `rag_whsec_${generateToken(16)}`,
        calendarFeedToken: generateToken(16),
        aiEnabled: true,
        aiProvider: "local",
        aiModel: "gpt-4o-mini",
      },
    });
  }
  return cfg;
}

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (auth.ctx.sessionId === "local-session") {
    return NextResponse.json({
      success: true,
      data: {
        githubEnabled: false,
        githubWebhookToken: "local-demo-token",
        githubWebhookSecret: "rag_whsec_local_demo",
        githubRepo: "",
        calendarEnabled: false,
        calendarFeedToken: "local-calendar-token",
        aiEnabled: true,
        aiProvider: "local",
        aiModel: "gpt-4o-mini",
        hasAiApiKey: false,
        pushEnabled: false,
        discordWebhookUrl: "",
      },
    });
  }

  try {
    const cfg = await getOrCreateIntegration(auth.ctx.organization.id);
    return NextResponse.json({
      success: true,
      data: {
        githubEnabled: cfg.githubEnabled,
        githubWebhookToken: cfg.githubWebhookToken,
        githubWebhookSecret: cfg.githubWebhookSecret,
        githubRepo: cfg.githubRepo ?? "",
        githubUsername: cfg.githubUsername ?? "",
        hasGithubToken: Boolean(cfg.githubAccessToken && cfg.githubAccessToken.trim()),
        lastGithubEventAt: cfg.lastGithubEventAt?.toISOString() ?? null,
        lastGithubEventSummary: cfg.lastGithubEventSummary ?? null,
        calendarEnabled: cfg.calendarEnabled,
        calendarFeedToken: cfg.calendarFeedToken,
        aiEnabled: cfg.aiEnabled,
        aiProvider: cfg.aiProvider,
        aiModel: cfg.aiModel,
        hasAiApiKey: Boolean(cfg.aiApiKey && cfg.aiApiKey.trim()),
        pushEnabled: cfg.pushEnabled,
        discordWebhookUrl: cfg.discordWebhookUrl ?? "",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao carregar integrações";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageOrg(auth.ctx.membership.role)) {
    return NextResponse.json(
      { success: false, error: "Apenas Owner ou Admin pode alterar integrações." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const cfg = await getOrCreateIntegration(auth.ctx.organization.id);

    const updated = await prisma.organizationIntegration.update({
      where: { id: cfg.id },
      data: {
        githubEnabled:
          typeof body.githubEnabled === "boolean" ? body.githubEnabled : cfg.githubEnabled,
        githubRepo:
          typeof body.githubRepo === "string" ? body.githubRepo.trim() || null : cfg.githubRepo,
        githubUsername:
          typeof body.githubUsername === "string"
            ? body.githubUsername.trim() || null
            : cfg.githubUsername,
        githubAccessToken:
          typeof body.githubAccessToken === "string" && body.githubAccessToken.trim() !== ""
            ? body.githubAccessToken.trim()
            : body.clearGithubToken
            ? null
            : cfg.githubAccessToken,
        calendarEnabled:
          typeof body.calendarEnabled === "boolean" ? body.calendarEnabled : cfg.calendarEnabled,
        aiEnabled: typeof body.aiEnabled === "boolean" ? body.aiEnabled : cfg.aiEnabled,
        aiProvider:
          typeof body.aiProvider === "string" &&
          ["local", "openai", "gemini", "anthropic", "groq", "deepseek", "openrouter"].includes(
            body.aiProvider
          )
            ? body.aiProvider
            : cfg.aiProvider,
        aiModel:
          typeof body.aiModel === "string" && body.aiModel.trim()
            ? body.aiModel.trim()
            : cfg.aiModel,
        aiApiKey:
          typeof body.aiApiKey === "string" && body.aiApiKey.trim() !== ""
            ? body.aiApiKey.trim()
            : body.clearAiApiKey
            ? null
            : cfg.aiApiKey,
        pushEnabled:
          typeof body.pushEnabled === "boolean" ? body.pushEnabled : cfg.pushEnabled,
        discordWebhookUrl:
          typeof body.discordWebhookUrl === "string"
            ? body.discordWebhookUrl.trim() || null
            : cfg.discordWebhookUrl,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        githubEnabled: updated.githubEnabled,
        githubWebhookToken: updated.githubWebhookToken,
        githubWebhookSecret: updated.githubWebhookSecret,
        githubRepo: updated.githubRepo ?? "",
        githubUsername: updated.githubUsername ?? "",
        hasGithubToken: Boolean(updated.githubAccessToken && updated.githubAccessToken.trim()),
        lastGithubEventAt: updated.lastGithubEventAt?.toISOString() ?? null,
        lastGithubEventSummary: updated.lastGithubEventSummary ?? null,
        calendarEnabled: updated.calendarEnabled,
        calendarFeedToken: updated.calendarFeedToken,
        aiEnabled: updated.aiEnabled,
        aiProvider: updated.aiProvider,
        aiModel: updated.aiModel,
        hasAiApiKey: Boolean(updated.aiApiKey && updated.aiApiKey.trim()),
        pushEnabled: updated.pushEnabled,
        discordWebhookUrl: updated.discordWebhookUrl ?? "",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao salvar integrações";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
