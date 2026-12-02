import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { EventSchema } from "@/schemas/rag.schema";
import { requireAuthContext } from "@/lib/auth";
import { parseDateOnly, serializeEvent } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const rawEvents = await prisma.event.findMany({
      where: { organizationId: auth.ctx.organization.id },
      orderBy: [{ startDate: "asc" }, { startTime: "asc" }],
    });
    const data = rawEvents.map(serializeEvent);
    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar eventos";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const body = await req.json();
    const validated = EventSchema.parse({
      ...body,
      endDate: body.endDate || body.startDate,
      endTime: body.endTime || body.startTime,
    });

    let resolvedProjectId: string | null = null;
    if (validated.projectId && validated.projectId.trim() !== "") {
      const proj = await prisma.project.findFirst({
        where: { id: validated.projectId, organizationId: orgId },
        select: { id: true },
      });
      resolvedProjectId = proj ? proj.id : null;
    }

    const startDate = parseDateOnly(validated.startDate) ?? new Date();
    const endDate = parseDateOnly(validated.endDate) ?? startDate;

    const created = await prisma.event.create({
      data: {
        id: typeof body.id === "string" && body.id.trim() ? body.id : undefined,
        title: validated.title,
        description: validated.description || null,
        type: validated.type,
        startDate,
        endDate,
        startTime: validated.startTime,
        endTime: validated.endTime,
        location: validated.location || null,
        link: validated.link || null,
        participants: validated.participants ?? [],
        checklist: validated.checklist ?? [],
        notes: validated.notes || "",
        isDone: Boolean(body.isDone),
        organizationId: orgId,
        userId: auth.ctx.user.id,
        projectId: resolvedProjectId,
      },
    });

    return NextResponse.json({ success: true, data: serializeEvent(created) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao criar evento";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
