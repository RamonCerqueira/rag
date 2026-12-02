import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { createSessionForUser, hashPassword, slugify } from "@/lib/auth";
import { calculatePlanBilling } from "@/lib/plans";

export const dynamic = "force-dynamic";

const RegisterSchema = z.object({
  name: z.string().min(2, "Informe seu nome completo"),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres"),
  companyName: z.string().optional(),
  segment: z.string().optional(),
  plan: z.enum(["STARTER", "PRO", "STUDIO"]).default("STARTER"),
  seats: z.number().int().min(1).max(500).optional(),
  inviteToken: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.parse({
      ...body,
      plan: body.plan || "STARTER",
      seats:
        body.seats !== undefined && body.seats !== ""
          ? Number(body.seats)
          : undefined,
    });

    const emailLower = parsed.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: emailLower } });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(parsed.password);

    // Cadastro via convite: valida limite de licenças da empresa convidante
    if (parsed.inviteToken && parsed.inviteToken.trim()) {
      const invite = await prisma.invitation.findUnique({
        where: { token: parsed.inviteToken.trim() },
        include: { organization: true },
      });

      if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
        return NextResponse.json(
          { success: false, error: "Convite inválido ou expirado." },
          { status: 400 }
        );
      }

      // Perfil CLIENT não consome licença paga
      if (invite.role !== "CLIENT") {
        const usedSeats = await prisma.organizationMember.count({
          where: { organizationId: invite.organizationId, role: { not: "CLIENT" } },
        });
        if (usedSeats >= invite.organization.maxSeats) {
          return NextResponse.json(
            {
              success: false,
              error: `A empresa ${invite.organization.name} atingiu o limite de ${invite.organization.maxSeats} licenças. Peça ao administrador para adicionar usuários extras.`,
            },
            { status: 403 }
          );
        }
      }

      const result = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: parsed.name.trim(),
            email: emailLower,
            passwordHash,
            role: invite.role === "CLIENT" ? "Cliente" : "Dev",
          },
        });

        await tx.organizationMember.create({
          data: {
            organizationId: invite.organizationId,
            userId: user.id,
            role: invite.role,
          },
        });

        await tx.invitation.update({
          where: { id: invite.id },
          data: { acceptedAt: new Date() },
        });

        return { user, orgId: invite.organizationId };
      });

      await createSessionForUser(result.user.id, result.orgId);

      return NextResponse.json(
        { success: true, data: { userId: result.user.id, organizationId: result.orgId } },
        { status: 201 }
      );
    }

    // Cadastro de nova empresa com plano e quantidade de usuários (14 dias de trial grátis)
    const companyName = parsed.companyName?.trim() || `${parsed.name.trim()} Studio`;
    const billing = calculatePlanBilling(parsed.plan, parsed.seats ?? 1);
    const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: parsed.name.trim(),
          email: emailLower,
          passwordHash,
          role: "Founder / Tech Lead",
        },
      });

      const org = await tx.organization.create({
        data: {
          name: companyName,
          slug: slugify(companyName),
          segment: parsed.segment?.trim() || "Software & Freela",
          plan: billing.plan.id,
          maxSeats: billing.contractedSeats,
          basePrice: billing.basePrice,
          extraSeatPrice: billing.extraSeatPrice,
          subscriptionStatus: "TRIAL",
          trialEndsAt,
        },
      });

      const membership = await tx.organizationMember.create({
        data: {
          organizationId: org.id,
          userId: user.id,
          role: "OWNER",
        },
      });

      await tx.team.create({
        data: {
          name: "Core Dev",
          description: "Equipe principal de produto e entregas",
          color: "#7C3AED",
          organizationId: org.id,
          members: {
            create: { memberId: membership.id },
          },
        },
      });

      return { user, org };
    });

    await createSessionForUser(result.user.id, result.org.id);

    return NextResponse.json(
      {
        success: true,
        data: {
          userId: result.user.id,
          organizationId: result.org.id,
          organizationName: result.org.name,
          plan: billing.plan.id,
          maxSeats: billing.contractedSeats,
          monthlyTotal: billing.monthlyTotal,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.errors[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Erro ao criar conta";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
