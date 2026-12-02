import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import { serializeProject, serializeTask } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const idea = await prisma.idea.findFirst({
      where: { id: params.id, organizationId: orgId },
    });

    if (!idea) {
      return NextResponse.json({ success: false, error: "Ideia não encontrada" }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          name: idea.title,
          description: idea.solution || idea.description || `Originado da ideia: ${idea.title}`,
          status: "ATIVO",
          priority: idea.priority,
          technologies: ["Next.js", "TypeScript", "PostgreSQL"],
          tags: [...idea.tags, "Do Lab"],
          color: "#06b6d4",
          hourlyRate: auth.ctx.organization.defaultHourlyRate,
          organizationId: orgId,
          userId: auth.ctx.user.id,
          fromIdeaId: idea.id,
          milestones: {
            create: [
              { title: "Definição de escopo e MVP", isCompleted: false },
              { title: "Validação com primeiros usuários", isCompleted: false },
            ],
          },
        },
        include: { milestones: true },
      });

      await tx.idea.update({
        where: { id: idea.id },
        data: { status: "PROJETO" },
      });

      const task = await tx.task.create({
        data: {
          title: `Criar roadmap e wireframes do ${project.name}`,
          description: `Iniciado a partir do Lab de Ideias. Público-alvo: ${idea.targetAudience || "Geral"}.`,
          status: "A_FAZER",
          priority: idea.priority,
          dueDate: new Date(),
          estimatedMin: 60,
          projectId: project.id,
          organizationId: orgId,
          userId: auth.ctx.user.id,
          assigneeId: auth.ctx.user.id,
        },
        include: { checklist: true, assignee: { select: { id: true, name: true } } },
      });

      return { project, task };
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          project: serializeProject(result.project, [
            { status: result.task.status, dueDate: result.task.dueDate },
          ]),
          task: serializeTask(result.task),
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao converter ideia em projeto";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
