import { ParsedCommand, Priority, Project, MemberItem } from "@/types/rag.types";
import { format, addDays, nextDay } from "date-fns";

export function parseNaturalLanguageCommand(
  input: string,
  availableProjects: Project[] = [],
  availableMembers: MemberItem[] = []
): ParsedCommand {
  const text = input.trim();
  if (!text) {
    return {
      type: "task",
      title: "",
      confidence: 0,
    };
  }

  const lower = text.toLowerCase();

  // 1. Detect Intent / Type
  let type: ParsedCommand["type"] = "task";
  let confidence = 0.85;

  if (lower.startsWith("ideia:") || lower.startsWith("ideia ") || lower.includes("criar ideia") || lower.includes("insight:")) {
    type = "idea";
    confidence = 0.95;
  } else if (
    lower.startsWith("lembrar de") || 
    lower.startsWith("lembrete:") || 
    lower.startsWith("reunião") || 
    lower.startsWith("call") || 
    lower.startsWith("compromisso:") ||
    lower.includes("agendar")
  ) {
    type = "event";
    confidence = 0.92;
  } else if (lower.startsWith("foco:") || lower.startsWith("iniciar foco") || lower.startsWith("timer")) {
    type = "focus";
    confidence = 0.95;
  }

  // 2. Extrai o projeto se mencionado (somente projetos reais cadastrados)
  let matchedProjectId: string | undefined;
  let matchedProjectName: string | undefined;

  for (const project of availableProjects) {
    const projLower = project.name.toLowerCase();
    if (projLower && lower.includes(projLower)) {
      matchedProjectId = project.id;
      matchedProjectName = project.name;
      break;
    }
  }

  // 2.5. Extrai responsável via @menção (ex: "@lucas" ou "@ramon")
  let matchedAssigneeId: string | undefined;
  let matchedAssigneeName: string | undefined;
  let matchedMentionToken: string | undefined;
  const mentionMatch = text.match(/@([a-zA-ZÀ-ÿ0-9._-]+)/);
  if (mentionMatch && availableMembers.length > 0) {
    const token = mentionMatch[1].toLowerCase();
    const member = availableMembers.find(
      (m) =>
        m.name.toLowerCase().startsWith(token) ||
        m.name.toLowerCase().split(" ")[0] === token ||
        m.email.toLowerCase().startsWith(token)
    );
    if (member) {
      matchedAssigneeId = member.userId;
      matchedAssigneeName = member.name;
      matchedMentionToken = mentionMatch[0];
    }
  }

  // 3. Extract Date
  let targetDate: string | undefined;
  const now = new Date();

  if (lower.includes("hoje")) {
    targetDate = format(now, "yyyy-MM-dd");
  } else if (lower.includes("amanhã") || lower.includes("amanha")) {
    targetDate = format(addDays(now, 1), "yyyy-MM-dd");
  } else if (lower.includes("depois de amanhã")) {
    targetDate = format(addDays(now, 2), "yyyy-MM-dd");
  } else {
    // Check days of week
    const daysMap: Record<string, 0 | 1 | 2 | 3 | 4 | 5 | 6> = {
      domingo: 0,
      segunda: 1,
      terça: 2,
      terca: 2,
      quarta: 3,
      quinta: 4,
      sexta: 5,
      sábado: 6,
      sabado: 6,
    };

    for (const [dayName, dayIndex] of Object.entries(daysMap)) {
      if (new RegExp(`\\b${dayName}\\b`, "i").test(lower)) {
        targetDate = format(nextDay(now, dayIndex), "yyyy-MM-dd");
        break;
      }
    }
  }

  // If no relative day matched, check for explicit DD/MM
  if (!targetDate) {
    const dateMatch = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (dateMatch) {
      const day = dateMatch[1].padStart(2, "0");
      const month = dateMatch[2].padStart(2, "0");
      const year = dateMatch[3] ? (dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3]) : now.getFullYear().toString();
      targetDate = `${year}-${month}-${day}`;
    }
  }

  // 4. Extrai horário (apenas padrões explícitos como "às 14h", "as 14:30", "14h30", "09:00", "9h")
  let targetTime: string | undefined;
  const timeMatch =
    text.match(/(?:às|as)\s*([0-2]?[0-9])(?:(?:h|:)([0-5][0-9]))?h?\b/i) ||
    text.match(/\b([0-2]?[0-9])(?:h|:)([0-5][0-9])\b/i) ||
    text.match(/\b([0-2]?[0-9])h\b/i);

  if (timeMatch) {
    const rawHour = parseInt(timeMatch[1], 10);
    if (rawHour >= 0 && rawHour <= 23) {
      const hour = rawHour.toString().padStart(2, "0");
      const minute = timeMatch[2] ? timeMatch[2].padStart(2, "0") : "00";
      targetTime = `${hour}:${minute}`;
    }
  }

  // 5. Extract Priority
  let priority: Priority = "NORMAL";
  if (lower.includes("urgente") || lower.includes("asap") || lower.includes("prioridade máxima")) {
    priority = "URGENTE";
  } else if (lower.includes("alta") || lower.includes("importante")) {
    priority = "ALTA";
  } else if (lower.includes("baixa") || lower.includes("quando der")) {
    priority = "BAIXA";
  }

  // 6. Clean Title
  let cleanTitle = text;

  // Remove prefixes
  cleanTitle = cleanTitle.replace(/^(ideia:|ideia|lembrete:|lembrar de|reunião:|call:|foco:)\s*/i, "");

  // Remove common date/time expressions from title for a clean task name
  cleanTitle = cleanTitle.replace(/\b(hoje|amanhã|amanha|depois de amanhã|segunda|terça|terca|quarta|quinta|sexta|sábado|sabado)\b/gi, "");
  cleanTitle = cleanTitle.replace(/(?:às|as)\s*[0-2]?[0-9](?:h|:)?(?:[0-5][0-9])?(?:h)?/gi, "");
  cleanTitle = cleanTitle.replace(/\b[0-2]?[0-9]h([0-5][0-9])?\b/gi, "");
  cleanTitle = cleanTitle.replace(/\b(urgente|alta prioridade|baixa prioridade)\b/gi, "");

  // Remove @menção do título limpo
  if (matchedMentionToken) {
    cleanTitle = cleanTitle.replace(matchedMentionToken, "");
  }

  // If project was mentioned as "do Care System" or "no GooAgro", keep the core action clean
  if (matchedProjectName) {
    cleanTitle = cleanTitle.replace(new RegExp(`(do|no|para o|em)\\s+${matchedProjectName}`, "gi"), `[${matchedProjectName}]`);
  }

  // Clean trailing punctuation and multiple spaces
  cleanTitle = cleanTitle.replace(/\s+/g, " ").trim();
  cleanTitle = cleanTitle.replace(/^[-–—:,.\s]+|[-–—:,.\s]+$/g, "");

  if (!cleanTitle) {
    cleanTitle = text;
  }

  // Capitalize first letter
  cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);

  return {
    type,
    title: cleanTitle,
    date: targetDate || format(now, "yyyy-MM-dd"),
    time: targetTime,
    projectId: matchedProjectId,
    projectName: matchedProjectName,
    assigneeId: matchedAssigneeId,
    assigneeName: matchedAssigneeName,
    priority,
    confidence,
  };
}
