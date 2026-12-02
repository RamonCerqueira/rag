import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { IdeaSchema } from "@/schemas/rag.schema";
import { requireAuthContext } from "@/lib/auth";
import { serializeIdea } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const existing = await prisma.idea.findFirst({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Ideia não encontrada" }, { status: 404 });
    }

    const body = await req.json();
    const validated = IdeaSchema.partial().parse(body);

    const updated = await prisma.idea.update({
      where: { id: params.id },
      data: {
        title: validated.title,
        description: validated.description,
        problem: validated.problem,
        solution: validated.solution,
        targetAudience: validated.targetAudience,
        potential: validated.potential,
        priority: validated.priority,
        status: validated.status,
        notes: validated.notes,
        tags: validated.tags,
      },
    });

    return NextResponse.json({ success: true, data: serializeIdea(updated) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar ideia";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    await prisma.idea.deleteMany({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
    });
    return NextResponse.json({ success: true, message: `Ideia ${params.id} removida` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao remover ideia";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
