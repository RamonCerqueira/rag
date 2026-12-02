import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { IdeaSchema } from "@/schemas/rag.schema";
import { requireAuthContext } from "@/lib/auth";
import { serializeIdea } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const rawIdeas = await prisma.idea.findMany({
      where: { organizationId: auth.ctx.organization.id },
      orderBy: { createdAt: "desc" },
    });
    const data = rawIdeas.map(serializeIdea);
    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar ideias";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const validated = IdeaSchema.parse(body);

    const created = await prisma.idea.create({
      data: {
        id: typeof body.id === "string" && body.id.trim() ? body.id : undefined,
        title: validated.title,
        description: validated.description || null,
        problem: validated.problem || null,
        solution: validated.solution || null,
        targetAudience: validated.targetAudience || null,
        potential: validated.potential,
        priority: validated.priority,
        status: validated.status,
        notes: validated.notes || null,
        tags: validated.tags,
        organizationId: auth.ctx.organization.id,
        userId: auth.ctx.user.id,
      },
    });

    return NextResponse.json({ success: true, data: serializeIdea(created) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao criar ideia";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
