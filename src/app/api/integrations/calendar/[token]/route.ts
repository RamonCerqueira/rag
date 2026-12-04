import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { formatDateOnly } from "@/lib/server-user";

export const dynamic = "force-dynamic";

function escapeICS(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toICSDateTime(dateStr: string, timeStr?: string | null): string {
  const cleanDate = dateStr.replace(/-/g, "");
  if (!timeStr || !timeStr.includes(":")) {
    return `${cleanDate}T090000`;
  }
  const [h, m] = timeStr.split(":");
  return `${cleanDate}T${h.padStart(2, "0")}${m.padStart(2, "0")}00`;
}

/**
 * Feed iCalendar (.ics) RFC 5545 em tempo real para assinar no Google Calendar, Apple Calendar ou Outlook.
 */
export async function GET(
  _req: Request,
  { params }: { params: { token: string } }
) {
  try {
    const cleanToken = params.token.replace(/\.ics$/i, "");
    const integration = await prisma.organizationIntegration.findUnique({
      where: { calendarFeedToken: cleanToken },
      include: { organization: { select: { id: true, name: true } } },
    });

    if (!integration || !integration.calendarEnabled) {
      return new NextResponse("Feed de calendário não encontrado ou desativado.", { status: 404 });
    }

    const [events, tasks] = await Promise.all([
      prisma.event.findMany({
        where: { organizationId: integration.organizationId },
        orderBy: { startDate: "asc" },
      }),
      prisma.task.findMany({
        where: {
          organizationId: integration.organizationId,
          dueDate: { not: null },
          status: { notIn: ["CONCLUIDO", "ARQUIVADO"] },
        },
        orderBy: { dueDate: "asc" },
      }),
    ]);

    const lines: string[] = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//R.A.G. Workspace//Agenda Sync//PT-BR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      `X-WR-CALNAME:${escapeICS(`R.A.G. — ${integration.organization.name}`)}`,
      "X-WR-TIMEZONE:America/Sao_Paulo",
    ];

    for (const ev of events) {
      const sDate = formatDateOnly(ev.startDate)!;
      const eDate = formatDateOnly(ev.endDate) || sDate;
      lines.push(
        "BEGIN:VEVENT",
        `UID:event-${ev.id}@rag.genioplay.com.br`,
        `DTSTART;TZID=America/Sao_Paulo:${toICSDateTime(sDate, ev.startTime)}`,
        `DTEND;TZID=America/Sao_Paulo:${toICSDateTime(eDate, ev.endTime)}`,
        `SUMMARY:${escapeICS(ev.title)}`,
        `DESCRIPTION:${escapeICS(ev.description || ev.notes || `Tipo: ${ev.type}`)}`,
        ev.location ? `LOCATION:${escapeICS(ev.location)}` : "",
        ev.link ? `URL:${ev.link}` : "",
        "END:VEVENT"
      );
    }

    for (const t of tasks) {
      const dStr = formatDateOnly(t.dueDate);
      if (!dStr) continue;
      lines.push(
        "BEGIN:VEVENT",
        `UID:task-${t.id}@rag.genioplay.com.br`,
        `DTSTART;TZID=America/Sao_Paulo:${toICSDateTime(dStr, t.dueTime || "10:00")}`,
        `DTEND;TZID=America/Sao_Paulo:${toICSDateTime(dStr, t.dueTime || "11:00")}`,
        `SUMMARY:${escapeICS(`[Task · ${t.priority}] ${t.title}`)}`,
        `DESCRIPTION:${escapeICS(t.description || `Status: ${t.status}`)}`,
        "END:VEVENT"
      );
    }

    lines.push("END:VCALENDAR");

    const icsBody = lines.filter(Boolean).join("\r\n");

    return new NextResponse(icsBody, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `inline; filename="rag-agenda.ics"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao gerar calendário ICS";
    return new NextResponse(message, { status: 500 });
  }
}
