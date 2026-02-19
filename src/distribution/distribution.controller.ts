import { Body, Controller, Post } from '@nestjs/common';
import { LeadStatus } from '@prisma/client';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { DistributionService } from './distribution.service';
import { AssignLeadDto } from './dto/assign-lead.dto';

class AssignLeadResponseDto {
  @ApiProperty({ example: '2e4ee916-2d24-4d85-a8f0-58ce90f4df46' })
  leadId: string;

  @ApiProperty({ example: '4556ceab-8f6f-4523-8ccc-74ea598ca6ac' })
  advisorId: string;

  @ApiProperty({ enum: LeadStatus, example: LeadStatus.ASSIGNED })
  status: LeadStatus;
}

@ApiTags('distribution')
@Controller('distribution')
export class DistributionController {
  constructor(private readonly service: DistributionService) {}

  @Post('assign')
  @ApiOperation({
    summary: 'Assign a NEW lead to the best eligible advisor',
    description:
      'Atomic assignment using row locks and transaction. Priority: activeLeadCount ASC, todayAssignedCount ASC, oldest updatedAt ASC.',
  })
  @ApiBody({ type: AssignLeadDto })
  @ApiOkResponse({ type: AssignLeadResponseDto })
  @ApiNotFoundResponse({ description: 'Lead not found' })
  @ApiBadRequestResponse({
    description:
      'Lead is not NEW, lead type mismatch, already assigned, or no eligible advisor found',
  })
  assign(@Body() dto: AssignLeadDto) {
    return this.service.assignLead(dto.leadId, dto.type);
  }
}
