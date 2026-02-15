import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const org = await prisma.organization.findFirst();
  console.log('Organization ID:', org?.id);
  console.log('Organization Name:', org?.name);
  console.log('Organization Slug:', org?.slug);
  await prisma.$disconnect();
}

main();
