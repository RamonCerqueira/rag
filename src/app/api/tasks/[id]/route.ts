import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { TaskSchema } from "@/schemas/rag.schema";
import { requireAuthContext } from "@/lib/auth";
import { parseDateOnly, serializeTask } from "@/lib/server-user";
import { notifySquadDiscord } from "@/lib/discord-notify";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const task = await prisma.task.findFirst({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
      include: {
        checklist: true,
        assignee: { select: { id: true, name: true } },
        comments: {
          include: { author: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!task) {
      return NextResponse.json({ success: false, error: "Tarefa não encontrada" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: serializeTask(task) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao buscar tarefa";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const body = await req.json();
    const validated = TaskSchema.partial().parse(body);

    const existing = await prisma.task.findFirst({
      where: { id: params.id, organizationId: orgId },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Tarefa não encontrada" }, { status: 404 });
    }

    let resolvedProjectId: string | null | undefined = undefined;
    if (validated.projectId !== undefined) {
      if (!validated.projectId || validated.projectId.trim() === "") {
        resolvedProjectId = null;
      } else {
        const proj = await prisma.project.findFirst({
          where: { id: validated.projectId, organizationId: orgId },
          select: { id: true },
        });
        resolvedProjectId = proj ? proj.id : null;
      }
    }

    let resolvedAssigneeId: string | null | undefined = undefined;
    if (validated.assigneeId !== undefined) {
      if (!validated.assigneeId || validated.assigneeId.trim() === "") {
        resolvedAssigneeId = null;
      } else {
        const member = await prisma.organizationMember.findFirst({
          where: { organizationId: orgId, userId: validated.assigneeId },
          select: { userId: true },
        });
        resolvedAssigneeId = member ? member.userId : null;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (validated.checklist !== undefined) {
        await tx.checklistItem.deleteMany({ where: { taskId: params.id } });
      }

      return tx.task.update({
        where: { id: params.id },
        data: {
          title: validated.title,
          description: validated.description,
          status: validated.status,
          priority: validated.priority,
          dueDate:
            validated.dueDate !== undefined ? parseDateOnly(validated.dueDate) ?? null : undefined,
          dueTime: validated.dueTime !== undefined ? validated.dueTime || null : undefined,
          estimatedMin: validated.estimatedMin,
          spentMin: validated.spentMin,
          billable: validated.billable,
          sprintName: validated.sprintName !== undefined ? validated.sprintName || null : undefined,
          tags: validated.tags,
          notes: validated.notes,
          projectId: resolvedProjectId,
          assigneeId: resolvedAssigneeId,
          completedAt:
            validated.status !== undefined
              ? validated.status === "CONCLUIDO"
                ? new Date()
                : null
              : undefined,
          checklist:
            validated.checklist !== undefined
              ? {
                  create: validated.checklist.map((item, idx) => ({
                    title: item.title,
                    isCompleted: item.isCompleted,
                    order: item.order ?? idx,
                  })),
                }
              : undefined,
        },
        include: {
          checklist: true,
          assignee: { select: { id: true, name: true } },
          comments: {
            include: { author: { select: { name: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
      });
    });

    if (
      resolvedAssigneeId &&
      resolvedAssigneeId !== existing.assigneeId &&
      resolvedAssigneeId !== auth.ctx.user.id
    ) {
      await prisma.notification
        .create({
          data: {
            title: "Task atribuída a você",
            message: `${auth.ctx.user.name} definiu você como responsável por "${updated.title}".`,
            type: updated.priority === "URGENTE" ? "ATENCAO" : "PENDENCIA",
            link: "/tarefas",
            organizationId: orgId,
            userId: resolvedAssigneeId,
          },
        })
        .catch(() => {});
    }

    if (validated.status === "CONCLUIDO" && existing.status !== "CONCLUIDO") {
      void notifySquadDiscord(
        orgId,
        `✅ **Task Concluída**: ${updated.title} *(por ${auth.ctx.user.name})*`
      );
    }

    return NextResponse.json({ success: true, data: serializeTask(updated) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar tarefa";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function PATCH(req: Request, context: { params: { id: string } }) {
  return PUT(req, context);
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    await prisma.task.deleteMany({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
    });
    return NextResponse.json({ success: true, message: `Tarefa ${params.id} removida` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao remover tarefa";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
