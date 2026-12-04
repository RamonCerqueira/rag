"use client";

import {
  Task,
  Project,
  Event,
  Idea,
  FocusSession,
  JournalEntry,
  RadarItem,
  NotificationItem,
  TaskStatus,
  User,
  OrganizationSummary,
  MemberItem,
  TeamItem,
  TaskComment,
  BugRecord,
} from "@/types/rag.types";
import {
  seedTasks,
  seedProjects,
  seedEvents,
  seedIdeas,
  seedFocusSessions,
  seedJournalEntries,
  seedRadarItems,
  seedNotifications,
  seedUser,
} from "@/services/seedData";
import {
  seedTasks as demoTasks,
  seedProjects as demoProjects,
  seedEvents as demoEvents,
  seedIdeas as demoIdeas,
  seedFocusSessions as demoFocus,
  seedJournalEntries as demoJournal,
  seedRadarItems as demoRadar,
  seedNotifications as demoNotifications,
} from "@/services/demoSeedData";
import { getLocalDateStr } from "@/lib/utils";
import { emitToast } from "@/components/ui/ToastContainer";

const STORAGE_KEYS = {
  USER: "rag_user_v2",
  ORG: "rag_org_v2",
  ORGS: "rag_orgs_v2",
  MEMBERS: "rag_members_v2",
  TEAMS: "rag_teams_v2",
  TASKS: "rag_tasks_v2",
  PROJECTS: "rag_projects_v2",
  EVENTS: "rag_events_v2",
  IDEAS: "rag_ideas_v2",
  FOCUS: "rag_focus_v2",
  JOURNAL: "rag_journal_v2",
  RADAR: "rag_radar_v2",
  NOTIFICATIONS: "rag_notifications_v2",
  BUGS: "rag_bugs_v2",
};

export type SyncStatus = "connecting" | "online" | "offline";

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
}

let syncState: SyncState = {
  status: "connecting",
  lastSyncedAt: null,
  error: null,
};

let hasHydrated = false;

type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => l());
}

export function subscribeToStore(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getStored<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const item = window.localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch (err) {
    console.warn(`Erro ao ler ${key} do cache local`, err);
    return fallback;
  }
}

function setStored<T>(key: string, value: T, silent = false): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (!silent) notify();
  } catch (err) {
    console.error(`Erro ao salvar ${key} no cache local`, err);
  }
}

async function apiRequest<T = unknown>(
  url: string,
  options?: RequestInit
): Promise<{ ok: boolean; data?: T; error?: string }> {
  if (typeof window === "undefined") return { ok: false, error: "SSR" };
  try {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      return { ok: false, error: json.error || `HTTP ${res.status}` };
    }
    syncState = {
      status: "online",
      lastSyncedAt: new Date().toISOString(),
      error: null,
    };
    return { ok: true, data: json.data as T };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Sem conexão com a API";
    syncState = {
      status: "offline",
      lastSyncedAt: syncState.lastSyncedAt,
      error: message,
    };
    notify();
    return { ok: false, error: message };
  }
}

export const RAGStore = {
  getSyncState(): SyncState {
    return syncState;
  },

  /**
   * Hidrata todo o cache local com os dados reais do PostgreSQL via /api/bootstrap.
   */
  async hydrateFromServer(force = false): Promise<boolean> {
    if (typeof window === "undefined") return false;
    if (hasHydrated && !force) return syncState.status === "online";

    syncState = { ...syncState, status: "connecting" };
    notify();

    const res = await apiRequest<{
      user: User;
      organization?: OrganizationSummary;
      organizations?: OrganizationSummary[];
      members?: MemberItem[];
      teams?: TeamItem[];
      tasks: Task[];
      projects: Project[];
      events: Event[];
      ideas: Idea[];
      focusSessions: FocusSession[];
      journalEntries: JournalEntry[];
      notifications: NotificationItem[];
      bugs?: BugRecord[];
      radarItems: RadarItem[];
    }>("/api/bootstrap");

    if (res.ok && res.data) {
      hasHydrated = true;
      setStored(STORAGE_KEYS.USER, res.data.user, true);
      if (res.data.organization) setStored(STORAGE_KEYS.ORG, res.data.organization, true);
      if (res.data.organizations) setStored(STORAGE_KEYS.ORGS, res.data.organizations, true);
      if (res.data.members) setStored(STORAGE_KEYS.MEMBERS, res.data.members, true);
      if (res.data.teams) setStored(STORAGE_KEYS.TEAMS, res.data.teams, true);
      setStored(STORAGE_KEYS.TASKS, res.data.tasks, true);
      setStored(STORAGE_KEYS.PROJECTS, res.data.projects, true);
      setStored(STORAGE_KEYS.EVENTS, res.data.events, true);
      setStored(STORAGE_KEYS.IDEAS, res.data.ideas, true);
      setStored(STORAGE_KEYS.FOCUS, res.data.focusSessions, true);
      setStored(STORAGE_KEYS.JOURNAL, res.data.journalEntries, true);
      setStored(STORAGE_KEYS.NOTIFICATIONS, res.data.notifications, true);
      if (res.data.bugs) setStored(STORAGE_KEYS.BUGS, res.data.bugs, true);
      setStored(STORAGE_KEYS.RADAR, res.data.radarItems, true);
      syncState = {
        status: "online",
        lastSyncedAt: new Date().toISOString(),
        error: null,
      };
      notify();
      return true;
    }

    syncState = {
      status: "offline",
      lastSyncedAt: syncState.lastSyncedAt,
      error: res.error || "PostgreSQL indisponível — operando em cache local",
    };
    notify();
    return false;
  },

  getUser(): User {
    return getStored<User>(STORAGE_KEYS.USER, seedUser);
  },

  getOrganization(): OrganizationSummary | null {
    return getStored<OrganizationSummary | null>(STORAGE_KEYS.ORG, {
      id: "org-ramon-1",
      name: "Ramon Studio",
      slug: "ramon-studio",
      segment: "Software & Freela",
      maxSeats: 10,
      basePrice: 199.9,
      extraSeatPrice: 14.9,
      subscriptionStatus: "ACTIVE",
      defaultHourlyRate: 150,
      plan: "STUDIO",
      myRole: "OWNER",
      membersCount: 1,
    });
  },

  getOrganizations(): OrganizationSummary[] {
    const fallback = this.getOrganization();
    return getStored<OrganizationSummary[]>(STORAGE_KEYS.ORGS, fallback ? [fallback] : []);
  },

  getMembers(): MemberItem[] {
    return getStored<MemberItem[]>(STORAGE_KEYS.MEMBERS, []);
  },

  getTeams(): TeamItem[] {
    return getStored<TeamItem[]>(STORAGE_KEYS.TEAMS, []);
  },

  async switchOrganization(organizationId: string): Promise<boolean> {
    const res = await apiRequest("/api/organizations/switch", {
      method: "POST",
      body: JSON.stringify({ organizationId }),
    });
    if (res.ok) {
      return this.hydrateFromServer(true);
    }
    return false;
  },

  async addTaskComment(taskId: string, content: string): Promise<TaskComment | null> {
    const res = await apiRequest<TaskComment>(`/api/tasks/${encodeURIComponent(taskId)}/comments`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
    if (res.ok && res.data) {
      const tasks = this.getTasks();
      const idx = tasks.findIndex((t) => t.id === taskId);
      if (idx >= 0) {
        tasks[idx] = {
          ...tasks[idx],
          comments: [...(tasks[idx].comments || []), res.data],
        };
        setStored(STORAGE_KEYS.TASKS, tasks);
      }
      return res.data;
    }
    return null;
  },

  async logout(): Promise<void> {
    await apiRequest("/api/auth/logout", { method: "POST" });
    if (typeof window !== "undefined") {
      Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
    }
    hasHydrated = false;
  },

  // TASKS
  getTasks(): Task[] {
    return getStored<Task[]>(STORAGE_KEYS.TASKS, seedTasks);
  },

  getTaskById(id: string): Task | undefined {
    return this.getTasks().find((t) => t.id === id);
  },

  saveTask(task: Partial<Task> & { title: string }): Task {
    const tasks = this.getTasks();
    const now = new Date().toISOString();

    if (task.id) {
      const index = tasks.findIndex((t) => t.id === task.id);
      if (index >= 0) {
        const updated: Task = {
          ...tasks[index],
          ...task,
          updatedAt: now,
        };
        tasks[index] = updated;
        setStored(STORAGE_KEYS.TASKS, tasks);

        void apiRequest<Task>(`/api/tasks/${encodeURIComponent(updated.id)}`, {
          method: "PUT",
          body: JSON.stringify(updated),
        }).then((res) => {
          if (res.ok && res.data) {
            const current = this.getTasks();
            const idx = current.findIndex((t) => t.id === updated.id);
            if (idx >= 0) {
              current[idx] = res.data;
              setStored(STORAGE_KEYS.TASKS, current);
            }
          }
        });

        return updated;
      }
    }

    const newTask: Task = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: task.title,
      description: task.description || "",
      status: task.status || "A_FAZER",
      priority: task.priority || "NORMAL",
      dueDate: task.dueDate,
      dueTime: task.dueTime,
      estimatedMin: task.estimatedMin || 30,
      spentMin: task.spentMin || 0,
      tags: task.tags || [],
      notes: task.notes || "",
      projectId: task.projectId,
      checklist: task.checklist || [],
      createdAt: now,
      updatedAt: now,
    };

    tasks.unshift(newTask);
    setStored(STORAGE_KEYS.TASKS, tasks);
    emitToast(`Task "${newTask.title}" salva`);

    void apiRequest<Task>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(newTask),
    }).then((res) => {
      if (res.ok && res.data) {
        const current = this.getTasks();
        const idx = current.findIndex((t) => t.id === newTask.id);
        if (idx >= 0) {
          current[idx] = res.data;
          setStored(STORAGE_KEYS.TASKS, current);
        }
      }
    });

    return newTask;
  },

  deleteTask(id: string): void {
    const tasks = this.getTasks().filter((t) => t.id !== id);
    setStored(STORAGE_KEYS.TASKS, tasks);
    void apiRequest(`/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  updateTaskStatus(id: string, status: TaskStatus): void {
    const tasks = this.getTasks();
    const task = tasks.find((t) => t.id === id);
    if (task) {
      task.status = status;
      task.updatedAt = new Date().toISOString();
      if (status === "CONCLUIDO") {
        task.completedAt = new Date().toISOString();
        emitToast(`Task concluída: ${task.title}`);
      } else {
        task.completedAt = undefined;
      }
      setStored(STORAGE_KEYS.TASKS, tasks);
      void apiRequest(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    }
  },

  toggleChecklistItem(taskId: string, itemId: string): void {
    const tasks = this.getTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (task) {
      const item = task.checklist.find((c) => c.id === itemId);
      if (item) {
        item.isCompleted = !item.isCompleted;
        task.updatedAt = new Date().toISOString();
        setStored(STORAGE_KEYS.TASKS, tasks);
        void apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
          method: "PATCH",
          body: JSON.stringify({ checklist: task.checklist }),
        });
      }
    }
  },

  // PROJECTS
  getProjects(): Project[] {
    const projects = getStored<Project[]>(STORAGE_KEYS.PROJECTS, seedProjects);
    const tasks = this.getTasks();
    const todayStr = getLocalDateStr();

    return projects.map((p) => {
      const pTasks = tasks.filter((t) => t.projectId === p.id);
      const total = pTasks.length;
      const completed = pTasks.filter((t) => t.status === "CONCLUIDO").length;
      const inProgress = pTasks.filter((t) => t.status === "EM_ANDAMENTO").length;
      const delayed = pTasks.filter((t) => {
        if (!t.dueDate || t.status === "CONCLUIDO" || t.status === "ARQUIVADO") return false;
        return t.dueDate < todayStr;
      }).length;

      const progress = total > 0 ? Math.round((completed / total) * 100) : p.progress;

      return {
        ...p,
        progress,
        tasksCount: {
          total: total > 0 ? total : p.tasksCount?.total || 0,
          completed: total > 0 ? completed : p.tasksCount?.completed || 0,
          inProgress: total > 0 ? inProgress : p.tasksCount?.inProgress || 0,
          delayed: total > 0 ? delayed : p.tasksCount?.delayed || 0,
        },
      };
    });
  },

  getProjectById(id: string): Project | undefined {
    return this.getProjects().find((p) => p.id === id);
  },

  saveProject(project: Partial<Project> & { name: string }): Project {
    const projects = getStored<Project[]>(STORAGE_KEYS.PROJECTS, seedProjects);
    const now = new Date().toISOString();

    if (project.id) {
      const index = projects.findIndex((p) => p.id === project.id);
      if (index >= 0) {
        const updated: Project = {
          ...projects[index],
          ...project,
          updatedAt: now,
        };
        projects[index] = updated;
        setStored(STORAGE_KEYS.PROJECTS, projects);

        void apiRequest<Project>(`/api/projects/${encodeURIComponent(updated.id)}`, {
          method: "PUT",
          body: JSON.stringify(updated),
        });

        return updated;
      }
    }

    const newProject: Project = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: project.name,
      description: project.description || "",
      status: project.status || "ATIVO",
      priority: project.priority || "NORMAL",
      progress: 0,
      startDate: project.startDate || getLocalDateStr(),
      dueDate: project.dueDate,
      technologies: project.technologies || ["TypeScript", "Next.js"],
      tags: project.tags || ["Novo"],
      color: project.color || "#6366f1",
      websiteUrl: project.websiteUrl,
      githubUrl: project.githubUrl,
      milestones: project.milestones || [],
      tasksCount: { total: 0, completed: 0, inProgress: 0, delayed: 0 },
      createdAt: now,
      updatedAt: now,
    };

    projects.unshift(newProject);
    setStored(STORAGE_KEYS.PROJECTS, projects);
    emitToast(`Projeto "${newProject.name}" criado`);

    void apiRequest<Project>("/api/projects", {
      method: "POST",
      body: JSON.stringify(newProject),
    });

    return newProject;
  },

  deleteProject(id: string): void {
    const projects = getStored<Project[]>(STORAGE_KEYS.PROJECTS, seedProjects).filter((p) => p.id !== id);
    setStored(STORAGE_KEYS.PROJECTS, projects);
    void apiRequest(`/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  // EVENTS
  getEvents(): Event[] {
    return getStored<Event[]>(STORAGE_KEYS.EVENTS, seedEvents);
  },

  saveEvent(event: Partial<Event> & { title: string; startDate: string; startTime: string }): Event {
    const events = this.getEvents();
    const now = new Date().toISOString();

    if (event.id) {
      const index = events.findIndex((e) => e.id === event.id);
      if (index >= 0) {
        const updated: Event = {
          ...events[index],
          ...event,
        };
        events[index] = updated;
        setStored(STORAGE_KEYS.EVENTS, events);

        void apiRequest<Event>(`/api/events/${encodeURIComponent(updated.id)}`, {
          method: "PUT",
          body: JSON.stringify(updated),
        });

        return updated;
      }
    }

    const newEvent: Event = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: event.title,
      description: event.description,
      type: event.type || "COMPROMISSO",
      startDate: event.startDate,
      endDate: event.endDate || event.startDate,
      startTime: event.startTime,
      endTime: event.endTime || event.startTime,
      location: event.location,
      link: event.link,
      projectId: event.projectId,
      participants: event.participants || [],
      checklist: event.checklist || [],
      notes: event.notes || "",
      isDone: false,
      createdAt: now,
    };

    events.unshift(newEvent);
    setStored(STORAGE_KEYS.EVENTS, events);
    emitToast(`Evento "${newEvent.title}" agendado`);

    void apiRequest<Event>("/api/events", {
      method: "POST",
      body: JSON.stringify(newEvent),
    });

    return newEvent;
  },

  deleteEvent(id: string): void {
    const events = this.getEvents().filter((e) => e.id !== id);
    setStored(STORAGE_KEYS.EVENTS, events);
    void apiRequest(`/api/events/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  toggleEventDone(id: string): void {
    const events = this.getEvents();
    const ev = events.find((e) => e.id === id);
    if (ev) {
      ev.isDone = !ev.isDone;
      setStored(STORAGE_KEYS.EVENTS, events);
      void apiRequest(`/api/events/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ isDone: ev.isDone }),
      });
    }
  },

  // IDEAS
  getIdeas(): Idea[] {
    return getStored<Idea[]>(STORAGE_KEYS.IDEAS, seedIdeas);
  },

  saveIdea(idea: Partial<Idea> & { title: string }): Idea {
    const ideas = this.getIdeas();
    const now = new Date().toISOString();

    if (idea.id) {
      const index = ideas.findIndex((i) => i.id === idea.id);
      if (index >= 0) {
        const updated: Idea = {
          ...ideas[index],
          ...idea,
        };
        ideas[index] = updated;
        setStored(STORAGE_KEYS.IDEAS, ideas);

        void apiRequest<Idea>(`/api/ideas/${encodeURIComponent(updated.id)}`, {
          method: "PUT",
          body: JSON.stringify(updated),
        });

        return updated;
      }
    }

    const newIdea: Idea = {
      id: `idea-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: idea.title,
      description: idea.description,
      problem: idea.problem,
      solution: idea.solution,
      targetAudience: idea.targetAudience,
      potential: idea.potential || 4,
      priority: idea.priority || "NORMAL",
      status: idea.status || "CAPTURADA",
      notes: idea.notes,
      tags: idea.tags || ["Ideia"],
      createdAt: now,
    };

    ideas.unshift(newIdea);
    setStored(STORAGE_KEYS.IDEAS, ideas);
    emitToast(`Ideia "${newIdea.title}" capturada no Lab`, "info");

    void apiRequest<Idea>("/api/ideas", {
      method: "POST",
      body: JSON.stringify(newIdea),
    });

    return newIdea;
  },

  deleteIdea(id: string): void {
    const ideas = this.getIdeas().filter((i) => i.id !== id);
    setStored(STORAGE_KEYS.IDEAS, ideas);
    void apiRequest(`/api/ideas/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  convertIdeaToProject(ideaId: string): Project | null {
    const idea = this.getIdeas().find((i) => i.id === ideaId);
    if (!idea) return null;

    const newProj = this.saveProject({
      name: idea.title,
      description: idea.solution || idea.description || `Originado da ideia: ${idea.title}`,
      status: "ATIVO",
      priority: idea.priority,
      technologies: ["Next.js", "TypeScript", "PostgreSQL"],
      tags: [...idea.tags, "Do Lab"],
      color: "#06b6d4",
      milestones: [
        { id: "m1", title: "Definição de escopo e MVP", isCompleted: false },
        { id: "m2", title: "Validação com primeiros usuários", isCompleted: false },
      ],
    });

    idea.status = "PROJETO";
    const ideas = this.getIdeas().map((i) => (i.id === idea.id ? idea : i));
    setStored(STORAGE_KEYS.IDEAS, ideas);

    void apiRequest(`/api/ideas/${encodeURIComponent(idea.id)}`, {
      method: "PUT",
      body: JSON.stringify({ status: "PROJETO" }),
    });

    this.saveTask({
      title: `Criar roadmap e wireframes do ${newProj.name}`,
      description: `Iniciado a partir do Lab de Ideias. Público-alvo: ${idea.targetAudience || "Geral"}.`,
      status: "A_FAZER",
      priority: idea.priority,
      projectId: newProj.id,
      dueDate: getLocalDateStr(),
      estimatedMin: 60,
    });

    return newProj;
  },

  // FOCUS SESSIONS
  getFocusSessions(): FocusSession[] {
    return getStored<FocusSession[]>(STORAGE_KEYS.FOCUS, seedFocusSessions);
  },

  saveFocusSession(session: Omit<FocusSession, "id">): FocusSession {
    const sessions = this.getFocusSessions();
    const newSession: FocusSession = {
      id: `foc-${Date.now()}`,
      ...session,
    };
    sessions.unshift(newSession);
    setStored(STORAGE_KEYS.FOCUS, sessions);
    emitToast(`Sessão de foco registrada (${newSession.durationMin}m)`);

    if (session.taskId) {
      const tasks = this.getTasks();
      const task = tasks.find((t) => t.id === session.taskId);
      if (task) {
        task.spentMin = (task.spentMin || 0) + session.durationMin;
        task.updatedAt = new Date().toISOString();
        setStored(STORAGE_KEYS.TASKS, tasks);
      }
    }

    void apiRequest<FocusSession>("/api/focus", {
      method: "POST",
      body: JSON.stringify(newSession),
    });

    return newSession;
  },

  // JOURNAL
  getJournalEntries(): JournalEntry[] {
    return getStored<JournalEntry[]>(STORAGE_KEYS.JOURNAL, seedJournalEntries);
  },

  getTodayJournal(): JournalEntry {
    const today = getLocalDateStr();
    const entries = this.getJournalEntries();
    const existing = entries.find((e) => e.date === today);
    if (existing) return existing;

    return {
      id: `jrn-${today}`,
      date: today,
      happenings: "",
      learnings: "",
      decisions: "",
      achievements: "",
      issues: "",
      timeCodingMin: 0,
      timeDesignMin: 0,
      timeStudyMin: 0,
      timeMeetingMin: 0,
      createdAt: new Date().toISOString(),
    };
  },

  saveJournalEntry(entry: Partial<JournalEntry> & { date: string }): JournalEntry {
    const entries = this.getJournalEntries();
    const index = entries.findIndex((e) => e.date === entry.date);
    const now = new Date().toISOString();

    let saved: JournalEntry;

    if (index >= 0) {
      saved = {
        ...entries[index],
        ...entry,
      };
      entries[index] = saved;
      setStored(STORAGE_KEYS.JOURNAL, entries);
    } else {
      saved = {
        id: `jrn-${entry.date}`,
        date: entry.date,
        happenings: entry.happenings || "",
        learnings: entry.learnings || "",
        decisions: entry.decisions || "",
        achievements: entry.achievements || "",
        issues: entry.issues || "",
        timeCodingMin: entry.timeCodingMin || 0,
        timeDesignMin: entry.timeDesignMin || 0,
        timeStudyMin: entry.timeStudyMin || 0,
        timeMeetingMin: entry.timeMeetingMin || 0,
        notes: entry.notes || "",
        createdAt: now,
      };
      entries.unshift(saved);
      setStored(STORAGE_KEYS.JOURNAL, entries);
    }

    void apiRequest<JournalEntry>("/api/journal", {
      method: "POST",
      body: JSON.stringify(saved),
    });

    return saved;
  },

  // RADAR
  getRadarItems(): RadarItem[] {
    return getStored<RadarItem[]>(STORAGE_KEYS.RADAR, seedRadarItems);
  },

  // NOTIFICATIONS
  getNotifications(): NotificationItem[] {
    return getStored<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, seedNotifications);
  },

  markNotificationRead(id: string): void {
    const notifications = this.getNotifications();
    const notif = notifications.find((n) => n.id === id);
    if (notif) {
      notif.isRead = true;
      setStored(STORAGE_KEYS.NOTIFICATIONS, notifications);
      void apiRequest("/api/notifications", {
        method: "PATCH",
        body: JSON.stringify({ id }),
      });
    }
  },

  // BUGS LIBRARY (Base de Conhecimento de Bugs & Soluções)
  getBugs(): BugRecord[] {
    return getStored<BugRecord[]>(STORAGE_KEYS.BUGS, []);
  },

  async saveBug(
    bug: Partial<BugRecord> & { title: string }
  ): Promise<BugRecord> {
    const bugs = this.getBugs();
    const now = new Date().toISOString();
    const currentUser = this.getUser();
    const projects = this.getProjects();
    const projectName = bug.projectId
      ? projects.find((p) => p.id === bug.projectId)?.name
      : undefined;

    if (bug.id) {
      const index = bugs.findIndex((b) => b.id === bug.id);
      if (index >= 0) {
        const updated: BugRecord = {
          ...bugs[index],
          ...bug,
          projectName: bug.projectId ? projectName : undefined,
          resolvedAt:
            bug.status === "RESOLVIDO"
              ? bugs[index].resolvedAt || now
              : bug.status
              ? undefined
              : bugs[index].resolvedAt,
          resolvedByName:
            bug.status === "RESOLVIDO"
              ? bugs[index].resolvedByName || currentUser.name
              : bugs[index].resolvedByName,
          updatedAt: now,
        };
        bugs[index] = updated;
        setStored(STORAGE_KEYS.BUGS, bugs);
        emitToast(`Bug "${updated.title}" atualizado`);

        const res = await apiRequest<BugRecord>(
          `/api/bugs/${encodeURIComponent(updated.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(bug),
          }
        );
        if (res.ok && res.data) {
          const refreshed = this.getBugs().map((b) =>
            b.id === updated.id ? res.data! : b
          );
          setStored(STORAGE_KEYS.BUGS, refreshed);
          return res.data;
        }
        return updated;
      }
    }

    const tempId = `bug-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const status = bug.status || (bug.solution?.trim() ? "RESOLVIDO" : "ABERTO");
    const newBug: BugRecord = {
      id: tempId,
      title: bug.title.trim(),
      status,
      severity: bug.severity || "MEDIA",
      environment: bug.environment || "PROD",
      errorSnippet: bug.errorSnippet,
      rootCause: bug.rootCause,
      solution: bug.solution,
      prevention: bug.prevention,
      tags: bug.tags || [],
      commitOrPrUrl: bug.commitOrPrUrl,
      occurrences: bug.occurrences || 1,
      lastOccurredAt: now,
      resolvedAt: status === "RESOLVIDO" ? now : undefined,
      projectId: bug.projectId,
      projectName,
      reportedById: currentUser.id,
      reportedByName: currentUser.name,
      resolvedById: status === "RESOLVIDO" ? currentUser.id : undefined,
      resolvedByName: status === "RESOLVIDO" ? currentUser.name : undefined,
      createdAt: now,
      updatedAt: now,
    };

    bugs.unshift(newBug);
    setStored(STORAGE_KEYS.BUGS, bugs);
    emitToast(`Bug "${newBug.title}" salvo na biblioteca`);

    const res = await apiRequest<BugRecord>("/api/bugs", {
      method: "POST",
      body: JSON.stringify(bug),
    });
    if (res.ok && res.data) {
      const synced = this.getBugs().map((b) => (b.id === tempId ? res.data! : b));
      setStored(STORAGE_KEYS.BUGS, synced);
      return res.data;
    }
    return newBug;
  },

  async incrementBugOccurrence(id: string): Promise<void> {
    const bugs = this.getBugs();
    const target = bugs.find((b) => b.id === id);
    if (!target) return;
    target.occurrences += 1;
    target.lastOccurredAt = new Date().toISOString();
    setStored(STORAGE_KEYS.BUGS, bugs);
    emitToast(`Recorrência registrada (#${target.occurrences})`, "info");

    const res = await apiRequest<BugRecord>(`/api/bugs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "incrementOccurrence" }),
    });
    if (res.ok && res.data) {
      const synced = this.getBugs().map((b) => (b.id === id ? res.data! : b));
      setStored(STORAGE_KEYS.BUGS, synced);
    }
  },

  deleteBug(id: string): void {
    const bugs = this.getBugs().filter((b) => b.id !== id);
    setStored(STORAGE_KEYS.BUGS, bugs);
    emitToast("Registro de bug removido");
    void apiRequest(`/api/bugs/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  // GLOBAL SEARCH (Ctrl + K)
  searchAll(query: string) {
    if (!query.trim()) return { tasks: [], projects: [], events: [], ideas: [] };
    const q = query.toLowerCase();

    const tasks = this.getTasks().filter(
      (t) => t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q)
    );
    const projects = this.getProjects().filter(
      (p) => p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)
    );
    const events = this.getEvents().filter(
      (e) => e.title.toLowerCase().includes(q) || e.description?.toLowerCase().includes(q)
    );
    const ideas = this.getIdeas().filter(
      (i) => i.title.toLowerCase().includes(q) || i.problem?.toLowerCase().includes(q)
    );

    return { tasks, projects, events, ideas };
  },

  // RESET & STORAGE MANAGEMENT (sincroniza também com o PostgreSQL!)
  resetToSeed(): void {
    if (typeof window === "undefined") return;
    Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
    Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k.replace("_v2", "_v1")));
    notify();
  },

  async clearAll(): Promise<void> {
    if (typeof window === "undefined") return;
    setStored(STORAGE_KEYS.TASKS, [], true);
    setStored(STORAGE_KEYS.PROJECTS, [], true);
    setStored(STORAGE_KEYS.EVENTS, [], true);
    setStored(STORAGE_KEYS.IDEAS, [], true);
    setStored(STORAGE_KEYS.FOCUS, [], true);
    setStored(STORAGE_KEYS.JOURNAL, [], true);
    setStored(STORAGE_KEYS.RADAR, [], true);
    setStored(STORAGE_KEYS.NOTIFICATIONS, [], true);
    Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k.replace("_v2", "_v1")));
    notify();
    await apiRequest("/api/admin", {
      method: "POST",
      body: JSON.stringify({ action: "clear" }),
    });
  },

  async loadDemoData(): Promise<void> {
    if (typeof window === "undefined") return;
    setStored(STORAGE_KEYS.TASKS, demoTasks, true);
    setStored(STORAGE_KEYS.PROJECTS, demoProjects, true);
    setStored(STORAGE_KEYS.EVENTS, demoEvents, true);
    setStored(STORAGE_KEYS.IDEAS, demoIdeas, true);
    setStored(STORAGE_KEYS.FOCUS, demoFocus, true);
    setStored(STORAGE_KEYS.JOURNAL, demoJournal, true);
    setStored(STORAGE_KEYS.RADAR, demoRadar, true);
    setStored(STORAGE_KEYS.NOTIFICATIONS, demoNotifications, true);
    notify();
    await apiRequest("/api/admin", {
      method: "POST",
      body: JSON.stringify({ action: "seed-demo" }),
    });
  },
};
