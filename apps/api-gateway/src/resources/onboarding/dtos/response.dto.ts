import { Onboarding } from '@app/common/entities/onboarding.entity';
import { OmitType } from '@nestjs/swagger';

export class AllOnboardingsDto extends OmitType(Onboarding, [
  'company',
] as const) {}
