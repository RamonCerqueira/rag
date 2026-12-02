import { 
  Project, 
  Task, 
  Event, 
  Idea, 
  FocusSession, 
  JournalEntry, 
  RadarItem, 
  NotificationItem, 
  User 
} from "@/types/rag.types";

export const seedUser: User = {
  id: "user-ramon-1",
  name: "Ramon",
  email: "ramon@rag.os",
  avatarUrl: "",
  role: "Fundador & Tech Lead",
};

// Estado zerado para integração limpa com banco PostgreSQL
export const seedProjects: Project[] = [];

export const seedTasks: Task[] = [];

export const seedEvents: Event[] = [];

export const seedIdeas: Idea[] = [];

export const seedFocusSessions: FocusSession[] = [];

export const seedJournalEntries: JournalEntry[] = [];

export const seedRadarItems: RadarItem[] = [];

export const seedNotifications: NotificationItem[] = [];
