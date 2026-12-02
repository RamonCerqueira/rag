import { OrgPlan } from "@/types/rag.types";

export interface PlanConfig {
  id: OrgPlan;
  name: string;
  tagline: string;
  basePrice: number;
  includedSeats: number;
  extraSeatPrice: number;
  maxAllowedSeats: number | null; // null = ilimitado
  maxTeams: number | null; // null = ilimitado
  maxOwnedOrgs: number | null; // null = ilimitado
  recommended?: boolean;
  features: {
    clientPortal: boolean;
    timesheetExport: boolean;
    unlimitedTeams: boolean;
    multiOrg: boolean;
    webhooks: boolean;
  };
  highlights: string[];
}

export const PLANS: Record<OrgPlan, PlanConfig> = {
  STARTER: {
    id: "STARTER",
    name: "Starter",
    tagline: "Freelas e microequipes",
    basePrice: 59.9,
    includedSeats: 1,
    extraSeatPrice: 19.9,
    maxAllowedSeats: 5,
    maxTeams: 1,
    maxOwnedOrgs: 1,
    features: {
      clientPortal: false,
      timesheetExport: false,
      unlimitedTeams: false,
      multiOrg: false,
      webhooks: false,
    },
    highlights: [
      "1 usuário incluso + extras por R$ 19,90/mês (até 5)",
      "Tasks, Projetos, Agenda, Foco, Diário e Radar",
      "Até 1 squad de trabalho",
      "14 dias grátis de avaliação",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    tagline: "Squads dev e agências",
    basePrice: 99.9,
    includedSeats: 3,
    extraSeatPrice: 19.9,
    maxAllowedSeats: 20,
    maxTeams: null,
    maxOwnedOrgs: 3,
    recommended: true,
    features: {
      clientPortal: true,
      timesheetExport: true,
      unlimitedTeams: true,
      multiOrg: true,
      webhooks: false,
    },
    highlights: [
      "3 usuários inclusos + extras por R$ 19,90/mês (até 20)",
      "Squads ilimitadas + RBAC completo",
      "Portal Público do Cliente grátis",
      "Timesheet e exportação CSV",
    ],
  },
  STUDIO: {
    id: "STUDIO",
    name: "Studio",
    tagline: "Empresas e software houses",
    basePrice: 199.9,
    includedSeats: 10,
    extraSeatPrice: 14.9,
    maxAllowedSeats: null,
    maxTeams: null,
    maxOwnedOrgs: null,
    features: {
      clientPortal: true,
      timesheetExport: true,
      unlimitedTeams: true,
      multiOrg: true,
      webhooks: true,
    },
    highlights: [
      "10 usuários inclusos + extras por R$ 14,90/mês (ilimitado)",
      "Empresas e filiais ilimitadas",
      "Portal do Cliente + Timesheet completo",
      "Webhooks (GitHub/Discord) e suporte prioritário",
    ],
  },
};

export const PLAN_LIST: PlanConfig[] = [PLANS.STARTER, PLANS.PRO, PLANS.STUDIO];

export function getPlanConfig(plan: OrgPlan | string | undefined): PlanConfig {
  if (plan === "PRO") return PLANS.PRO;
  if (plan === "STUDIO") return PLANS.STUDIO;
  return PLANS.STARTER;
}

export function calculatePlanBilling(planId: OrgPlan, requestedSeats: number) {
  const plan = getPlanConfig(planId);
  const minSeats = plan.includedSeats;
  const maxSeats = plan.maxAllowedSeats ?? 999;
  const contractedSeats = Math.min(maxSeats, Math.max(minSeats, Math.floor(requestedSeats || minSeats)));
  const extraSeats = Math.max(0, contractedSeats - plan.includedSeats);
  const extraTotal = Number((extraSeats * plan.extraSeatPrice).toFixed(2));
  const monthlyTotal = Number((plan.basePrice + extraTotal).toFixed(2));
  const annualTotal = Number((monthlyTotal * 10).toFixed(2)); // 2 meses grátis no anual

  return {
    plan,
    contractedSeats,
    includedSeats: plan.includedSeats,
    extraSeats,
    basePrice: plan.basePrice,
    extraSeatPrice: plan.extraSeatPrice,
    extraTotal,
    monthlyTotal,
    annualTotal,
  };
}
