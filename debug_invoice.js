const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const inv = await prisma.agentInvoice.findFirst({
    orderBy: { id: 'desc' },
    include: {
      customers: {
        include: {
          customer: {
            include: {
              reservations: {
                include: {
                  reservation: {
                    include: { trip: true }
                  }
                }
              }
            }
          }
        }
      }
    }
  });
  console.log(JSON.stringify(inv, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
