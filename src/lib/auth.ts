import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { OrgRole, OrganizationSummary } from "@/types/rag.types";

export const SESSION_COOKIE_NAME = "rag_session";
const SESSION_TTL_DAYS = 30;
const LOCAL_SECRET = process.env.AUTH_SECRET || "rag-local-fallback-secret-v3";

export const DEFAULT_LOCAL_EMAIL = "ramon@rag.os";
export const DEFAULT_LOCAL_PASSWORD = "rag123456";

function signLocalPayload(payload: string): string {
  return crypto.createHmac("sha256", LOCAL_SECRET).update(payload).digest("hex");
}

export function createLocalFallbackSession() {
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const payload = Buffer.from(
    JSON.stringify({
      email: DEFAULT_LOCAL_EMAIL,
      exp: expiresAt.getTime(),
    })
  ).toString("base64url");
  const sig = signLocalPayload(payload);
  const rawToken = `local.${payload}.${sig}`;

  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { token: rawToken, expiresAt };
}

function getLocalFallbackContext(rawToken: string): AuthContext | null {
  const parts = rawToken.split(".");
  if (parts.length !== 3 || parts[0] !== "local") return null;
  const [, payload, sig] = parts;
  const expected = signLocalPayload(payload);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: string;
      exp?: number;
    };
    if (!decoded.exp || decoded.exp < Date.now()) return null;
  } catch {
    return null;
  }

  const org: OrganizationSummary = {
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
  };

  return {
    sessionId: "local-session",
    user: {
      id: "user-ramon-1",
      name: "Ramon",
      email: DEFAULT_LOCAL_EMAIL,
      role: "Fundador & Tech Lead",
    },
    organization: org,
    membership: {
      id: "member-ramon-1",
      role: "OWNER",
      hourlyRate: 150,
    },
    organizations: [org],
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function slugify(input: string): string {
  const base = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = crypto.randomBytes(2).toString("hex");
  return `${base || "empresa"}-${suffix}`;
}

export function canManageOrg(role: OrgRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canManageProjects(role: OrgRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "TECH_LEAD";
}

export async function createSessionForUser(userId: string, activeOrgId?: string | null) {
  const rawToken = generateToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  let resolvedOrgId = activeOrgId ?? null;
  if (!resolvedOrgId) {
    const firstMembership = await prisma.organizationMember.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { organizationId: true },
    });
    resolvedOrgId = firstMembership?.organizationId ?? null;
  }

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      activeOrgId: resolvedOrgId,
      expiresAt,
    },
  });

  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { token: rawToken, expiresAt, activeOrgId: resolvedOrgId };
}

export async function destroyCurrentSession() {
  const cookieStore = cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface AuthContext {
  sessionId: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl?: string;
    role: string;
  };
  organization: OrganizationSummary;
  membership: {
    id: string;
    role: OrgRole;
    hourlyRate?: number;
  };
  organizations: OrganizationSummary[];
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  // Sessão local sem dependência de banco (ramon@rag.os / Ramon Studio)
  if (rawToken.startsWith("local.")) {
    return getLocalFallbackContext(rawToken);
  }

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          memberships: {
            include: {
              organization: {
                include: {
                  _count: { select: { members: true } },
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  const memberships = session.user.memberships;
  if (memberships.length === 0) return null;

  const activeMembership =
    memberships.find((m) => m.organizationId === session.activeOrgId) ?? memberships[0];

  // Se o activeOrgId estava nulo ou desatualizado, atualiza na sessão
  if (session.activeOrgId !== activeMembership.organizationId) {
    await prisma.session
      .update({
        where: { id: session.id },
        data: { activeOrgId: activeMembership.organizationId },
      })
      .catch(() => {});
  }

  const organizations: OrganizationSummary[] = memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    slug: m.organization.slug,
    segment: m.organization.segment ?? undefined,
    maxSeats: m.organization.maxSeats,
    basePrice: m.organization.basePrice,
    extraSeatPrice: m.organization.extraSeatPrice,
    subscriptionStatus: m.organization.subscriptionStatus,
    trialEndsAt: m.organization.trialEndsAt?.toISOString(),
    defaultHourlyRate: m.organization.defaultHourlyRate,
    plan: m.organization.plan,
    myRole: m.role,
    membersCount: m.organization._count.members,
  }));

  const activeOrgSummary = organizations.find((o) => o.id === activeMembership.organizationId)!;

  return {
    sessionId: session.id,
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      avatarUrl: session.user.avatarUrl ?? undefined,
      role: session.user.role,
    },
    organization: activeOrgSummary,
    membership: {
      id: activeMembership.id,
      role: activeMembership.role,
      hourlyRate: activeMembership.hourlyRate ?? undefined,
    },
    organizations,
  };
}

export async function requireAuthContext(): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }
> {
  try {
    const ctx = await getAuthContext();
    if (!ctx) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: "Sessão expirada ou não autenticada" },
          { status: 401 }
        ),
      };
    }
    return { ok: true, ctx };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao validar sessão";
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: message }, { status: 503 }),
    };
  }
}
