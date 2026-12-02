import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import { serializeFocusSession } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const sessions = await prisma.focusSession.findMany({
      where: { organizationId: auth.ctx.organization.id },
      include: { user: { select: { name: true } } },
      orderBy: { startedAt: "desc" },
    });
    const data = sessions.map(serializeFocusSession);
    return NextResponse.json({
      success: true,
      data,
      totalMinutes: data.reduce((acc, s) => acc + s.durationMin, 0),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar sessões de foco";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const body = await req.json();

    const durationMin = Math.max(1, Number(body.durationMin) || 25);

    let resolvedTaskId: string | null = null;
    if (typeof body.taskId === "string" && body.taskId.trim()) {
      const task = await prisma.task.findFirst({
        where: { id: body.taskId, organizationId: orgId },
        select: { id: true },
      });
      resolvedTaskId = task ? task.id : null;
    }

    let resolvedProjectId: string | null = null;
    let projectHourlyRate: number | null = null;
    if (typeof body.projectId === "string" && body.projectId.trim()) {
      const proj = await prisma.project.findFirst({
        where: { id: body.projectId, organizationId: orgId },
        select: { id: true, hourlyRate: true },
      });
      if (proj) {
        resolvedProjectId = proj.id;
        projectHourlyRate = proj.hourlyRate;
      }
    }

    const effectiveRate =
      typeof body.hourlyRate === "number"
        ? body.hourlyRate
        : projectHourlyRate ??
          auth.ctx.membership.hourlyRate ??
          auth.ctx.organization.defaultHourlyRate;

    const created = await prisma.$transaction(async (tx) => {
      const session = await tx.focusSession.create({
        data: {
          id: typeof body.id === "string" && body.id.trim() ? body.id : undefined,
          title: body.title || "Sessão de Foco",
          durationMin,
          startedAt: body.startedAt ? new Date(body.startedAt) : new Date(),
          endedAt: body.endedAt ? new Date(body.endedAt) : new Date(),
          presetType: body.presetType || "pomodoro",
          isCompleted: body.isCompleted !== false,
          billable: body.billable !== false,
          hourlyRate: effectiveRate,
          notes: body.notes || null,
          organizationId: orgId,
          userId: auth.ctx.user.id,
          taskId: resolvedTaskId,
          projectId: resolvedProjectId,
        },
        include: { user: { select: { name: true } } },
      });

      if (resolvedTaskId) {
        await tx.task.update({
          where: { id: resolvedTaskId },
          data: { spentMin: { increment: durationMin } },
        });
      }

      return session;
    });

    return NextResponse.json({ success: true, data: serializeFocusSession(created) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao registrar sessão de foco";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
