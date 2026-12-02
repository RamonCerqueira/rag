import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { JournalEntrySchema } from "@/schemas/rag.schema";
import { requireAuthContext } from "@/lib/auth";
import { parseDateOnly, serializeJournalEntry } from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const entries = await prisma.journalEntry.findMany({
      where: { organizationId: auth.ctx.organization.id, userId: auth.ctx.user.id },
      orderBy: { date: "desc" },
    });
    const data = entries.map(serializeJournalEntry);
    return NextResponse.json({ success: true, data, total: data.length });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar diário";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const userId = auth.ctx.user.id;
    const body = await req.json();
    const validated = JournalEntrySchema.parse(body);

    const dateOnly = validated.date.split("T")[0];
    const startOfDay = new Date(`${dateOnly}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateOnly}T23:59:59.999Z`);
    const targetDate = parseDateOnly(dateOnly) ?? new Date();

    const existing = await prisma.journalEntry.findFirst({
      where: {
        organizationId: orgId,
        userId,
        date: { gte: startOfDay, lte: endOfDay },
      },
    });

    if (existing) {
      const updated = await prisma.journalEntry.update({
        where: { id: existing.id },
        data: {
          happenings: validated.happenings ?? existing.happenings,
          learnings: validated.learnings ?? existing.learnings,
          decisions: validated.decisions ?? existing.decisions,
          achievements: validated.achievements ?? existing.achievements,
          issues: validated.issues ?? existing.issues,
          timeCodingMin: validated.timeCodingMin,
          timeDesignMin: validated.timeDesignMin,
          timeStudyMin: validated.timeStudyMin,
          timeMeetingMin: validated.timeMeetingMin,
          notes: validated.notes ?? existing.notes,
        },
      });
      return NextResponse.json({ success: true, data: serializeJournalEntry(updated) });
    }

    const created = await prisma.journalEntry.create({
      data: {
        date: targetDate,
        happenings: validated.happenings || "",
        learnings: validated.learnings || "",
        decisions: validated.decisions || "",
        achievements: validated.achievements || "",
        issues: validated.issues || "",
        timeCodingMin: validated.timeCodingMin,
        timeDesignMin: validated.timeDesignMin,
        timeStudyMin: validated.timeStudyMin,
        timeMeetingMin: validated.timeMeetingMin,
        notes: validated.notes || "",
        organizationId: orgId,
        userId,
      },
    });

    return NextResponse.json({ success: true, data: serializeJournalEntry(created) }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao salvar diário";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
