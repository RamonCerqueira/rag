import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import {
  createSessionForUser,
  createLocalFallbackSession,
  verifyPassword,
  DEFAULT_LOCAL_EMAIL,
  DEFAULT_LOCAL_PASSWORD,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const LoginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "Informe sua senha"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = LoginSchema.parse(body);
    const emailLower = email.trim().toLowerCase();

    const isDefaultLocalCreds =
      emailLower === DEFAULT_LOCAL_EMAIL && password === DEFAULT_LOCAL_PASSWORD;

    // 1. Tenta autenticar no PostgreSQL primeiro
    try {
      const user = await prisma.user.findUnique({
        where: { email: emailLower },
        include: {
          memberships: {
            orderBy: { createdAt: "asc" },
            take: 1,
          },
        },
      });

      if (user && verifyPassword(password, user.passwordHash)) {
        const activeOrgId = user.memberships[0]?.organizationId ?? null;
        await createSessionForUser(user.id, activeOrgId);

        return NextResponse.json({
          success: true,
          mode: "postgres",
          data: {
            userId: user.id,
            name: user.name,
            email: user.email,
            organizationId: activeOrgId,
          },
        });
      }

      // Se o banco está conectado mas ainda vazio, libera o usuário padrão inicial
      if (!user && isDefaultLocalCreds) {
        createLocalFallbackSession();
        return NextResponse.json({
          success: true,
          mode: "local",
          data: {
            userId: "user-ramon-1",
            name: "Ramon",
            email: DEFAULT_LOCAL_EMAIL,
            organizationId: "org-ramon-1",
            organizationName: "Ramon Studio",
          },
        });
      }

      return NextResponse.json(
        { success: false, error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    } catch {
      // 2. Fallback sem banco (PostgreSQL ainda não conectado na VPS)
      if (isDefaultLocalCreds) {
        createLocalFallbackSession();
        return NextResponse.json({
          success: true,
          mode: "local",
          data: {
            userId: "user-ramon-1",
            name: "Ramon",
            email: DEFAULT_LOCAL_EMAIL,
            organizationId: "org-ramon-1",
            organizationName: "Ramon Studio",
          },
        });
      }

      return NextResponse.json(
        {
          success: false,
          error:
            "Banco PostgreSQL offline. Use o acesso inicial ramon@rag.os / rag123456 enquanto o banco não estiver conectado.",
        },
        { status: 401 }
      );
    }
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.errors[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Erro ao realizar login";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
