import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const content = String(body.content || "").trim();
    if (!content) {
      return NextResponse.json({ success: false, error: "Comentário vazio." }, { status: 400 });
    }

    const task = await prisma.task.findFirst({
      where: { id: params.id, organizationId: auth.ctx.organization.id },
      select: { id: true },
    });

    if (!task) {
      return NextResponse.json({ success: false, error: "Tarefa não encontrada." }, { status: 404 });
    }

    const comment = await prisma.taskComment.create({
      data: {
        content,
        taskId: task.id,
        authorId: auth.ctx.user.id,
      },
      include: { author: { select: { name: true } } },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: comment.id,
          content: comment.content,
          authorId: comment.authorId,
          authorName: comment.author.name,
          createdAt: comment.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao comentar na tarefa";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
