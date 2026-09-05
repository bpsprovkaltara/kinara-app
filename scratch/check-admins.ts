import { createPrismaClient } from "../src/infrastructure/database/prisma/client";

const prisma = createPrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    include: {
      pegawai: true
    }
  });

  for (const user of users) {
    console.log(`User: ${user.email}, Name: ${user.name}, Pegawai: ${user.pegawai ? 'Yes (Role: ' + user.pegawai.role + ')' : 'No'}`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
