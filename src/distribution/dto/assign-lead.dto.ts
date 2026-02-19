import { ApiProperty } from '@nestjs/swagger';
import { LeadType } from '@prisma/client';
import { IsEnum, IsUUID } from 'class-validator';

export class AssignLeadDto {
  @ApiProperty({ example: '2e4ee916-2d24-4d85-a8f0-58ce90f4df46' })
  @IsUUID()
  leadId: string;

  @ApiProperty({ enum: LeadType, example: LeadType.AUTO })
  @IsEnum(LeadType)
  type: LeadType;
}
