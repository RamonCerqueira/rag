import { z } from "zod";

export const TaskSchema = z.object({
  title: z.string().min(1, "O título é obrigatório").max(160, "Máximo de 160 caracteres"),
  description: z.string().optional(),
  status: z.enum(["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDO", "ARQUIVADO"]).default("A_FAZER"),
  priority: z.enum(["BAIXA", "NORMAL", "ALTA", "URGENTE"]).default("NORMAL"),
  dueDate: z.string().optional(),
  dueTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Horário inválido").optional().or(z.literal("")),
  projectId: z.string().optional().or(z.literal("")),
  assigneeId: z.string().optional().or(z.literal("")),
  billable: z.boolean().optional().default(true),
  sprintName: z.string().optional().or(z.literal("")),
  tags: z.array(z.string()).default([]),
  estimatedMin: z.number().min(5).max(1440).optional(),
  spentMin: z.number().optional().default(0),
  checklist: z.array(z.object({
    id: z.string(),
    title: z.string(),
    isCompleted: z.boolean(),
    order: z.number().optional(),
  })).optional().default([]),
  notes: z.string().optional(),
});

export const EventSchema = z.object({
  title: z.string().min(1, "O título é obrigatório"),
  description: z.string().optional(),
  type: z.enum(["COMPROMISSO", "REUNIAO", "TAREFA", "LEMBRETE", "ESTUDO", "PESSOAL", "PROJETO"]).default("COMPROMISSO"),
  startDate: z.string().min(1, "Data de início obrigatória"),
  endDate: z.string().min(1, "Data de fim obrigatória"),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Horário inválido"),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Horário inválido"),
  location: z.string().optional(),
  link: z.string().optional().or(z.literal("")),
  projectId: z.string().optional().or(z.literal("")),
  participants: z.array(z.string()).optional().default([]),
  checklist: z.array(z.object({
    id: z.string(),
    title: z.string(),
    isCompleted: z.boolean(),
  })).optional().default([]),
  notes: z.string().optional(),
});

export const ProjectSchema = z.object({
  name: z.string().min(1, "Nome do projeto obrigatório"),
  description: z.string().optional(),
  status: z.enum(["PLANEJAMENTO", "ATIVO", "EM_ESPERA", "CONCLUIDO", "ARQUIVADO"]).default("ATIVO"),
  priority: z.enum(["BAIXA", "NORMAL", "ALTA", "URGENTE"]).default("NORMAL"),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  technologies: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  color: z.string().default("#6366f1"),
  websiteUrl: z.string().optional(),
  githubUrl: z.string().optional(),
  clientName: z.string().optional(),
  hourlyRate: z.number().min(0).optional(),
  budgetHours: z.number().min(0).optional(),
  teamId: z.string().optional().or(z.literal("")),
  isPublicPortal: z.boolean().optional(),
  milestones: z.array(z.object({
    id: z.string(),
    title: z.string(),
    dueDate: z.string().optional(),
    isCompleted: z.boolean(),
    completedAt: z.string().optional(),
  })).optional().default([]),
});

export const IdeaSchema = z.object({
  title: z.string().min(1, "Título da ideia obrigatório"),
  description: z.string().optional(),
  problem: z.string().optional(),
  solution: z.string().optional(),
  targetAudience: z.string().optional(),
  potential: z.number().min(1).max(5).default(3),
  priority: z.enum(["BAIXA", "NORMAL", "ALTA", "URGENTE"]).default("NORMAL"),
  status: z.enum(["CAPTURADA", "EXPLORANDO", "VALIDANDO", "MVP", "PROJETO", "PAUSADA", "ARQUIVADA"]).default("CAPTURADA"),
  notes: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

export const JournalEntrySchema = z.object({
  date: z.string().min(1, "Data obrigatória"),
  happenings: z.string().optional(),
  learnings: z.string().optional(),
  decisions: z.string().optional(),
  achievements: z.string().optional(),
  issues: z.string().optional(),
  timeCodingMin: z.number().default(0),
  timeDesignMin: z.number().default(0),
  timeStudyMin: z.number().default(0),
  timeMeetingMin: z.number().default(0),
  notes: z.string().optional(),
});
