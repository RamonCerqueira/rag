import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";
import {
  serializeTask,
  serializeProject,
  serializeEvent,
  serializeIdea,
  serializeFocusSession,
  serializeJournalEntry,
  serializeNotification,
  serializeBugRecord,
  buildRadarFromData,
} from "@/lib/server-user";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  // Sessão local sem banco: retorna erro 503 leve para o frontend manter o cache local + workspace Ramon Studio
  if (auth.ctx.sessionId === "local-session") {
    return NextResponse.json(
      {
        success: false,
        mode: "local",
        error: "Operando em sessão local (Ramon Studio) sem PostgreSQL conectado",
      },
      { status: 503 }
    );
  }

  try {
    const orgId = auth.ctx.organization.id;
    const userId = auth.ctx.user.id;

    const [
      rawTasks,
      rawProjects,
      rawEvents,
      rawIdeas,
      rawFocus,
      rawJournal,
      rawNotifs,
      rawMembers,
      rawTeams,
      rawBugs,
    ] = await Promise.all([
      prisma.task.findMany({
        where: { organizationId: orgId },
        include: {
          checklist: true,
          assignee: { select: { id: true, name: true } },
          comments: {
            include: { author: { select: { name: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.project.findMany({
        where: { organizationId: orgId },
        include: { milestones: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.event.findMany({
        where: { organizationId: orgId },
        orderBy: [{ startDate: "asc" }, { startTime: "asc" }],
      }),
      prisma.idea.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.focusSession.findMany({
        where: { organizationId: orgId },
        include: { user: { select: { name: true } } },
        orderBy: { startedAt: "desc" },
      }),
      prisma.journalEntry.findMany({
        where: { organizationId: orgId, userId },
        orderBy: { date: "desc" },
      }),
      prisma.notification.findMany({
        where: { organizationId: orgId, userId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.organizationMember.findMany({
        where: { organizationId: orgId },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          teams: { select: { teamId: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.team.findMany({
        where: { organizationId: orgId },
        include: {
          members: { select: { memberId: true } },
          _count: { select: { projects: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.bugRecord.findMany({
        where: { organizationId: orgId },
        include: {
          project: { select: { name: true } },
          reportedBy: { select: { name: true } },
          resolvedBy: { select: { name: true } },
        },
        orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      }),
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
    const focusSessions = rawFocus.map(serializeFocusSession);
    const journalEntries = rawJournal.map(serializeJournalEntry);
    const notifications = rawNotifs.map(serializeNotification);
    const bugs = rawBugs.map(serializeBugRecord);
    const radarItems = buildRadarFromData(tasks, projects, events, ideas);

    return NextResponse.json({
      success: true,
      data: {
        user: auth.ctx.user,
        organization: auth.ctx.organization,
        organizations: auth.ctx.organizations,
        myRole: auth.ctx.membership.role,
        members: rawMembers.map((m) => ({
          id: m.id,
          userId: m.user.id,
          name: m.user.name,
          email: m.user.email,
          avatarUrl: m.user.avatarUrl ?? undefined,
          role: m.role,
          hourlyRate: m.hourlyRate ?? undefined,
          teamIds: m.teams.map((t) => t.teamId),
          joinedAt: m.createdAt.toISOString(),
        })),
        teams: rawTeams.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description ?? undefined,
          color: t.color,
          memberIds: t.members.map((m) => m.memberId),
          projectsCount: t._count.projects,
        })),
        tasks,
        projects,
        events,
        ideas,
        focusSessions,
        journalEntries,
        notifications,
        bugs,
        radarItems,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao carregar dados do PostgreSQL";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
