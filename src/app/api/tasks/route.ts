import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { TaskSchema } from "@/schemas/rag.schema";
import { requireAuthContext } from "@/lib/auth";
import { parseDateOnly, serializeTask } from "@/lib/server-user";
import { notifySquadDiscord } from "@/lib/discord-notify";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const rawTasks = await prisma.task.findMany({
      where: { organizationId: auth.ctx.organization.id },
      include: {
        checklist: true,
        assignee: { select: { id: true, name: true } },
        comments: {
          include: { author: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    const data = rawTasks.map(serializeTask);
    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar tarefas";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const body = await req.json();
    const validated = TaskSchema.parse(body);

    let resolvedProjectId: string | null = null;
    if (validated.projectId && validated.projectId.trim() !== "") {
      const exists = await prisma.project.findFirst({
        where: { id: validated.projectId, organizationId: orgId },
        select: { id: true },
      });
      resolvedProjectId = exists ? exists.id : null;
    }

    let resolvedAssigneeId: string | null = null;
    if (validated.assigneeId && validated.assigneeId.trim() !== "") {
      const member = await prisma.organizationMember.findFirst({
        where: { organizationId: orgId, userId: validated.assigneeId },
        select: { userId: true },
      });
      resolvedAssigneeId = member ? member.userId : null;
    }

    const created = await prisma.task.create({
      data: {
        id: typeof body.id === "string" && body.id.trim() ? body.id : undefined,
        title: validated.title,
        description: validated.description || "",
        status: validated.status,
        priority: validated.priority,
        dueDate: parseDateOnly(validated.dueDate),
        dueTime: validated.dueTime || null,
        estimatedMin: validated.estimatedMin ?? 30,
        spentMin: validated.spentMin ?? 0,
        billable: validated.billable ?? true,
        sprintName: validated.sprintName || null,
        tags: validated.tags ?? [],
        notes: validated.notes || "",
        completedAt: validated.status === "CONCLUIDO" ? new Date() : null,
        organizationId: orgId,
        userId: auth.ctx.user.id,
        assigneeId: resolvedAssigneeId,
        projectId: resolvedProjectId,
        checklist: validated.checklist?.length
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
        comments: { include: { author: { select: { name: true } } } },
      },
    });

    if (resolvedAssigneeId && resolvedAssigneeId !== auth.ctx.user.id) {
      await prisma.notification
        .create({
          data: {
            title: "Nova task atribuída a você",
            message: `${auth.ctx.user.name} atribuiu "${created.title}" para você.`,
            type: created.priority === "URGENTE" ? "ATENCAO" : "PENDENCIA",
            link: "/tarefas",
            organizationId: orgId,
            userId: resolvedAssigneeId,
          },
        })
        .catch(() => {});
    }

    void notifySquadDiscord(
      orgId,
      `📌 **Nova Task [${created.priority}]**: ${created.title}${
        created.assignee?.name ? ` · Responsável: **${created.assignee.name}**` : ""
      } *(por ${auth.ctx.user.name})*`
    );

    return NextResponse.json({ success: true, data: serializeTask(created) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao criar tarefa";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
