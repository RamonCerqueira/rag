import { NextRequest, NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth";
import { diagnoseBugWithAI } from "@/lib/ai-engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const errorSnippet = String(body.errorSnippet ?? "").trim();

    if (!title && !errorSnippet) {
      return NextResponse.json(
        { success: false, error: "Informe ao menos o título ou o trecho do erro para diagnosticar." },
        { status: 400 }
      );
    }

    const result = await diagnoseBugWithAI({
      organizationId: auth.ctx.organization.id,
      title: title || "Erro sem título",
      errorSnippet,
      tags: Array.isArray(body.tags) ? body.tags : [],
      environment: body.environment || "PROD",
    });

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    console.error("[POST /api/bugs/diagnose]", err);
    return NextResponse.json(
      { success: false, error: "Erro ao executar diagnóstico inteligente." },
      { status: 500 }
    );
  }
}
