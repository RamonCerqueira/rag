import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ProjectSchema } from "@/schemas/rag.schema";
import { generateToken, requireAuthContext } from "@/lib/auth";
import { getPlanConfig } from "@/lib/plans";
import { parseDateOnly, serializeProject } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const [rawProjects, rawTasks] = await Promise.all([
      prisma.project.findMany({
        where: { organizationId: orgId },
        include: { milestones: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.task.findMany({
        where: { organizationId: orgId },
        select: { projectId: true, status: true, dueDate: true },
      }),
    ]);

    const data = rawProjects.map((p) =>
      serializeProject(
        p,
        rawTasks.filter((t) => t.projectId === p.id)
      )
    );

    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar projetos";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const body = await req.json();
    const validated = ProjectSchema.parse({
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

    const isPublicPortal = Boolean(validated.isPublicPortal);
    if (isPublicPortal && !getPlanConfig(auth.ctx.organization.plan).features.clientPortal) {
      return NextResponse.json(
        {
          success: false,
          code: "PLAN_LIMIT_REACHED",
          error: "O Portal Público do Cliente está disponível nos planos Pro e Studio. Faça upgrade em Equipe & Assinatura.",
        },
        { status: 403 }
      );
    }

    const created = await prisma.project.create({
      data: {
        id: typeof body.id === "string" && body.id.trim() ? body.id : undefined,
        name: validated.name,
        description: validated.description || "",
        status: validated.status,
        priority: validated.priority,
        progress: typeof body.progress === "number" ? body.progress : 0,
        startDate: parseDateOnly(validated.startDate) ?? new Date(),
        dueDate: parseDateOnly(validated.dueDate),
        technologies: validated.technologies,
        tags: validated.tags,
        color: validated.color,
        websiteUrl: validated.websiteUrl || null,
        githubUrl: validated.githubUrl || null,
        clientName: validated.clientName || null,
        hourlyRate: validated.hourlyRate ?? auth.ctx.organization.defaultHourlyRate,
        budgetHours: validated.budgetHours ?? null,
        teamId: validated.teamId && validated.teamId.trim() ? validated.teamId : null,
        isPublicPortal,
        publicToken: isPublicPortal ? generateToken(12) : null,
        organizationId: orgId,
        userId: auth.ctx.user.id,
        milestones: validated.milestones?.length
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

    return NextResponse.json({ success: true, data: serializeProject(created, []) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao criar projeto";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
