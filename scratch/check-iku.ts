import { PrismaClient } from '../src/infrastructure/database/prisma/generated-client';

const prisma = new PrismaClient();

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
