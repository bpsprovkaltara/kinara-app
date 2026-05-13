import { PrismaClient } from '../src/infrastructure/database/prisma/generated-client';

const prisma = new PrismaClient();

async function main() {
  console.log("Fetching IKU table data...");
  const ikus = await prisma.iKU.findMany({
    include: {
      tim: true,
      periode: true
    }
  });
  console.table(ikus.map(iku => ({
    id: iku.id.substring(0, 8) + '...',
    code: iku.code,
    name: iku.name.substring(0, 30) + (iku.name.length > 30 ? '...' : ''),
    target: iku.target,
    periode: iku.periode?.name,
    tim: iku.tim?.name || 'N/A'
  })));
}

main()
  .catch(e => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
