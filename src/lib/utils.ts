import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Priority, TaskStatus, EventType, IdeaStatus } from "@/types/rag.types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Retorna a data local no formato YYYY-MM-DD (evita bug de fuso UTC após as 21h no Brasil).
 */
export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Retorna a hora local no formato HH:mm.
 */
export function getCurrentTimeStr(date: Date = new Date()): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export const PLAN_BASE_PRICE = 59.9;
export const PLAN_EXTRA_SEAT_PRICE = 19.9;

/**
 * Calcula o valor mensal da assinatura:
 * R$ 59,90 (sistema + 1º usuário) + R$ 19,90 por usuário adicional.
 */
export function calculateMonthlyLicensePrice(
  seats: number,
  basePrice = PLAN_BASE_PRICE,
  extraSeatPrice = PLAN_EXTRA_SEAT_PRICE
): { seats: number; extraSeats: number; basePrice: number; extraTotal: number; total: number } {
  const safeSeats = Math.max(1, Math.floor(seats || 1));
  const extraSeats = Math.max(0, safeSeats - 1);
  const extraTotal = Number((extraSeats * extraSeatPrice).toFixed(2));
  const total = Number((basePrice + extraTotal).toFixed(2));
  return { seats: safeSeats, extraSeats, basePrice, extraTotal, total };
}

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function getPriorityColor(priority: Priority): { bg: string; text: string; border: string; dot: string } {
  switch (priority) {
    case "URGENTE":
      return {
        bg: "bg-rose-500/10",
        text: "text-rose-400",
        border: "border-rose-500/20",
        dot: "bg-rose-500",
      };
    case "ALTA":
      return {
        bg: "bg-amber-500/10",
        text: "text-amber-400",
        border: "border-amber-500/20",
        dot: "bg-amber-500",
      };
    case "NORMAL":
      return {
        bg: "bg-indigo-500/10",
        text: "text-indigo-400",
        border: "border-indigo-500/20",
        dot: "bg-indigo-500",
      };
    case "BAIXA":
      return {
        bg: "bg-slate-500/10",
        text: "text-slate-400",
        border: "border-slate-500/20",
        dot: "bg-slate-500",
      };
  }
}

export function getStatusLabel(status: TaskStatus): string {
  const map: Record<TaskStatus, string> = {
    BACKLOG: "Backlog",
    A_FAZER: "A fazer",
    EM_ANDAMENTO: "Em andamento",
    EM_REVISAO: "Em revisão",
    CONCLUIDO: "Concluído",
    ARQUIVADO: "Arquivado",
  };
  return map[status] || status;
}

export function getEventTypeBadge(type: EventType): { label: string; color: string } {
  switch (type) {
    case "REUNIAO":
      return { label: "Reunião", color: "bg-purple-500/15 text-purple-300 border-purple-500/30" };
    case "COMPROMISSO":
      return { label: "Compromisso", color: "bg-blue-500/15 text-blue-300 border-blue-500/30" };
    case "TAREFA":
      return { label: "Tarefa", color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
    case "LEMBRETE":
      return { label: "Lembrete", color: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
    case "ESTUDO":
      return { label: "Estudo", color: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" };
    case "PESSOAL":
      return { label: "Pessoal", color: "bg-pink-500/15 text-pink-300 border-pink-500/30" };
    case "PROJETO":
      return { label: "Projeto", color: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" };
  }
}

export function getIdeaStatusBadge(status: IdeaStatus): { label: string; color: string } {
  switch (status) {
    case "CAPTURADA":
      return { label: "Capturada", color: "bg-slate-500/15 text-slate-300 border-slate-500/30" };
    case "EXPLORANDO":
      return { label: "Explorando", color: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" };
    case "VALIDANDO":
      return { label: "Validando", color: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
    case "MVP":
      return { label: "MVP", color: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30" };
    case "PROJETO":
      return { label: "Projeto", color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
    case "PAUSADA":
      return { label: "Pausada", color: "bg-rose-500/15 text-rose-300 border-rose-500/30" };
    case "ARQUIVADA":
      return { label: "Arquivada", color: "bg-zinc-700/30 text-zinc-400 border-zinc-700/50" };
  }
}
