import {
  Task,
  Project,
  Event,
  Idea,
  FocusSession,
  JournalEntry,
  RadarItem,
  NotificationItem,
  ChecklistItem,
  BugRecord,
} from "@/types/rag.types";

/**
 * Converte string YYYY-MM-DD em Date (meio-dia UTC para evitar deslocamento de fuso).
 */
export function parseDateOnly(dateStr?: string | null): Date | undefined {
  if (!dateStr || !dateStr.trim()) return undefined;
  const clean = dateStr.trim().split("T")[0];
  const parsed = new Date(`${clean}T12:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

/**
 * Formata Date do Prisma para YYYY-MM-DD.
 */
export function formatDateOnly(date?: Date | null): string | undefined {
  if (!date) return undefined;
  return date.toISOString().split("T")[0];
}

export function serializeTask(t: {
  id: string;
  title: string;
  description: string | null;
  status: Task["status"];
  priority: Task["priority"];
  dueDate: Date | null;
  dueTime: string | null;
  estimatedMin: number | null;
  spentMin: number | null;
  billable?: boolean;
  sprintName?: string | null;
  tags: string[];
  notes: string | null;
  projectId: string | null;
  assigneeId?: string | null;
  assignee?: { id: string; name: string } | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  checklist?: {
    id: string;
    title: string;
    isCompleted: boolean;
    order: number;
  }[];
  comments?: {
    id: string;
    content: string;
    authorId: string;
    author?: { name: string };
    createdAt: Date;
  }[];
}): Task {
  return {
    id: t.id,
    title: t.title,
    description: t.description ?? "",
    status: t.status,
    priority: t.priority,
    dueDate: formatDateOnly(t.dueDate),
    dueTime: t.dueTime ?? undefined,
    estimatedMin: t.estimatedMin ?? 30,
    spentMin: t.spentMin ?? 0,
    billable: t.billable ?? true,
    sprintName: t.sprintName ?? undefined,
    tags: t.tags ?? [],
    notes: t.notes ?? "",
    projectId: t.projectId ?? undefined,
    assigneeId: t.assigneeId ?? undefined,
    assigneeName: t.assignee?.name ?? undefined,
    checklist: (t.checklist ?? [])
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        id: c.id,
        title: c.title,
        isCompleted: c.isCompleted,
        order: c.order,
      })),
    comments: (t.comments ?? []).map((cm) => ({
      id: cm.id,
      content: cm.content,
      authorId: cm.authorId,
      authorName: cm.author?.name ?? "Membro",
      createdAt: cm.createdAt.toISOString(),
    })),
    completedAt: t.completedAt?.toISOString(),
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

export function serializeProject(
  p: {
    id: string;
    name: string;
    description: string | null;
    status: Project["status"];
    priority: Project["priority"];
    progress: number;
    startDate: Date | null;
    dueDate: Date | null;
    technologies: string[];
    tags: string[];
    color: string | null;
    websiteUrl: string | null;
    githubUrl: string | null;
    clientName?: string | null;
    hourlyRate?: number | null;
    budgetHours?: number | null;
    teamId?: string | null;
    isPublicPortal?: boolean;
    publicToken?: string | null;
    createdAt: Date;
    updatedAt: Date;
    milestones?: {
      id: string;
      title: string;
      dueDate: Date | null;
      isCompleted: boolean;
      completedAt: Date | null;
    }[];
  },
  projectTasks: { status: string; dueDate: Date | null }[] = []
): Project {
  const todayStr = new Date().toISOString().split("T")[0];
  const total = projectTasks.length;
  const completed = projectTasks.filter((t) => t.status === "CONCLUIDO").length;
  const inProgress = projectTasks.filter((t) => t.status === "EM_ANDAMENTO").length;
  const delayed = projectTasks.filter((t) => {
    if (!t.dueDate || t.status === "CONCLUIDO" || t.status === "ARQUIVADO") return false;
    return formatDateOnly(t.dueDate)! < todayStr;
  }).length;

  const progress = total > 0 ? Math.round((completed / total) * 100) : p.progress;

  return {
    id: p.id,
    name: p.name,
    description: p.description ?? "",
    status: p.status,
    priority: p.priority,
    progress,
    startDate: formatDateOnly(p.startDate),
    dueDate: formatDateOnly(p.dueDate),
    technologies: p.technologies ?? [],
    tags: p.tags ?? [],
    color: p.color ?? "#6366f1",
    websiteUrl: p.websiteUrl ?? undefined,
    githubUrl: p.githubUrl ?? undefined,
    clientName: p.clientName ?? undefined,
    hourlyRate: p.hourlyRate ?? undefined,
    budgetHours: p.budgetHours ?? undefined,
    teamId: p.teamId ?? undefined,
    isPublicPortal: p.isPublicPortal ?? false,
    publicToken: p.publicToken ?? undefined,
    milestones: (p.milestones ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      dueDate: formatDateOnly(m.dueDate),
      isCompleted: m.isCompleted,
      completedAt: m.completedAt?.toISOString(),
    })),
    tasksCount: { total, completed, inProgress, delayed },
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function serializeEvent(e: {
  id: string;
  title: string;
  description: string | null;
  type: Event["type"];
  startDate: Date;
  endDate: Date;
  startTime: string;
  endTime: string;
  location: string | null;
  link: string | null;
  projectId: string | null;
  participants: string[];
  checklist: unknown;
  notes: string | null;
  isDone: boolean;
  createdAt: Date;
}): Event {
  return {
    id: e.id,
    title: e.title,
    description: e.description ?? undefined,
    type: e.type,
    startDate: formatDateOnly(e.startDate)!,
    endDate: formatDateOnly(e.endDate)!,
    startTime: e.startTime,
    endTime: e.endTime,
    location: e.location ?? undefined,
    link: e.link ?? undefined,
    projectId: e.projectId ?? undefined,
    participants: e.participants ?? [],
    checklist: Array.isArray(e.checklist) ? (e.checklist as ChecklistItem[]) : [],
    notes: e.notes ?? "",
    isDone: e.isDone,
    createdAt: e.createdAt.toISOString(),
  };
}

export function serializeIdea(i: {
  id: string;
  title: string;
  description: string | null;
  problem: string | null;
  solution: string | null;
  targetAudience: string | null;
  potential: number;
  priority: Idea["priority"];
  status: Idea["status"];
  notes: string | null;
  tags: string[];
  createdAt: Date;
}): Idea {
  return {
    id: i.id,
    title: i.title,
    description: i.description ?? undefined,
    problem: i.problem ?? undefined,
    solution: i.solution ?? undefined,
    targetAudience: i.targetAudience ?? undefined,
    potential: i.potential,
    priority: i.priority,
    status: i.status,
    notes: i.notes ?? undefined,
    tags: i.tags ?? [],
    createdAt: i.createdAt.toISOString(),
  };
}

export function serializeFocusSession(f: {
  id: string;
  title: string;
  durationMin: number;
  startedAt: Date;
  endedAt: Date | null;
  presetType: string;
  isCompleted: boolean;
  billable?: boolean;
  hourlyRate?: number | null;
  notes: string | null;
  projectId: string | null;
  taskId: string | null;
  userId?: string;
  user?: { name: string } | null;
}): FocusSession {
  const preset =
    f.presetType === "deep_work" || f.presetType === "custom" ? f.presetType : "pomodoro";
  return {
    id: f.id,
    title: f.title,
    durationMin: f.durationMin,
    startedAt: f.startedAt.toISOString(),
    endedAt: f.endedAt?.toISOString(),
    presetType: preset,
    isCompleted: f.isCompleted,
    billable: f.billable ?? true,
    hourlyRate: f.hourlyRate ?? undefined,
    notes: f.notes ?? undefined,
    projectId: f.projectId ?? undefined,
    taskId: f.taskId ?? undefined,
    userId: f.userId,
    userName: f.user?.name ?? undefined,
  };
}

export function serializeJournalEntry(j: {
  id: string;
  date: Date;
  happenings: string | null;
  learnings: string | null;
  decisions: string | null;
  achievements: string | null;
  issues: string | null;
  timeCodingMin: number;
  timeDesignMin: number;
  timeStudyMin: number;
  timeMeetingMin: number;
  notes: string | null;
  createdAt: Date;
}): JournalEntry {
  return {
    id: j.id,
    date: formatDateOnly(j.date)!,
    happenings: j.happenings ?? "",
    learnings: j.learnings ?? "",
    decisions: j.decisions ?? "",
    achievements: j.achievements ?? "",
    issues: j.issues ?? "",
    timeCodingMin: j.timeCodingMin,
    timeDesignMin: j.timeDesignMin,
    timeStudyMin: j.timeStudyMin,
    timeMeetingMin: j.timeMeetingMin,
    notes: j.notes ?? "",
    createdAt: j.createdAt.toISOString(),
  };
}

export function serializeNotification(n: {
  id: string;
  title: string;
  message: string;
  type: NotificationItem["type"];
  isRead: boolean;
  link: string | null;
  createdAt: Date;
}): NotificationItem {
  return {
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    isRead: n.isRead,
    link: n.link ?? undefined,
    createdAt: n.createdAt.toISOString(),
  };
}

export function serializeBugRecord(b: {
  id: string;
  title: string;
  status: BugRecord["status"];
  severity: BugRecord["severity"];
  environment: BugRecord["environment"];
  errorSnippet: string | null;
  rootCause: string | null;
  solution: string | null;
  prevention: string | null;
  tags: string[];
  commitOrPrUrl: string | null;
  occurrences: number;
  lastOccurredAt: Date;
  resolvedAt: Date | null;
  projectId: string | null;
  project?: { name: string } | null;
  reportedById: string;
  reportedBy?: { name: string } | null;
  resolvedById: string | null;
  resolvedBy?: { name: string } | null;
  createdAt: Date;
  updatedAt: Date;
}): BugRecord {
  return {
    id: b.id,
    title: b.title,
    status: b.status,
    severity: b.severity,
    environment: b.environment,
    errorSnippet: b.errorSnippet ?? undefined,
    rootCause: b.rootCause ?? undefined,
    solution: b.solution ?? undefined,
    prevention: b.prevention ?? undefined,
    tags: b.tags ?? [],
    commitOrPrUrl: b.commitOrPrUrl ?? undefined,
    occurrences: b.occurrences,
    lastOccurredAt: b.lastOccurredAt.toISOString(),
    resolvedAt: b.resolvedAt?.toISOString(),
    projectId: b.projectId ?? undefined,
    projectName: b.project?.name ?? undefined,
    reportedById: b.reportedById,
    reportedByName: b.reportedBy?.name ?? undefined,
    resolvedById: b.resolvedById ?? undefined,
    resolvedByName: b.resolvedBy?.name ?? undefined,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

export function buildRadarFromData(
  tasks: Task[],
  projects: Project[],
  events: Event[],
  ideas: Idea[]
): RadarItem[] {
  const todayStr = new Date().toISOString().split("T")[0];
  const items: RadarItem[] = [];

  const delayed = tasks.filter(
    (t) => t.dueDate && t.dueDate < todayStr && t.status !== "CONCLUIDO" && t.status !== "ARQUIVADO"
  );
  for (const t of delayed.slice(0, 4)) {
    items.push({
      id: `radar-delayed-${t.id}`,
      title: `Task atrasada: ${t.title}`,
      description: `Prazo era ${t.dueDate}. Prioridade ${t.priority} aguardando destravamento.`,
      category: "ATENCAO",
      urgency: t.priority === "URGENTE" ? "critica" : "alta",
      actionLabel: "Destravar task",
      actionUrl: "/tarefas",
      relatedType: "task",
      relatedId: t.id,
      createdAt: t.updatedAt,
    });
  }

  const urgentToday = tasks.filter(
    (t) =>
      t.priority === "URGENTE" &&
      t.status !== "CONCLUIDO" &&
      t.status !== "ARQUIVADO" &&
      (!t.dueDate || t.dueDate >= todayStr)
  );
  for (const t of urgentToday.slice(0, 3)) {
    items.push({
      id: `radar-urgent-${t.id}`,
      title: `Prioridade máxima: ${t.title}`,
      description: t.description || "Task marcada como urgente no backlog.",
      category: "PENDENCIA",
      urgency: "critica",
      actionLabel: "Abrir em Tarefas",
      actionUrl: "/tarefas",
      relatedType: "task",
      relatedId: t.id,
      createdAt: t.updatedAt,
    });
  }

  const todayEvents = events.filter((e) => e.startDate === todayStr && !e.isDone);
  for (const e of todayEvents.slice(0, 2)) {
    items.push({
      id: `radar-event-${e.id}`,
      title: `Agenda hoje (${e.startTime}): ${e.title}`,
      description: e.description || `Compromisso das ${e.startTime} às ${e.endTime}.`,
      category: "PENDENCIA",
      urgency: "media",
      actionLabel: "Ver na Agenda",
      actionUrl: "/agenda",
      relatedType: "event",
      relatedId: e.id,
      createdAt: e.createdAt,
    });
  }

  const hotIdeas = ideas.filter(
    (i) => i.potential >= 4 && i.status !== "PROJETO" && i.status !== "ARQUIVADA"
  );
  for (const i of hotIdeas.slice(0, 3)) {
    items.push({
      id: `radar-idea-${i.id}`,
      title: `Oportunidade no Lab: ${i.title}`,
      description: i.solution || i.problem || `Ideia potencial ${i.potential}/5 pronta para MVP.`,
      category: "OPORTUNIDADE",
      urgency: i.potential === 5 ? "alta" : "media",
      actionLabel: "Explorar no Lab",
      actionUrl: "/ideias",
      relatedType: "idea",
      relatedId: i.id,
      createdAt: i.createdAt,
    });
  }

  const pausedProjects = projects.filter((p) => p.status === "EM_ESPERA");
  for (const p of pausedProjects.slice(0, 2)) {
    items.push({
      id: `radar-proj-${p.id}`,
      title: `Projeto em espera: ${p.name}`,
      description: p.description || "Projeto pausado — avalie retomar ou arquivar.",
      category: "ATENCAO",
      urgency: "baixa",
      actionLabel: "Abrir projeto",
      actionUrl: `/projetos/${p.id}`,
      relatedType: "project",
      relatedId: p.id,
      createdAt: p.updatedAt,
    });
  }

  return items;
}
