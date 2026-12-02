import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { canManageOrg, requireAuthContext } from "@/lib/auth";
import { parseDateOnly } from "@/lib/server-user";
import {
  seedTasks as demoTasks,
  seedProjects as demoProjects,
  seedEvents as demoEvents,
  seedIdeas as demoIdeas,
  seedFocusSessions as demoFocus,
  seedJournalEntries as demoJournal,
  seedNotifications as demoNotifications,
} from "@/services/demoSeedData";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  if (!canManageOrg(auth.ctx.membership.role)) {
    return NextResponse.json(
      { success: false, error: "Apenas Owner ou Admin pode executar ações administrativas." },
      { status: 403 }
    );
  }

  try {
    const orgId = auth.ctx.organization.id;
    const userId = auth.ctx.user.id;
    const body = await req.json();
    const action = body?.action;

    if (action === "clear") {
      await prisma.$transaction([
        prisma.focusSession.deleteMany({ where: { organizationId: orgId } }),
        prisma.checklistItem.deleteMany({ where: { task: { organizationId: orgId } } }),
        prisma.taskComment.deleteMany({ where: { task: { organizationId: orgId } } }),
        prisma.task.deleteMany({ where: { organizationId: orgId } }),
        prisma.event.deleteMany({ where: { organizationId: orgId } }),
        prisma.milestone.deleteMany({ where: { project: { organizationId: orgId } } }),
        prisma.project.deleteMany({ where: { organizationId: orgId } }),
        prisma.idea.deleteMany({ where: { organizationId: orgId } }),
        prisma.journalEntry.deleteMany({ where: { organizationId: orgId } }),
        prisma.notification.deleteMany({ where: { organizationId: orgId } }),
      ]);
      return NextResponse.json({ success: true, message: "Workspace zerado com sucesso" });
    }

    if (action === "seed-demo") {
      const prefix = `${orgId.slice(0, 8)}-`;
      await prisma.$transaction(async (tx) => {
        await tx.focusSession.deleteMany({ where: { organizationId: orgId } });
        await tx.checklistItem.deleteMany({ where: { task: { organizationId: orgId } } });
        await tx.taskComment.deleteMany({ where: { task: { organizationId: orgId } } });
        await tx.task.deleteMany({ where: { organizationId: orgId } });
        await tx.event.deleteMany({ where: { organizationId: orgId } });
        await tx.milestone.deleteMany({ where: { project: { organizationId: orgId } } });
        await tx.project.deleteMany({ where: { organizationId: orgId } });
        await tx.idea.deleteMany({ where: { organizationId: orgId } });
        await tx.journalEntry.deleteMany({ where: { organizationId: orgId } });
        await tx.notification.deleteMany({ where: { organizationId: orgId } });

        const projectIdMap = new Map<string, string>();
        for (const p of demoProjects) {
          const newId = `${prefix}${p.id}`;
          projectIdMap.set(p.id, newId);
          await tx.project.create({
            data: {
              id: newId,
              name: p.name,
              description: p.description || "",
              status: p.status,
              priority: p.priority,
              progress: p.progress,
              startDate: parseDateOnly(p.startDate),
              dueDate: parseDateOnly(p.dueDate),
              technologies: p.technologies,
              tags: p.tags,
              color: p.color,
              websiteUrl: p.websiteUrl || null,
              githubUrl: p.githubUrl || null,
              hourlyRate: auth.ctx.organization.defaultHourlyRate,
              organizationId: orgId,
              userId,
              milestones: p.milestones?.length
                ? {
                    create: p.milestones.map((m) => ({
                      title: m.title,
                      dueDate: parseDateOnly(m.dueDate),
                      isCompleted: m.isCompleted,
                    })),
                  }
                : undefined,
            },
          });
        }

        const taskIdMap = new Map<string, string>();
        for (const t of demoTasks) {
          const newId = `${prefix}${t.id}`;
          taskIdMap.set(t.id, newId);
          await tx.task.create({
            data: {
              id: newId,
              title: t.title,
              description: t.description || "",
              status: t.status,
              priority: t.priority,
              dueDate: parseDateOnly(t.dueDate),
              dueTime: t.dueTime || null,
              estimatedMin: t.estimatedMin ?? 30,
              spentMin: t.spentMin ?? 0,
              billable: true,
              tags: t.tags,
              notes: t.notes || "",
              projectId: t.projectId ? projectIdMap.get(t.projectId) ?? null : null,
              organizationId: orgId,
              userId,
              assigneeId: userId,
              checklist: t.checklist?.length
                ? {
                    create: t.checklist.map((c, idx) => ({
                      title: c.title,
                      isCompleted: c.isCompleted,
                      order: c.order ?? idx,
                    })),
                  }
                : undefined,
            },
          });
        }

        for (const e of demoEvents) {
          const startDate = parseDateOnly(e.startDate) ?? new Date();
          const endDate = parseDateOnly(e.endDate) ?? startDate;
          await tx.event.create({
            data: {
              id: `${prefix}${e.id}`,
              title: e.title,
              description: e.description || null,
              type: e.type,
              startDate,
              endDate,
              startTime: e.startTime,
              endTime: e.endTime,
              location: e.location || null,
              link: e.link || null,
              participants: e.participants ?? [],
              checklist: e.checklist ? JSON.parse(JSON.stringify(e.checklist)) : [],
              notes: e.notes || "",
              isDone: e.isDone,
              projectId: e.projectId ? projectIdMap.get(e.projectId) ?? null : null,
              organizationId: orgId,
              userId,
            },
          });
        }

        for (const i of demoIdeas) {
          await tx.idea.create({
            data: {
              id: `${prefix}${i.id}`,
              title: i.title,
              description: i.description || null,
              problem: i.problem || null,
              solution: i.solution || null,
              targetAudience: i.targetAudience || null,
              potential: i.potential,
              priority: i.priority,
              status: i.status,
              notes: i.notes || null,
              tags: i.tags,
              organizationId: orgId,
              userId,
            },
          });
        }

        for (const f of demoFocus) {
          await tx.focusSession.create({
            data: {
              id: `${prefix}${f.id}`,
              title: f.title,
              durationMin: f.durationMin,
              startedAt: new Date(f.startedAt),
              endedAt: f.endedAt ? new Date(f.endedAt) : null,
              presetType: f.presetType,
              isCompleted: f.isCompleted,
              billable: true,
              hourlyRate: auth.ctx.organization.defaultHourlyRate,
              notes: f.notes || null,
              projectId: f.projectId ? projectIdMap.get(f.projectId) ?? null : null,
              taskId: f.taskId ? taskIdMap.get(f.taskId) ?? null : null,
              organizationId: orgId,
              userId,
            },
          });
        }

        for (const j of demoJournal) {
          await tx.journalEntry.create({
            data: {
              id: `${prefix}${j.id}`,
              date: parseDateOnly(j.date) ?? new Date(),
              happenings: j.happenings || "",
              learnings: j.learnings || "",
              decisions: j.decisions || "",
              achievements: j.achievements || "",
              issues: j.issues || "",
              timeCodingMin: j.timeCodingMin,
              timeDesignMin: j.timeDesignMin,
              timeStudyMin: j.timeStudyMin,
              timeMeetingMin: j.timeMeetingMin,
              notes: j.notes || "",
              organizationId: orgId,
              userId,
            },
          });
        }

        for (const n of demoNotifications) {
          await tx.notification.create({
            data: {
              id: `${prefix}${n.id}`,
              title: n.title,
              message: n.message,
              type: n.type,
              isRead: n.isRead,
              link: n.link || null,
              organizationId: orgId,
              userId,
            },
          });
        }
      });

      return NextResponse.json({ success: true, message: "Dados de exemplo gravados na empresa" });
    }

    return NextResponse.json({ success: false, error: "Ação inválida" }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro na operação administrativa";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
