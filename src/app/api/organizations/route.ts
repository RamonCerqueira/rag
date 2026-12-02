import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireAuthContext, slugify } from "@/lib/auth";
import { calculatePlanBilling, getPlanConfig } from "@/lib/plans";

export const dynamic = "force-dynamic";

const CreateOrgSchema = z.object({
  name: z.string().min(2, "Nome da empresa obrigatório"),
  segment: z.string().optional(),
  plan: z.enum(["STARTER", "PRO", "STUDIO"]).default("STARTER"),
  seats: z.number().int().min(1).max(500).optional(),
});

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;
  return NextResponse.json({
    success: true,
    data: {
      active: auth.ctx.organization,
      organizations: auth.ctx.organizations,
    },
  });
}

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    // Verifica limite de empresas próprias conforme plano ativo
    const activePlan = getPlanConfig(auth.ctx.organization.plan);
    const ownedCount = auth.ctx.organizations.filter((o) => o.myRole === "OWNER").length;
    if (activePlan.maxOwnedOrgs !== null && ownedCount >= activePlan.maxOwnedOrgs) {
      return NextResponse.json(
        {
          success: false,
          code: "PLAN_LIMIT_REACHED",
          error: `O plano ${activePlan.name} permite até ${activePlan.maxOwnedOrgs} empresa(s). Faça upgrade para Pro ou Studio para gerenciar múltiplas empresas.`,
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = CreateOrgSchema.parse({
      ...body,
      plan: body.plan || "STARTER",
      seats: body.seats !== undefined && body.seats !== "" ? Number(body.seats) : 1,
    });

    const billing = calculatePlanBilling(parsed.plan, parsed.seats ?? 1);
    const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const org = await prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          name: parsed.name.trim(),
          slug: slugify(parsed.name.trim()),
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
          organizationId: created.id,
          userId: auth.ctx.user.id,
          role: "OWNER",
        },
      });

      await tx.team.create({
        data: {
          name: "Core Dev",
          description: "Squad principal",
          color: "#7C3AED",
          organizationId: created.id,
          members: { create: { memberId: membership.id } },
        },
      });

      await tx.session.update({
        where: { id: auth.ctx.sessionId },
        data: { activeOrgId: created.id },
      });

      return created;
    });

    return NextResponse.json({ success: true, data: org }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0]?.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Erro ao criar empresa";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
