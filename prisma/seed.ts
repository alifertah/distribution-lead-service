import 'dotenv/config';
import { PrismaClient, LeadStatus, LeadType } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is required');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.advisor.deleteMany();
  await prisma.lead.deleteMany();

  await prisma.advisor.createMany({
    data: [
      {
        isConnected: true,
        dailyQuota: 10,
        todayAssignedCount: 2,
        activeLeadCount: 1,
        productTypes: [LeadType.AUTO, LeadType.HOME],
      },
      {
        isConnected: true,
        dailyQuota: 5,
        todayAssignedCount: 1,
        activeLeadCount: 0,
        productTypes: [LeadType.AUTO],
      },
      {
        isConnected: false,
        dailyQuota: 10,
        todayAssignedCount: 0,
        activeLeadCount: 0,
        productTypes: [LeadType.LIFE],
      },
    ],
  });

  await prisma.lead.createMany({
    data: [
      { type: LeadType.AUTO, status: LeadStatus.NEW },
      { type: LeadType.AUTO, status: LeadStatus.NEW },
      { type: LeadType.HOME, status: LeadStatus.NEW },
      { type: LeadType.LIFE, status: LeadStatus.NEW },
    ],
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
