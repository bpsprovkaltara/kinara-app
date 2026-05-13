import { PrismaClient } from '../src/infrastructure/database/prisma/generated-client';

const prisma = new PrismaClient();

async function main() {
  try {
    const allTeams = await prisma.tim.count();
    const activeTeams = await prisma.tim.count({ where: { deletedAt: null } });
    console.log("Total Teams:", allTeams);
    console.log("Active Teams:", activeTeams);
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
