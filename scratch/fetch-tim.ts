import { PrismaClient } from '../src/infrastructure/database/prisma/generated-client';
import { PrismaTimRepository } from '../src/infrastructure/database/repositories/PrismaTimRepository';

const prisma = new PrismaClient();
const repo = new PrismaTimRepository(prisma);

async function main() {
  try {
    const teams = await repo.findAll({});
    console.log(JSON.stringify(teams.map(t => t.toJSON()), null, 2));
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
