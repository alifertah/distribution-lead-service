import { Test, TestingModule } from '@nestjs/testing';
import { LeadStatus, LeadType } from '@prisma/client';
import { DistributionController } from './distribution.controller';
import { DistributionService } from './distribution.service';
import { AssignLeadDto } from './dto/assign-lead.dto';

describe('DistributionController', () => {
  let controller: DistributionController;
  let distributionService: { assignLead: jest.Mock };

  beforeEach(async () => {
    distributionService = {
      assignLead: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DistributionController],
      providers: [
        {
          provide: DistributionService,
          useValue: distributionService,
        },
      ],
    }).compile();

    controller = module.get<DistributionController>(DistributionController);
  });

  it('forwards dto to service and returns assignment payload', async () => {
    const dto: AssignLeadDto = {
      leadId: '2e4ee916-2d24-4d85-a8f0-58ce90f4df46',
      type: LeadType.AUTO,
    };
    distributionService.assignLead.mockResolvedValue({
      leadId: dto.leadId,
      advisorId: '4556ceab-8f6f-4523-8ccc-74ea598ca6ac',
      status: LeadStatus.ASSIGNED,
    });

    const result = await controller.assign(dto);

    expect(distributionService.assignLead).toHaveBeenCalledWith(dto.leadId, dto.type);
    expect(result).toEqual({
      leadId: dto.leadId,
      advisorId: '4556ceab-8f6f-4523-8ccc-74ea598ca6ac',
      status: LeadStatus.ASSIGNED,
    });
  });
});
