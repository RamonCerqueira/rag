import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ProjectSchema } from "@/schemas/rag.schema";
import { generateToken, requireAuthContext } from "@/lib/auth";
import { getPlanConfig } from "@/lib/plans";
import { parseDateOnly, serializeProject } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const [project, tasks] = await Promise.all([
      prisma.project.findFirst({
        where: { id: params.id, organizationId: orgId },
        include: { milestones: true },
      }),
      prisma.task.findMany({
        where: { projectId: params.id, organizationId: orgId },
        select: { status: true, dueDate: true },
      }),
    ]);

    if (!project) {
      return NextResponse.json({ success: false, error: "Projeto não encontrado" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: serializeProject(project, tasks) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao buscar projeto";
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
    const existing = await prisma.project.findFirst({
      where: { id: params.id, organizationId: orgId },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Projeto não encontrado" }, { status: 404 });
    }

    const body = await req.json();
    const validated = ProjectSchema.partial().parse({
      ...body,
      hourlyRate:
        body.hourlyRate !== undefined && body.hourlyRate !== ""
          ? Number(body.hourlyRate)
          : undefined,
      budgetHours:
        body.budgetHours !== undefined && body.budgetHours !== ""
          ? Number(body.budgetHours)
          : undefined,
    });

    if (
      validated.isPublicPortal === true &&
      !getPlanConfig(auth.ctx.organization.plan).features.clientPortal
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "PLAN_LIMIT_REACHED",
          error: "O Portal Público do Cliente está disponível nos planos Pro e Studio. Faça upgrade em Equipe & Assinatura.",
        },
        { status: 403 }
      );
    }

    const nextPublicToken =
      validated.isPublicPortal === true && !existing.publicToken
        ? generateToken(12)
        : existing.publicToken;

    const updated = await prisma.$transaction(async (tx) => {
      if (validated.milestones !== undefined) {
        await tx.milestone.deleteMany({ where: { projectId: params.id } });
      }

      return tx.project.update({
        where: { id: params.id },
        data: {
          name: validated.name,
          description: validated.description,
          status: validated.status,
          priority: validated.priority,
          progress: typeof body.progress === "number" ? body.progress : undefined,
          startDate:
            validated.startDate !== undefined
              ? parseDateOnly(validated.startDate) ?? null
              : undefined,
          dueDate:
            validated.dueDate !== undefined ? parseDateOnly(validated.dueDate) ?? null : undefined,
          technologies: validated.technologies,
          tags: validated.tags,
          color: validated.color,
          websiteUrl: validated.websiteUrl !== undefined ? validated.websiteUrl || null : undefined,
          githubUrl: validated.githubUrl !== undefined ? validated.githubUrl || null : undefined,
          clientName: validated.clientName !== undefined ? validated.clientName || null : undefined,
          hourlyRate: validated.hourlyRate,
          budgetHours: validated.budgetHours,
          teamId:
            validated.teamId !== undefined
              ? validated.teamId && validated.teamId.trim()
                ? validated.teamId
                : null
              : undefined,
          isPublicPortal: validated.isPublicPortal,
          publicToken: nextPublicToken,
          milestones:
            validated.milestones !== undefined
              ? {
                  create: validated.milestones.map((m) => ({
                    title: m.title,
                    dueDate: parseDateOnly(m.dueDate),
                    isCompleted: m.isCompleted,
                    completedAt: m.completedAt ? new Date(m.completedAt) : null,
                  })),
                }
              : undefined,
        },
        include: { milestones: true },
      });
    });

    const tasks = await prisma.task.findMany({
      where: { projectId: params.id, organizationId: orgId },
      select: { status: true, dueDate: true },
    });

    return NextResponse.json({ success: true, data: serializeProject(updated, tasks) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar projeto";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    await prisma.project.deleteMany({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
    });
    return NextResponse.json({ success: true, message: `Projeto ${params.id} removido` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao remover projeto";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
