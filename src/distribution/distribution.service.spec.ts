import { Test, TestingModule } from '@nestjs/testing';
import { LeadStatus, LeadType, Prisma } from '@prisma/client';
import { DistributionService } from './distribution.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('DistributionService', () => {
  let service: DistributionService;
  let prisma: {
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DistributionService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<DistributionService>(DistributionService);
  });

  it('assigns lead to best eligible advisor and increments counters', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          { id: 'lead-1', status: LeadStatus.NEW, type: LeadType.AUTO, assignedTo: null },
        ])
        .mockResolvedValueOnce([
          { id: 'advisor-2', dailyQuota: 10, todayAssignedCount: 1, activeLeadCount: 0 },
        ]),
      advisor: {
        update: jest.fn().mockResolvedValue(undefined),
      },
      lead: {
        update: jest.fn().mockResolvedValue({
          id: 'lead-1',
          status: LeadStatus.ASSIGNED,
          assignedTo: 'advisor-2',
        }),
      },
    };

    prisma.$transaction.mockImplementation(
      async (
        fn: (trx: typeof tx) => Promise<unknown>,
        _options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
      ) => fn(tx),
    );

    const result = await service.assignLead('lead-1', LeadType.AUTO);

    expect(result).toEqual({
      leadId: 'lead-1',
      advisorId: 'advisor-2',
      status: LeadStatus.ASSIGNED,
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.advisor.update).toHaveBeenCalledWith({
      where: { id: 'advisor-2' },
      data: {
        todayAssignedCount: { increment: 1 },
        activeLeadCount: { increment: 1 },
      },
    });
    expect(tx.lead.update).toHaveBeenCalledWith({
      where: { id: 'lead-1' },
      data: { status: LeadStatus.ASSIGNED, assignedTo: 'advisor-2' },
    });
    expect(prisma.$transaction.mock.calls[0][1]).toMatchObject({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('throws NotFoundException when lead does not exist', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([]),
      advisor: { update: jest.fn() },
      lead: { update: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (fn: (trx: typeof tx) => Promise<unknown>) =>
      fn(tx),
    );

    await expect(service.assignLead('missing', LeadType.AUTO)).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException when lead is not NEW', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([
        { id: 'lead-1', status: LeadStatus.ASSIGNED, type: LeadType.AUTO, assignedTo: 'a1' },
      ]),
      advisor: { update: jest.fn() },
      lead: { update: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (fn: (trx: typeof tx) => Promise<unknown>) =>
      fn(tx),
    );

    await expect(service.assignLead('lead-1', LeadType.AUTO)).rejects.toThrow(BadRequestException);
  });

  it('throws BadRequestException when no eligible advisor is available', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          { id: 'lead-1', status: LeadStatus.NEW, type: LeadType.AUTO, assignedTo: null },
        ])
        .mockResolvedValueOnce([]),
      advisor: { update: jest.fn() },
      lead: { update: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (fn: (trx: typeof tx) => Promise<unknown>) =>
      fn(tx),
    );

    await expect(service.assignLead('lead-1', LeadType.AUTO)).rejects.toThrow(BadRequestException);
  });
});
