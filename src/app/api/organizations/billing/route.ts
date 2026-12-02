import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { canManageOrg, requireAuthContext } from "@/lib/auth";
import { calculatePlanBilling, getPlanConfig } from "@/lib/plans";

export const dynamic = "force-dynamic";

const BillingUpdateSchema = z.object({
  plan: z.enum(["STARTER", "PRO", "STUDIO"]).optional(),
  maxSeats: z.number().int().min(1).max(500).optional(),
  addSeats: z.number().int().min(1).max(100).optional(),
});

/**
 * Endpoint de Upgrade de Plano e Adição/Ajuste de Licenças (Usuários Extras).
 */
export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageOrg(auth.ctx.membership.role)) {
    return NextResponse.json(
      { success: false, error: "Apenas Owner ou Admin pode gerenciar plano e licenças." },
      { status: 403 }
    );
  }

  try {
    const orgId = auth.ctx.organization.id;
    const body = await req.json();
    const parsed = BillingUpdateSchema.parse({
      plan: body.plan,
      maxSeats: body.maxSeats !== undefined ? Number(body.maxSeats) : undefined,
      addSeats: body.addSeats !== undefined ? Number(body.addSeats) : undefined,
    });

    const targetPlanId = parsed.plan ?? auth.ctx.organization.plan;
    const planCfg = getPlanConfig(targetPlanId);

    const usedSeats = await prisma.organizationMember.count({
      where: { organizationId: orgId, role: { not: "CLIENT" } },
    });

    const requestedSeats = parsed.addSeats
      ? auth.ctx.organization.maxSeats + parsed.addSeats
      : parsed.maxSeats ?? Math.max(auth.ctx.organization.maxSeats, planCfg.includedSeats);

    if (requestedSeats < usedSeats) {
      return NextResponse.json(
        {
          success: false,
          error: `Você já possui ${usedSeats} usuários ativos. Não é possível reduzir abaixo desse número.`,
        },
        { status: 400 }
      );
    }

    if (planCfg.maxAllowedSeats !== null && requestedSeats > planCfg.maxAllowedSeats) {
      return NextResponse.json(
        {
          success: false,
          code: "PLAN_SEAT_CAP",
          error: `O plano ${planCfg.name} suporta no máximo ${planCfg.maxAllowedSeats} usuários. Faça upgrade para o próximo plano para adicionar mais licenças.`,
        },
        { status: 400 }
      );
    }

    const billing = calculatePlanBilling(targetPlanId, requestedSeats);

    const updated = await prisma.organization.update({
      where: { id: orgId },
      data: {
        plan: billing.plan.id,
        maxSeats: billing.contractedSeats,
        basePrice: billing.basePrice,
        extraSeatPrice: billing.extraSeatPrice,
        subscriptionStatus: "ACTIVE",
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        organization: updated,
        billing,
      },
    });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors[0]?.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Erro ao atualizar assinatura";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
