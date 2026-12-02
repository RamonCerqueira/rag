import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { formatDateOnly } from "@/lib/server-user";

export const dynamic = "force-dynamic";

/**
 * Portal público somente-leitura para o cliente acompanhar o andamento do projeto.
 * Não expõe valores internos, notas privadas nem dados de outros projetos.
 */
export async function GET(
  _req: Request,
  { params }: { params: { token: string } }
) {
  try {
    const project = await prisma.project.findFirst({
      where: {
        publicToken: params.token,
        isPublicPortal: true,
      },
      include: {
        organization: { select: { name: true, segment: true } },
        milestones: { orderBy: { createdAt: "asc" } },
        tasks: {
          where: { isArchived: false },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            dueDate: true,
            completedAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!project) {
      return NextResponse.json(
        { success: false, error: "Portal do projeto não encontrado ou desativado." },
        { status: 404 }
      );
    }

    const total = project.tasks.length;
    const completed = project.tasks.filter((t) => t.status === "CONCLUIDO").length;
    const inProgress = project.tasks.filter((t) => t.status === "EM_ANDAMENTO").length;
    const progress = total > 0 ? Math.round((completed / total) * 100) : project.progress;

    return NextResponse.json({
      success: true,
      data: {
        organizationName: project.organization.name,
        name: project.name,
        description: project.description,
        clientName: project.clientName,
        status: project.status,
        progress,
        startDate: formatDateOnly(project.startDate),
        dueDate: formatDateOnly(project.dueDate),
        technologies: project.technologies,
        websiteUrl: project.websiteUrl,
        stats: { total, completed, inProgress },
        milestones: project.milestones.map((m) => ({
          id: m.id,
          title: m.title,
          dueDate: formatDateOnly(m.dueDate),
          isCompleted: m.isCompleted,
          completedAt: m.completedAt?.toISOString(),
        })),
        tasks: project.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          dueDate: formatDateOnly(t.dueDate),
        })),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao carregar portal";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
