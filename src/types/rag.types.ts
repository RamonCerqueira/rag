// Definições TypeScript do R.A.G. — Multi-Tenant para Equipes Dev & Freelancers

export type Priority = "BAIXA" | "NORMAL" | "ALTA" | "URGENTE";

export type TaskStatus =
  | "BACKLOG"
  | "A_FAZER"
  | "EM_ANDAMENTO"
  | "EM_REVISAO"
  | "CONCLUIDO"
  | "ARQUIVADO";

export type ProjectStatus =
  | "PLANEJAMENTO"
  | "ATIVO"
  | "EM_ESPERA"
  | "CONCLUIDO"
  | "ARQUIVADO";

export type IdeaStatus =
  | "CAPTURADA"
  | "EXPLORANDO"
  | "VALIDANDO"
  | "MVP"
  | "PROJETO"
  | "PAUSADA"
  | "ARQUIVADA";

export type EventType =
  | "COMPROMISSO"
  | "REUNIAO"
  | "TAREFA"
  | "LEMBRETE"
  | "ESTUDO"
  | "PESSOAL"
  | "PROJETO";

export type RadarCategory = "ATENCAO" | "OPORTUNIDADE" | "PENDENCIA";

export type OrgRole = "OWNER" | "ADMIN" | "TECH_LEAD" | "DEV" | "CLIENT";
export type OrgPlan = "STARTER" | "PRO" | "STUDIO";
export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  segment?: string;
  maxSeats: number;
  basePrice: number;
  extraSeatPrice: number;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: string;
  defaultHourlyRate: number;
  plan: OrgPlan;
  myRole: OrgRole;
  membersCount?: number;
}

export interface MemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: OrgRole;
  hourlyRate?: number;
  teamIds: string[];
  joinedAt: string;
}

export interface TeamItem {
  id: string;
  name: string;
  description?: string;
  color: string;
  memberIds: string[];
  projectsCount?: number;
}

export interface InvitationItem {
  id: string;
  token: string;
  email?: string;
  role: OrgRole;
  expiresAt: string;
  acceptedAt?: string;
  createdAt: string;
}

export interface TaskComment {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  isCompleted: boolean;
  order: number;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  estimatedMin?: number;
  spentMin?: number;
  billable?: boolean;
  sprintName?: string;
  tags: string[];
  notes?: string;
  projectId?: string;
  project?: Project;
  assigneeId?: string;
  assigneeName?: string;
  checklist: ChecklistItem[];
  comments?: TaskComment[];
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  dueDate?: string;
  isCompleted: boolean;
  completedAt?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  priority: Priority;
  progress: number; // 0 a 100
  startDate?: string;
  dueDate?: string;
  technologies: string[];
  tags: string[];
  color: string;
  websiteUrl?: string;
  githubUrl?: string;
  clientName?: string;
  hourlyRate?: number;
  budgetHours?: number;
  teamId?: string;
  isPublicPortal?: boolean;
  publicToken?: string;
  milestones: Milestone[];
  tasksCount?: {
    total: number;
    completed: number;
    inProgress: number;
    delayed: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Event {
  id: string;
  title: string;
  description?: string;
  type: EventType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string;
  link?: string;
  projectId?: string;
  participants?: string[];
  checklist?: ChecklistItem[];
  notes?: string;
  isDone: boolean;
  createdAt: string;
}

export interface Idea {
  id: string;
  title: string;
  description?: string;
  problem?: string;
  solution?: string;
  targetAudience?: string;
  potential: number; // 1 a 5
  priority: Priority;
  status: IdeaStatus;
  notes?: string;
  tags: string[];
  createdAt: string;
}

export interface FocusSession {
  id: string;
  title: string;
  durationMin: number;
  startedAt: string;
  endedAt?: string;
  presetType: "pomodoro" | "deep_work" | "custom";
  isCompleted: boolean;
  billable?: boolean;
  hourlyRate?: number;
  notes?: string;
  projectId?: string;
  taskId?: string;
  userId?: string;
  userName?: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  happenings?: string;
  learnings?: string;
  decisions?: string;
  achievements?: string;
  issues?: string;
  timeCodingMin: number;
  timeDesignMin: number;
  timeStudyMin: number;
  timeMeetingMin: number;
  notes?: string;
  createdAt: string;
}

export interface RadarItem {
  id: string;
  title: string;
  description: string;
  category: RadarCategory;
  urgency: "baixa" | "media" | "alta" | "critica";
  actionLabel?: string;
  actionUrl?: string;
  relatedType?: "task" | "project" | "event" | "idea";
  relatedId?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: RadarCategory;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

export interface ParsedCommand {
  type: "task" | "idea" | "event" | "focus" | "search";
  title: string;
  date?: string;
  time?: string;
  projectId?: string;
  projectName?: string;
  assigneeId?: string;
  assigneeName?: string;
  priority?: Priority;
  description?: string;
  confidence: number;
}

export type BugStatus = "ABERTO" | "INVESTIGANDO" | "RESOLVIDO";
export type BugSeverity = "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";
export type BugEnvironment = "PROD" | "STAGING" | "LOCAL";

export interface BugRecord {
  id: string;
  title: string;
  status: BugStatus;
  severity: BugSeverity;
  environment: BugEnvironment;
  errorSnippet?: string;
  rootCause?: string;
  solution?: string;
  prevention?: string;
  tags: string[];
  commitOrPrUrl?: string;
  occurrences: number;
  lastOccurredAt: string;
  resolvedAt?: string;
  projectId?: string;
  projectName?: string;
  reportedById: string;
  reportedByName?: string;
  resolvedById?: string;
  resolvedByName?: string;
  createdAt: string;
  updatedAt: string;
}
