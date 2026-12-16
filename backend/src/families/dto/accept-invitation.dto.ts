import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AcceptInvitationDto {
  @ApiProperty({
    description: 'ID do convite',
    example: '64a123456789abcdef012345',
  })
  @IsString()
  @IsNotEmpty()
  invitationId: string;
}
