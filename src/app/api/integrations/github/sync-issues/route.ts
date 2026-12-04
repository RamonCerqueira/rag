import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import { notifySquadDiscord } from "@/lib/discord-notify";

export const dynamic = "force-dynamic";

function parseGithubRepoSlug(githubUrl: string): string | null {
  const match = githubUrl.match(/github\.com\/([^/\s]+\/[^/\s#?]+)/i);
  if (!match) return null;
  return match[1].replace(/\.git$/i, "");
}

/**
 * Importa Issues abertas de um repositório GitHub diretamente como Tasks do Projeto no PostgreSQL.
 * Evita duplicatas comparando o marcador [GH#numero].
 */
export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const body = await req.json();
    const projectId = String(body.projectId || "").trim();

    if (!projectId) {
      return NextResponse.json({ success: false, error: "projectId obrigatório." }, { status: 400 });
    }

    const [project, integration, existingTasks] = await Promise.all([
      prisma.project.findFirst({
        where: { id: projectId, organizationId: orgId },
      }),
      prisma.organizationIntegration.findUnique({
        where: { organizationId: orgId },
        select: { githubAccessToken: true },
      }),
      prisma.task.findMany({
        where: { projectId, organizationId: orgId },
        select: { title: true },
      }),
    ]);

    if (!project || !project.githubUrl) {
      return NextResponse.json(
        { success: false, error: "Projeto não encontrado ou sem repositório GitHub vinculado." },
        { status: 400 }
      );
    }

    const repoSlug = parseGithubRepoSlug(project.githubUrl);
    if (!repoSlug) {
      return NextResponse.json(
        { success: false, error: "URL do GitHub inválida neste projeto." },
        { status: 400 }
      );
    }

    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "RAG-Workspace",
    };
    if (integration?.githubAccessToken) {
      headers.Authorization = `Bearer ${integration.githubAccessToken}`;
    }

    const res = await fetch(
      `https://api.github.com/repos/${repoSlug}/issues?state=open&per_page=30`,
      { headers, cache: "no-store" }
    );

    if (!res.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `GitHub retornou HTTP ${res.status}. Se o repo for privado, adicione seu Token em Configurações → GitHub.`,
        },
        { status: 502 }
      );
    }

    const rawIssues = (await res.json()) as Array<{
      number: number;
      title: string;
      body: string | null;
      html_url: string;
      pull_request?: unknown;
      labels?: Array<{ name?: string }>;
    }>;

    // Filtra apenas issues reais (GitHub inclui PRs no endpoint /issues)
    const realIssues = rawIssues.filter((i) => !i.pull_request);
    const existingTitles = new Set(existingTasks.map((t) => t.title.toLowerCase()));

    let imported = 0;
    for (const issue of realIssues) {
      const taskTitle = `[GH#${issue.number}] ${issue.title}`;
      if (existingTitles.has(taskTitle.toLowerCase())) continue;

      const labelNames = (issue.labels || [])
        .map((l) => l.name || "")
        .filter(Boolean);
      const isUrgent = labelNames.some((l) => /bug|urgent|critical|hotfix/i.test(l));

      await prisma.task.create({
        data: {
          title: taskTitle.slice(0, 160),
          description: `${issue.body ? issue.body.slice(0, 400) + "\n\n" : ""}GitHub Issue: ${issue.html_url}`,
          status: "A_FAZER",
          priority: isUrgent ? "ALTA" : "NORMAL",
          tags: ["GitHub", ...labelNames.slice(0, 3)],
          projectId: project.id,
          organizationId: orgId,
          userId: auth.ctx.user.id,
        },
      });
      imported++;
    }

    if (imported > 0) {
      void notifySquadDiscord(
        orgId,
        `🐙 **GitHub Sync (${project.name})**: ${imported} issue(s) aberta(s) de \`${repoSlug}\` foram importadas como tasks por **${auth.ctx.user.name}**.`
      );
    }

    return NextResponse.json({
      success: true,
      imported,
      totalOpenIssues: realIssues.length,
      message:
        imported > 0
          ? `${imported} issue(s) do GitHub importada(s) como tasks!`
          : `Nenhuma issue nova encontrada (${realIssues.length} já sincronizadas).`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao sincronizar issues do GitHub";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
