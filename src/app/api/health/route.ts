import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [tasks, projects, events, ideas, focusSessions, journalEntries] = await Promise.all([
      prisma.task.count(),
      prisma.project.count(),
      prisma.event.count(),
      prisma.idea.count(),
      prisma.focusSession.count(),
      prisma.journalEntry.count(),
    ]);

    return NextResponse.json({
      success: true,
      connected: true,
      latencyMs: Date.now() - startedAt,
      counts: { tasks, projects, events, ideas, focusSessions, journalEntries },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao conectar no PostgreSQL";
    return NextResponse.json(
      {
        success: false,
        connected: false,
        latencyMs: Date.now() - startedAt,
        error: message,
      },
      { status: 503 }
    );
  }
}
