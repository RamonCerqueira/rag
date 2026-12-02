import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await getAuthContext();
    if (!ctx) {
      return NextResponse.json({ success: false, authenticated: false }, { status: 401 });
    }
    return NextResponse.json({
      success: true,
      authenticated: true,
      data: {
        user: ctx.user,
        organization: ctx.organization,
        membership: ctx.membership,
        organizations: ctx.organizations,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao verificar sessão";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
