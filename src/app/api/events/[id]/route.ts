import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { EventSchema } from "@/schemas/rag.schema";
import { requireAuthContext } from "@/lib/auth";
import { parseDateOnly, serializeEvent } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const existing = await prisma.event.findFirst({
      where: { id: params.id, organizationId: orgId },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Evento não encontrado" }, { status: 404 });
    }

    const body = await req.json();
    const validated = EventSchema.partial().parse(body);

    let resolvedProjectId: string | null | undefined = undefined;
    if (validated.projectId !== undefined) {
      if (!validated.projectId || validated.projectId.trim() === "") {
        resolvedProjectId = null;
      } else {
        const proj = await prisma.project.findFirst({
          where: { id: validated.projectId, organizationId: orgId },
          select: { id: true },
        });
        resolvedProjectId = proj ? proj.id : null;
      }
    }

    const updated = await prisma.event.update({
      where: { id: params.id },
      data: {
        title: validated.title,
        description: validated.description,
        type: validated.type,
        startDate: validated.startDate ? parseDateOnly(validated.startDate) : undefined,
        endDate: validated.endDate ? parseDateOnly(validated.endDate) : undefined,
        startTime: validated.startTime,
        endTime: validated.endTime,
        location: validated.location,
        link: validated.link,
        participants: validated.participants,
        checklist: validated.checklist,
        notes: validated.notes,
        isDone: typeof body.isDone === "boolean" ? body.isDone : undefined,
        projectId: resolvedProjectId,
      },
    });

    return NextResponse.json({ success: true, data: serializeEvent(updated) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar evento";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function PATCH(req: Request, context: { params: { id: string } }) {
  return PUT(req, context);
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    await prisma.event.deleteMany({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
    });
    return NextResponse.json({ success: true, message: `Evento ${params.id} removido` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao remover evento";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
