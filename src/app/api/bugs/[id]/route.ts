import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import { serializeBugRecord } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const existing = await prisma.bugRecord.findFirst({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Bug não encontrado" }, { status: 404 });
    }

    const body = await req.json();

    // Ação rápida: registrar recorrência (+1 ocorrência)
    if (body.action === "incrementOccurrence") {
      const updated = await prisma.bugRecord.update({
        where: { id: params.id },
        data: {
          occurrences: { increment: 1 },
          lastOccurredAt: new Date(),
        },
        include: {
          project: { select: { name: true } },
          reportedBy: { select: { name: true } },
          resolvedBy: { select: { name: true } },
        },
      });
      return NextResponse.json({ success: true, data: serializeBugRecord(updated) });
    }

    const nextStatus = body.status ?? existing.status;
    const becameResolved = nextStatus === "RESOLVIDO" && existing.status !== "RESOLVIDO";
    const reopened = nextStatus !== "RESOLVIDO" && existing.status === "RESOLVIDO";

    const tags: string[] | undefined = Array.isArray(body.tags)
      ? body.tags.map((t: string) => String(t).trim().toLowerCase()).filter(Boolean)
      : undefined;

    const updated = await prisma.bugRecord.update({
      where: { id: params.id },
      data: {
        ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
        ...(body.status !== undefined ? { status: nextStatus } : {}),
        ...(body.severity !== undefined ? { severity: body.severity } : {}),
        ...(body.environment !== undefined ? { environment: body.environment } : {}),
        ...(body.errorSnippet !== undefined
          ? { errorSnippet: body.errorSnippet?.trim() || null }
          : {}),
        ...(body.rootCause !== undefined ? { rootCause: body.rootCause?.trim() || null } : {}),
        ...(body.solution !== undefined ? { solution: body.solution?.trim() || null } : {}),
        ...(body.prevention !== undefined ? { prevention: body.prevention?.trim() || null } : {}),
        ...(tags !== undefined ? { tags } : {}),
        ...(body.commitOrPrUrl !== undefined
          ? { commitOrPrUrl: body.commitOrPrUrl?.trim() || null }
          : {}),
        ...(body.projectId !== undefined ? { projectId: body.projectId || null } : {}),
        ...(becameResolved
          ? { resolvedAt: new Date(), resolvedById: auth.ctx.user.id }
          : reopened
          ? { resolvedAt: null, resolvedById: null }
          : {}),
      },
      include: {
        project: { select: { name: true } },
        reportedBy: { select: { name: true } },
        resolvedBy: { select: { name: true } },
      },
    });

    return NextResponse.json({ success: true, data: serializeBugRecord(updated) });
  } catch (err) {
    console.error("[PATCH /api/bugs/[id]]", err);
    return NextResponse.json({ success: false, error: "Erro ao atualizar bug" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const existing = await prisma.bugRecord.findFirst({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Bug não encontrado" }, { status: 404 });
    }

    await prisma.bugRecord.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/bugs/[id]]", err);
    return NextResponse.json({ success: false, error: "Erro ao excluir bug" }, { status: 500 });
  }
}
