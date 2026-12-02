import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { canManageOrg, generateToken, requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Consulta pública de um convite pelo token (para exibir o nome da empresa na tela de cadastro)
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");
  if (!token) {
    return NextResponse.json({ success: false, error: "Token obrigatório" }, { status: 400 });
  }

  const invite = await prisma.invitation.findUnique({
    where: { token },
    include: {
      organization: { select: { id: true, name: true, segment: true } },
    },
  });

  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return NextResponse.json({ success: false, error: "Convite inválido ou expirado." }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    data: {
      token: invite.token,
      email: invite.email,
      role: invite.role,
      organizationName: invite.organization.name,
      segment: invite.organization.segment,
    },
  });
}

const CreateInviteSchema = z.object({
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  role: z.enum(["ADMIN", "TECH_LEAD", "DEV", "CLIENT"]).default("DEV"),
});

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageOrg(auth.ctx.membership.role)) {
    return NextResponse.json(
      { success: false, error: "Apenas Owner ou Admin pode gerar convites." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = CreateInviteSchema.parse(body);

    // Perfil CLIENT não consome licença paga; demais papéis validam limite de assentos
    if (parsed.role !== "CLIENT") {
      const [usedSeats, pendingInvites] = await Promise.all([
        prisma.organizationMember.count({
          where: { organizationId: auth.ctx.organization.id, role: { not: "CLIENT" } },
        }),
        prisma.invitation.count({
          where: {
            organizationId: auth.ctx.organization.id,
            role: { not: "CLIENT" },
            acceptedAt: null,
            expiresAt: { gt: new Date() },
          },
        }),
      ]);

      if (usedSeats + pendingInvites >= auth.ctx.organization.maxSeats) {
        return NextResponse.json(
          {
            success: false,
            code: "SEAT_LIMIT_REACHED",
            error: `Limite de ${auth.ctx.organization.maxSeats} licença(s) atingido (${usedSeats} ativos + ${pendingInvites} convites pendentes). Adicione usuários extras ou faça upgrade do plano.`,
          },
          { status: 403 }
        );
      }
    }

    const invite = await prisma.invitation.create({
      data: {
        token: generateToken(16),
        email: parsed.email ? parsed.email.trim().toLowerCase() : null,
        role: parsed.role,
        organizationId: auth.ctx.organization.id,
        createdById: auth.ctx.user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 dias
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: invite.id,
          token: invite.token,
          email: invite.email,
          role: invite.role,
          expiresAt: invite.expiresAt.toISOString(),
          invitePath: `/cadastro?convite=${invite.token}`,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao gerar convite";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
