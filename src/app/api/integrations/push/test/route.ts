import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const cfg = await prisma.organizationIntegration.findUnique({
      where: { organizationId: orgId },
    });

    let discordSent = false;
    if (cfg?.discordWebhookUrl) {
      const res = await fetch(cfg.discordWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `⚡ **R.A.G. Workspace (${auth.ctx.organization.name})** — Teste de alerta conectado com sucesso por **${auth.ctx.user.name}**!`,
        }),
      }).catch(() => null);
      discordSent = Boolean(res && res.ok);
    }

    await prisma.notification.create({
      data: {
        title: "Notificações Ativas",
        message: "Alertas PWA configurados com sucesso para este dispositivo.",
        type: "OPORTUNIDADE",
        link: "/configuracoes",
        organizationId: orgId,
        userId: auth.ctx.user.id,
      },
    });

    return NextResponse.json({
      success: true,
      discordSent,
      message: discordSent
        ? "Alerta salvo e enviado ao Discord!"
        : "Alerta registrado no workspace!",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao testar notificação";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
