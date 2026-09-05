import { createPrismaClient } from '../src/infrastructure/database/prisma/client';

const prisma = createPrismaClient();

async function main() {
  try {
    console.log("Users:", await prisma.user.count());
    console.log("Pegawai:", await prisma.pegawai.count());
    console.log("IKU:", await prisma.iKU.count());
    console.log("RKKetua:", await prisma.rKKetua.count());
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
