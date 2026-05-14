import { CreatePolicyDto } from '@app/common/dto/policy.dto';
import { PartialType } from '@nestjs/swagger';

export type PolicyManageActionType = 'approve' | 'reject';

export class UpdatePolicyDto extends PartialType(CreatePolicyDto) {}
