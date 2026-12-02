import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import { serializeNotification } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const notifs = await prisma.notification.findMany({
      where: { organizationId: auth.ctx.organization.id, userId: auth.ctx.user.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ success: true, data: notifs.map(serializeNotification) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar notificações";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: "ID obrigatório" }, { status: 400 });
    }
    await prisma.notification.updateMany({
      where: { id: body.id, organizationId: auth.ctx.organization.id, userId: auth.ctx.user.id },
      data: { isRead: true },
    });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao marcar notificação";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
