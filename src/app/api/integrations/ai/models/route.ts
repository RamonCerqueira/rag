import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuthContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

const DEFAULT_MODELS: Record<string, string[]> = {
  local: ["rag-smart-v1"],
  openai: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1", "o4-mini"],
  gemini: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro", "gemini-1.5-pro"],
  anthropic: [
    "claude-sonnet-4-20250514",
    "claude-3-7-sonnet-latest",
    "claude-3-5-sonnet-latest",
    "claude-3-5-haiku-latest",
  ],
  groq: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768"],
  deepseek: ["deepseek-chat", "deepseek-reasoner"],
  openrouter: [
    "openai/gpt-4o-mini",
    "anthropic/claude-3.5-sonnet",
    "google/gemini-2.0-flash-001",
    "deepseek/deepseek-chat",
    "meta-llama/llama-3.3-70b-instruct",
  ],
};

/**
 * Busca automaticamente os modelos disponíveis direto na API do provedor selecionado.
 */
export async function POST(req: Request) {
  const auth = await requireAuthContext();
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const provider = String(body.provider || "local");

    if (provider === "local") {
      return NextResponse.json({
        success: true,
        source: "local",
        models: DEFAULT_MODELS.local,
      });
    }

    let apiKey = typeof body.apiKey === "string" && body.apiKey.trim() ? body.apiKey.trim() : "";
    if (!apiKey && auth.ctx.sessionId !== "local-session") {
      const saved = await prisma.organizationIntegration.findUnique({
        where: { organizationId: auth.ctx.organization.id },
        select: { aiApiKey: true },
      });
      apiKey = saved?.aiApiKey?.trim() || "";
    }

    if (!apiKey) {
      return NextResponse.json({
        success: true,
        source: "preset",
        models: DEFAULT_MODELS[provider] || [],
        note: "Cole sua API Key para buscar a lista completa ao vivo.",
      });
    }

    let liveModels: string[] = [];

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const json = await res.json();
        liveModels = (json.data || [])
          .map((m: { id: string }) => m.id)
          .filter((id: string) => /^(gpt-|o1|o3|o4|chatgpt)/.test(id))
          .sort()
          .reverse()
          .slice(0, 35);
      }
    } else if (provider === "gemini") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
      );
      if (res.ok) {
        const json = await res.json();
        liveModels = (json.models || [])
          .filter(
            (m: { name: string; supportedGenerationMethods?: string[] }) =>
              m.name?.includes("gemini") &&
              m.supportedGenerationMethods?.includes("generateContent")
          )
          .map((m: { name: string }) => m.name.replace(/^models\//, ""))
          .sort()
          .reverse()
          .slice(0, 30);
      }
    } else if (provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/models", {
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
      });
      if (res.ok) {
        const json = await res.json();
        liveModels = (json.data || [])
          .map((m: { id: string }) => m.id)
          .slice(0, 25);
      }
    } else if (provider === "groq") {
      const res = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const json = await res.json();
        liveModels = (json.data || [])
          .map((m: { id: string }) => m.id)
          .filter((id: string) => !id.includes("whisper"))
          .sort()
          .slice(0, 30);
      }
    } else if (provider === "deepseek") {
      const res = await fetch("https://api.deepseek.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const json = await res.json();
        liveModels = (json.data || []).map((m: { id: string }) => m.id);
      }
    } else if (provider === "openrouter") {
      const res = await fetch("https://openrouter.ai/api/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const json = await res.json();
        liveModels = (json.data || [])
          .map((m: { id: string }) => m.id)
          .filter((id: string) =>
            /^(openai|anthropic|google|deepseek|meta-llama|mistralai)\//.test(id)
          )
          .slice(0, 45);
      }
    }

    if (liveModels.length > 0) {
      return NextResponse.json({
        success: true,
        source: "live",
        models: liveModels,
      });
    }

    return NextResponse.json({
      success: true,
      source: "preset",
      models: DEFAULT_MODELS[provider] || [],
      note: "Não foi possível consultar ao vivo (verifique a chave). Exibindo modelos recomendados.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro ao listar modelos";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
