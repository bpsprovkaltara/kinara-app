import { createPrismaClient } from '../src/infrastructure/database/prisma/client';

const prisma = createPrismaClient();

async function main() {
  try {
    const ikus = await prisma.iKU.findMany({ select: { code: true, timId: true, name: true } });
    console.log(ikus);
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
