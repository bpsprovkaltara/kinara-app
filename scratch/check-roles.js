const { PrismaClient } = require('../src/infrastructure/database/prisma/generated-client');

const prisma = new PrismaClient();

async function main() {
  console.log('--- USER ROLES ---');
  
  try {
    const users = await prisma.user.findMany({
      include: {
        pegawai: true
      }
    });

    console.table(users.map(u => ({
      email: u.email,
      name: u.name,
      role: u.pegawai?.role || 'NO_PEGAWAI_PROFILE',
      nip: u.pegawai?.nip || '-'
    })));
  } catch (e) {
    console.log('Error fetching users:', e.message);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
