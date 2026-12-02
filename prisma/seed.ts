import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("⚡ [R.A.G.] Inicializando banco PostgreSQL...");

  // 1. Garante que o usuário proprietário (Ramon) existe para satisfazer as relações
  const user = await prisma.user.upsert({
    where: { email: "ramon@rag.os" },
    update: {
      name: "Ramon",
      role: "Fundador & Tech Lead",
    },
    create: {
      id: "user-ramon-1",
      name: "Ramon",
      email: "ramon@rag.os",
      role: "Fundador & Tech Lead",
    },
  });

  console.log(`✓ Usuário principal configurado: ${user.name} (${user.email})`);
  console.log("✓ Sistema R.A.G. inicializado em estado LIMPO (Zeroed State)!");
  console.log("✓ Pronto para registrar suas tarefas, projetos, eventos e sessões de foco reais.");
}

main()
  .catch((e) => {
    console.error("Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
