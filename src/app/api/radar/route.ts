import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import {
  serializeTask,
  serializeProject,
  serializeEvent,
  serializeIdea,
  buildRadarFromData,
} from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const orgId = auth.ctx.organization.id;
    const [rawTasks, rawProjects, rawEvents, rawIdeas] = await Promise.all([
      prisma.task.findMany({ where: { organizationId: orgId }, include: { checklist: true } }),
      prisma.project.findMany({ where: { organizationId: orgId }, include: { milestones: true } }),
      prisma.event.findMany({ where: { organizationId: orgId } }),
      prisma.idea.findMany({ where: { organizationId: orgId } }),
    ]);

    const tasks = rawTasks.map(serializeTask);
    const projects = rawProjects.map((p) =>
      serializeProject(
        p,
        rawTasks.filter((t) => t.projectId === p.id)
      )
    );
    const events = rawEvents.map(serializeEvent);
    const ideas = rawIdeas.map(serializeIdea);
    const data = buildRadarFromData(tasks, projects, events, ideas);

    return NextResponse.json({
      success: true,
      data,
      summary: {
        attention: data.filter((r) => r.category === "ATENCAO").length,
        opportunities: data.filter((r) => r.category === "OPORTUNIDADE").length,
        pending: data.filter((r) => r.category === "PENDENCIA").length,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao carregar radar";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
