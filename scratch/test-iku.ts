import { createPrismaClient } from '../src/infrastructure/database/prisma/client';
import { PrismaIKURepository } from '../src/infrastructure/database/repositories/PrismaIKURepository';

const prisma = createPrismaClient();
const repo = new PrismaIKURepository(prisma);

async function main() {
  try {
    const ikuList = await repo.findAll({});
    console.log("IKU fetched successfully:", ikuList.length);
    console.log(ikuList);
  } catch (err) {
    console.error("Error fetching IKU:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
