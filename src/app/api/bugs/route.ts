import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import { serializeBugRecord } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const status = searchParams.get("status");
    const severity = searchParams.get("severity");
    const query = searchParams.get("q")?.trim();

    const bugs = await prisma.bugRecord.findMany({
      where: {
        organizationId: auth.ctx.organization.id,
        ...(projectId ? { projectId } : {}),
        ...(status ? { status: status as "ABERTO" | "INVESTIGANDO" | "RESOLVIDO" } : {}),
        ...(severity ? { severity: severity as "BAIXA" | "MEDIA" | "ALTA" | "CRITICA" } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: "insensitive" } },
                { errorSnippet: { contains: query, mode: "insensitive" } },
                { rootCause: { contains: query, mode: "insensitive" } },
                { solution: { contains: query, mode: "insensitive" } },
                { tags: { has: query.toLowerCase() } },
              ],
            }
          : {}),
      },
      include: {
        project: { select: { name: true } },
        reportedBy: { select: { name: true } },
        resolvedBy: { select: { name: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({
      success: true,
      data: bugs.map(serializeBugRecord),
    });
  } catch (err) {
    console.error("[GET /api/bugs]", err);
    return NextResponse.json({ success: false, error: "Erro ao listar bugs" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    if (!title) {
      return NextResponse.json(
        { success: false, error: "Título do bug é obrigatório" },
        { status: 400 }
      );
    }

    const status = (body.status ?? (body.solution?.trim() ? "RESOLVIDO" : "ABERTO")) as
      | "ABERTO"
      | "INVESTIGANDO"
      | "RESOLVIDO";
    const severity = (body.severity ?? "MEDIA") as "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";
    const environment = (body.environment ?? "PROD") as "PROD" | "STAGING" | "LOCAL";
    const tags: string[] = Array.isArray(body.tags)
      ? body.tags.map((t: string) => String(t).trim().toLowerCase()).filter(Boolean)
      : [];

    const isResolved = status === "RESOLVIDO";

    const created = await prisma.bugRecord.create({
      data: {
        title,
        status,
        severity,
        environment,
        errorSnippet: body.errorSnippet?.trim() || null,
        rootCause: body.rootCause?.trim() || null,
        solution: body.solution?.trim() || null,
        prevention: body.prevention?.trim() || null,
        tags,
        commitOrPrUrl: body.commitOrPrUrl?.trim() || null,
        occurrences: Number(body.occurrences) > 0 ? Number(body.occurrences) : 1,
        resolvedAt: isResolved ? new Date() : null,
        resolvedById: isResolved ? auth.ctx.user.id : null,
        projectId: body.projectId || null,
        organizationId: auth.ctx.organization.id,
        reportedById: auth.ctx.user.id,
      },
      include: {
        project: { select: { name: true } },
        reportedBy: { select: { name: true } },
        resolvedBy: { select: { name: true } },
      },
    });

    return NextResponse.json({ success: true, data: serializeBugRecord(created) }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/bugs]", err);
    return NextResponse.json({ success: false, error: "Erro ao registrar bug" }, { status: 500 });
  }
}
