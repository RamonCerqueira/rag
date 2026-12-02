import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

async function main() {
  console.log("⚡ [R.A.G.] Inicializando banco PostgreSQL Multi-Tenant...");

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
      passwordHash: hashPassword("rag123456"),
      role: "Fundador & Tech Lead",
    },
  });

  const org = await prisma.organization.upsert({
    where: { slug: "ramon-studio" },
    update: {},
    create: {
      id: "org-ramon-1",
      name: "Ramon Studio",
      slug: "ramon-studio",
      segment: "Software & Freela",
      plan: "STUDIO",
      maxSeats: 10,
      basePrice: 199.9,
      extraSeatPrice: 14.9,
      subscriptionStatus: "ACTIVE",
      defaultHourlyRate: 150,
    },
  });

  const membership = await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: org.id,
        userId: user.id,
      },
    },
    update: { role: "OWNER" },
    create: {
      organizationId: org.id,
      userId: user.id,
      role: "OWNER",
      hourlyRate: 150,
    },
  });

  const existingTeam = await prisma.team.findFirst({
    where: { organizationId: org.id, name: "Core Dev" },
  });

  if (!existingTeam) {
    await prisma.team.create({
      data: {
        name: "Core Dev",
        description: "Squad principal de desenvolvimento e entregas",
        color: "#7C3AED",
        organizationId: org.id,
        members: {
          create: { memberId: membership.id },
        },
      },
    });
  }

  console.log(`✓ Usuário: ${user.name} (${user.email}) | senha inicial: rag123456`);
  console.log(`✓ Empresa padrão: ${org.name} (${org.slug})`);
  console.log("✓ Banco Multi-Tenant pronto para produção!");
}

main()
  .catch((e) => {
    console.error("Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
