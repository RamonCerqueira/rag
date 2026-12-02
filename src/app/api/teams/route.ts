import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { canManageProjects, requireAuthContext } from "@/lib/auth";
import { getPlanConfig } from "@/lib/plans";

export const dynamic = "force-dynamic";

const TeamSchema = z.object({
  name: z.string().min(2, "Nome da equipe obrigatório"),
  description: z.string().optional(),
  color: z.string().default("#7C3AED"),
  memberIds: z.array(z.string()).default([]),
});

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageProjects(auth.ctx.membership.role)) {
    return NextResponse.json(
      { success: false, error: "Sem permissão para criar equipes." },
      { status: 403 }
    );
  }

  try {
    const planCfg = getPlanConfig(auth.ctx.organization.plan);
    if (planCfg.maxTeams !== null) {
      const currentTeams = await prisma.team.count({
        where: { organizationId: auth.ctx.organization.id },
      });
      if (currentTeams >= planCfg.maxTeams) {
        return NextResponse.json(
          {
            success: false,
            code: "PLAN_LIMIT_REACHED",
            error: `O plano ${planCfg.name} permite até ${planCfg.maxTeams} squad. Faça upgrade para o plano Pro ou Studio para criar squads ilimitadas.`,
          },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    const parsed = TeamSchema.parse(body);

    const team = await prisma.team.create({
      data: {
        name: parsed.name.trim(),
        description: parsed.description?.trim() || null,
        color: parsed.color,
        organizationId: auth.ctx.organization.id,
        members: parsed.memberIds.length
          ? {
              create: parsed.memberIds.map((memberId) => ({ memberId })),
            }
          : undefined,
      },
      include: { members: { select: { memberId: true } } },
    });

    return NextResponse.json({ success: true, data: team }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao criar equipe";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageProjects(auth.ctx.membership.role)) {
    return NextResponse.json({ success: false, error: "Sem permissão." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "ID da equipe obrigatório." }, { status: 400 });
    }

    await prisma.team.deleteMany({
      where: { id, organizationId: auth.ctx.organization.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao remover equipe";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
