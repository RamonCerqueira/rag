import { NextResponse } from "next/server";
import { requireAuthContext } from "@/lib/auth";
import { AIMode, runWorkspaceAI } from "@/lib/ai-engine";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const validModes: AIMode[] = [
      "sprint_summary",
      "daily_plan",
      "decompose_task",
      "validate_idea",
      "chat",
    ];
    const mode: AIMode = validModes.includes(body.mode) ? body.mode : "sprint_summary";

    const result = await runWorkspaceAI({
      organizationId: auth.ctx.organization.id,
      organizationName: auth.ctx.organization.name,
      mode,
      prompt: typeof body.prompt === "string" ? body.prompt : undefined,
      taskTitle: typeof body.taskTitle === "string" ? body.taskTitle : undefined,
      taskDescription: typeof body.taskDescription === "string" ? body.taskDescription : undefined,
      ideaTitle: typeof body.ideaTitle === "string" ? body.ideaTitle : undefined,
    });

    return NextResponse.json({
      success: true,
      mode,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao executar Assistente IA";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
