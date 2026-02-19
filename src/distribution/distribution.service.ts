import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LeadStatus, LeadType, Prisma, PrismaClient } from '@prisma/client';

type LockedLead = {
  id: string;
  status: LeadStatus;
  type: LeadType;
  assignedTo: string | null;
};

type CandidateAdvisor = {
  id: string;
  dailyQuota: number;
  todayAssignedCount: number;
  activeLeadCount: number;
};

@Injectable()
export class DistributionService {
  constructor(private readonly prisma: PrismaService) {}

  async assignLead(leadId: string, type: LeadType) {
    return this.prisma.$transaction(
      async (tx) => {
        const lead = await this.getLockedLead(tx, leadId);
        this.assertLeadCanBeAssigned(lead, type);

        const advisor = await this.findBestEligibleAdvisor(tx, type);
        await this.incrementAdvisorCounters(tx, advisor.id);

        const updatedLead = await this.markLeadAsAssigned(tx, lead.id, advisor.id);
        return { leadId: updatedLead.id, advisorId: advisor.id, status: updatedLead.status };
      },
      this.serializableTransaction(),
    );
  }

  private serializableTransaction(): Parameters<PrismaClient['$transaction']>[1] {
    return {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 5_000,
      timeout: 10_000,
    };
  }

  private async getLockedLead(tx: Prisma.TransactionClient, leadId: string): Promise<LockedLead> {
    const leads = await tx.$queryRaw<LockedLead[]>`
      SELECT id, status, type, "assignedTo"
      FROM "Lead"
      WHERE id = ${leadId}
      FOR UPDATE
    `;

    if (!leads.length) {
      throw new NotFoundException('Lead not found');
    }

    return leads[0];
  }

  private assertLeadCanBeAssigned(lead: LockedLead, type: LeadType) {
    if (lead.status !== LeadStatus.NEW) {
      throw new BadRequestException('Lead must be NEW');
    }

    if (lead.type !== type) {
      throw new BadRequestException('Lead type mismatch');
    }

    if (lead.assignedTo) {
      throw new BadRequestException('Lead is already assigned');
    }
  }

  private async findBestEligibleAdvisor(
    tx: Prisma.TransactionClient,
    type: LeadType,
  ): Promise<CandidateAdvisor> {
    const advisors = await tx.$queryRaw<CandidateAdvisor[]>(Prisma.sql`
      SELECT id, "dailyQuota", "todayAssignedCount", "activeLeadCount"
      FROM "Advisor"
      WHERE "isConnected" = true
        AND ${type}::"LeadType" = ANY("productTypes")
        AND "todayAssignedCount" < "dailyQuota"
      ORDER BY "activeLeadCount" ASC, "todayAssignedCount" ASC, "updatedAt" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    `);

    if (!advisors.length) {
      throw new BadRequestException('No eligible advisor found');
    }

    return advisors[0];
  }

  private async incrementAdvisorCounters(tx: Prisma.TransactionClient, advisorId: string) {
    await tx.advisor.update({
      where: { id: advisorId },
      data: {
        todayAssignedCount: { increment: 1 },
        activeLeadCount: { increment: 1 },
      },
    });
  }

  private async markLeadAsAssigned(
    tx: Prisma.TransactionClient,
    leadId: string,
    advisorId: string,
  ) {
    return tx.lead.update({
      where: { id: leadId },
      data: {
        status: LeadStatus.ASSIGNED,
        assignedTo: advisorId,
      },
    });
  }
}
