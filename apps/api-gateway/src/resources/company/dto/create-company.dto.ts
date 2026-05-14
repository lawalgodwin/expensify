import { ApiProperty } from '@nestjs/swagger';

export class CreateCompanyDto {}

export class BulkCreateUsersDto {
  @ApiProperty({
    description: 'Bulk users create CSV',
    type: 'string',
    format: 'binary',
  })
  file?: any;
}
