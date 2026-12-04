import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface GithubRepoItem {
  id: number;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  homepage: string;
  language: string;
  topics: string[];
  isPrivate: boolean;
  updatedAt: string;
}

/**
 * Lista repositórios do GitHub do workspace integrado.
 * - Se houver githubAccessToken (PAT) salvo, lista repositórios privados + públicos do usuário/org.
 * - Caso contrário, lista repositórios públicos pelo username informado (ou salvo na integração).
 */
export async function GET(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const queryUser = searchParams.get("username")?.trim() || "";

    const cfg =
      auth.ctx.sessionId !== "local-session"
        ? await prisma.organizationIntegration.findUnique({
            where: { organizationId: auth.ctx.organization.id },
            select: {
              githubAccessToken: true,
              githubUsername: true,
              githubRepo: true,
              githubEnabled: true,
            },
          })
        : null;

    const token = cfg?.githubAccessToken?.trim() || "";
    const inferredUser =
      queryUser ||
      cfg?.githubUsername?.trim() ||
      (cfg?.githubRepo?.includes("/") ? cfg.githubRepo.split("/")[0].trim() : "");

    let url = "";
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "RAG-Workspace",
    };

    if (token && !queryUser) {
      url = "https://api.github.com/user/repos?sort=updated&per_page=50&affiliation=owner,collaborator,organization_member";
      headers.Authorization = `Bearer ${token}`;
    } else if (inferredUser) {
      url = `https://api.github.com/users/${encodeURIComponent(inferredUser)}/repos?sort=updated&per_page=50`;
      if (token) headers.Authorization = `Bearer ${token}`;
    } else {
      return NextResponse.json({
        success: true,
        configured: false,
        repos: [],
        note: "Informe um usuário GitHub ou configure seu Token em Configurações → GitHub.",
      });
    }

    const res = await fetch(url, { headers, cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json(
        {
          success: false,
          error:
            res.status === 404
              ? `Usuário GitHub "${inferredUser}" não encontrado.`
              : `GitHub retornou HTTP ${res.status}. Verifique o usuário ou token.`,
        },
        { status: res.status === 404 ? 404 : 502 }
      );
    }

    const raw = (await res.json()) as Array<{
      id: number;
      name: string;
      full_name: string;
      description: string | null;
      html_url: string;
      homepage: string | null;
      language: string | null;
      topics?: string[];
      private: boolean;
      updated_at: string;
    }>;

    const repos: GithubRepoItem[] = raw.map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      description: r.description || "",
      htmlUrl: r.html_url,
      homepage: r.homepage || "",
      language: r.language || "",
      topics: Array.isArray(r.topics) ? r.topics : [],
      isPrivate: Boolean(r.private),
      updatedAt: r.updated_at,
    }));

    return NextResponse.json({
      success: true,
      configured: true,
      username: inferredUser,
      hasToken: Boolean(token),
      repos,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao consultar repositórios GitHub";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
