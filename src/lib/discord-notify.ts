import prisma from "@/lib/prisma";

/**
 * Envia alerta automático para o canal Discord da equipe (se configurado na empresa).
 * Executa de forma não-bloqueante para nunca atrasar a resposta da API.
 */
export async function notifySquadDiscord(
  organizationId: string,
  message: string
): Promise<void> {
  try {
    const cfg = await prisma.organizationIntegration.findUnique({
      where: { organizationId },
      select: { discordWebhookUrl: true },
    });
    if (!cfg?.discordWebhookUrl) return;

    await fetch(cfg.discordWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: message }),
    }).catch(() => {});
  } catch {
    // Silencioso: nunca quebra o fluxo principal
  }
}
