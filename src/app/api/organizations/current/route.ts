import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { canManageOrg, requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  // Modo local sem banco: retorna a estrutura inicial da Ramon Studio
  if (auth.ctx.sessionId === "local-session") {
    return NextResponse.json({
      success: true,
      data: {
        organization: auth.ctx.organization,
        organizations: auth.ctx.organizations,
        myRole: auth.ctx.membership.role,
        members: [
          {
            id: "member-ramon-1",
            userId: auth.ctx.user.id,
            name: auth.ctx.user.name,
            email: auth.ctx.user.email,
            role: "OWNER",
            teamIds: ["team-core-1"],
            joinedAt: new Date().toISOString(),
          },
        ],
        teams: [
          {
            id: "team-core-1",
            name: "Core Dev",
            description: "Squad principal da Ramon Studio",
            color: "#7C3AED",
            memberIds: ["member-ramon-1"],
            projectsCount: 0,
          },
        ],
        invitations: [],
      },
    });
  }

  try {
    const orgId = auth.ctx.organization.id;
    const [members, teams, invitations] = await Promise.all([
      prisma.organizationMember.findMany({
        where: { organizationId: orgId },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          teams: { select: { teamId: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.team.findMany({
        where: { organizationId: orgId },
        include: {
          members: { select: { memberId: true } },
          _count: { select: { projects: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.invitation.findMany({
        where: {
          organizationId: orgId,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        organization: auth.ctx.organization,
        organizations: auth.ctx.organizations,
        myRole: auth.ctx.membership.role,
        members: members.map((m) => ({
          id: m.id,
          userId: m.user.id,
          name: m.user.name,
          email: m.user.email,
          avatarUrl: m.user.avatarUrl ?? undefined,
          role: m.role,
          hourlyRate: m.hourlyRate ?? undefined,
          teamIds: m.teams.map((t) => t.teamId),
          joinedAt: m.createdAt.toISOString(),
        })),
        teams: teams.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description ?? undefined,
          color: t.color,
          memberIds: t.members.map((m) => m.memberId),
          projectsCount: t._count.projects,
        })),
        invitations: invitations.map((inv) => ({
          id: inv.id,
          token: inv.token,
          email: inv.email ?? undefined,
          role: inv.role,
          expiresAt: inv.expiresAt.toISOString(),
          createdAt: inv.createdAt.toISOString(),
        })),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao carregar empresa";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

const UpdateOrgSchema = z.object({
  name: z.string().min(2).optional(),
  segment: z.string().optional(),
  defaultHourlyRate: z.number().min(0).optional(),
});

export async function PUT(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageOrg(auth.ctx.membership.role)) {
    return NextResponse.json(
      { success: false, error: "Apenas Owner ou Admin pode editar dados da empresa." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = UpdateOrgSchema.parse({
      ...body,
      defaultHourlyRate:
        body.defaultHourlyRate !== undefined ? Number(body.defaultHourlyRate) : undefined,
    });

    const updated = await prisma.organization.update({
      where: { id: auth.ctx.organization.id },
      data: {
        name: parsed.name?.trim(),
        segment: parsed.segment?.trim(),
        defaultHourlyRate: parsed.defaultHourlyRate,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar empresa";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

const UpdateMemberSchema = z.object({
  memberId: z.string().min(1),
  role: z.enum(["OWNER", "ADMIN", "TECH_LEAD", "DEV", "CLIENT"]).optional(),
  hourlyRate: z.number().min(0).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageOrg(auth.ctx.membership.role)) {
    return NextResponse.json(
      { success: false, error: "Apenas Owner ou Admin pode gerenciar membros." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = UpdateMemberSchema.parse({
      ...body,
      hourlyRate: body.hourlyRate !== undefined ? Number(body.hourlyRate) : undefined,
    });

    const target = await prisma.organizationMember.findFirst({
      where: { id: parsed.memberId, organizationId: auth.ctx.organization.id },
    });

    if (!target) {
      return NextResponse.json({ success: false, error: "Membro não encontrado." }, { status: 404 });
    }

    const updated = await prisma.organizationMember.update({
      where: { id: target.id },
      data: {
        role: parsed.role,
        hourlyRate: parsed.hourlyRate,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar membro";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
