import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const organizationId = String(body.organizationId || "");

    const isMember = auth.ctx.organizations.some((o) => o.id === organizationId);
    if (!isMember) {
      return NextResponse.json(
        { success: false, error: "Você não tem acesso a esta empresa." },
        { status: 403 }
      );
    }

    await prisma.session.update({
      where: { id: auth.ctx.sessionId },
      data: { activeOrgId: organizationId },
    });

    return NextResponse.json({ success: true, data: { activeOrgId: organizationId } });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao trocar de empresa";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
