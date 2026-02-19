import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LeadStatus, LeadType, Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class DistributionService {
  constructor(private readonly prisma: PrismaService) {}

  async assignLead(leadId: string, type: LeadType) {
    return this.prisma.$transaction(async (tx) => {
      const leads = await tx.$queryRaw<
        Array<{ id: string; status: LeadStatus; type: LeadType; assignedTo: string | null }>
      >`SELECT id, status, type, "assignedTo" FROM "Lead" WHERE id = ${leadId} FOR UPDATE`;

      if (!leads.length) throw new NotFoundException('Lead not found');

      const lead = leads[0];
      if (lead.status !== LeadStatus.NEW) throw new BadRequestException('Lead must be NEW');
      if (lead.type !== type) throw new BadRequestException('Lead type mismatch');
      if (lead.assignedTo) throw new BadRequestException('Lead is already assigned');

      const advisors = await tx.$queryRaw<
        Array<{ id: string; dailyQuota: number; todayAssignedCount: number; activeLeadCount: number }>
      >(Prisma.sql`
        SELECT id, "dailyQuota", "todayAssignedCount", "activeLeadCount"
        FROM "Advisor"
        WHERE "isConnected" = true
          AND ${type}::"LeadType" = ANY("productTypes")
          AND "todayAssignedCount" < "dailyQuota"
        ORDER BY "activeLeadCount" ASC, "todayAssignedCount" ASC, "updatedAt" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      `);

      if (!advisors.length) throw new BadRequestException('No eligible advisor found');

      const advisor = advisors[0];

      await tx.advisor.update({
        where: { id: advisor.id },
        data: {
          todayAssignedCount: { increment: 1 },
          activeLeadCount: { increment: 1 },
        },
      });

      const updatedLead = await tx.lead.update({
        where: { id: lead.id },
        data: {
          status: LeadStatus.ASSIGNED,
          assignedTo: advisor.id,
        },
      });

      return { leadId: updatedLead.id, advisorId: advisor.id, status: updatedLead.status };
    }, this.serializableTransaction());
  }

  private serializableTransaction(): Parameters<PrismaClient['$transaction']>[1] {
    return {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 5_000,
      timeout: 10_000,
    };
  }
}
