import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const token = String(body.token || "").trim();
    if (!token) {
      return NextResponse.json({ success: false, error: "Token obrigatório." }, { status: 400 });
    }

    const invite = await prisma.invitation.findUnique({
      where: { token },
      include: { organization: true },
    });

    if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
      return NextResponse.json(
        { success: false, error: "Convite inválido ou expirado." },
        { status: 400 }
      );
    }

    if (invite.role !== "CLIENT") {
      const usedSeats = await prisma.organizationMember.count({
        where: { organizationId: invite.organizationId, role: { not: "CLIENT" } },
      });
      if (usedSeats >= invite.organization.maxSeats) {
        return NextResponse.json(
          {
            success: false,
            code: "SEAT_LIMIT_REACHED",
            error: `A empresa ${invite.organization.name} atingiu o limite de ${invite.organization.maxSeats} licenças.`,
          },
          { status: 403 }
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: invite.organizationId,
            userId: auth.ctx.user.id,
          },
        },
        update: {},
        create: {
          organizationId: invite.organizationId,
          userId: auth.ctx.user.id,
          role: invite.role,
          hourlyRate: invite.organization.defaultHourlyRate,
        },
      });

      await tx.invitation.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });

      await tx.session.update({
        where: { id: auth.ctx.sessionId },
        data: { activeOrgId: invite.organizationId },
      });
    });

    return NextResponse.json({
      success: true,
      data: { organizationId: invite.organizationId, organizationName: invite.organization.name },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao aceitar convite";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
