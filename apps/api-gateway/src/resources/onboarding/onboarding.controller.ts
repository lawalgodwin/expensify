import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { OnboardingService } from './onboarding.service';
import {
  CreateOnboardingDto,
  OnboardingCompletionDto,
  OnboardingContinuityDto,
  OnboardingStartDto,
  OnGoingOnboardingAccountConfirmationDto,
  OnGoingOnboardingDetailFetchDto,
  Step1Dto,
  Step2Dto,
  Step3Dto,
  Step4Dto,
} from './dtos/create-onboarding.dto';
import { ApiOperation } from '@nestjs/swagger';
import { ValidationException } from '@app/common/exceptions/validation.exception';
import { SkipResponseInterceptor } from '@app/common/decorators';

@Controller('onboardings')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Post('pre-fetch')
  @HttpCode(HttpStatus.OK)
  @HttpCode(HttpStatus.NOT_FOUND)
  @ApiOperation({
    summary: 'Confirm if an oboarding is ongoing or a new onboarding',
  })
  confirmExistingOnboarding(
    @Body() dto: OnGoingOnboardingAccountConfirmationDto,
  ) {
    return this.onboardingService.confirmOnboardingExists(dto);
  }

  @Post('fetch')
  @HttpCode(HttpStatus.OK)
  @HttpCode(HttpStatus.NOT_FOUND)
  @ApiOperation({
    summary: 'Fetch details of the existing onboarding',
  })
  fetchExistingOnboarding(@Body() dto: OnGoingOnboardingDetailFetchDto) {
    return this.onboardingService.fetchExitingOnboardingByEmailOtp(dto);
  }

  @Post('start')
  @ApiOperation({
    summary: 'Start a new onboarding process as a first-timer (step 0)',
  })
  startOnboarding(@Body() step0Dto: CreateOnboardingDto) {
    return this.onboardingService.createNewOnboarding(step0Dto);
  }

  @Get(':onboardingId')
  @ApiOperation({ summary: 'Fetch an onboarding using its ID' })
  findOne(
    @Param(
      'onboardingId',
      new ParseUUIDPipe({
        exceptionFactory: (_errors) =>
          new ValidationException('Invalid onboarding id'),
      }),
    )
    onboardingId: string,
  ) {
    return this.onboardingService.findOnboardingBy(onboardingId);
  }

  @Patch(':onboardingId')
  @ApiOperation({ summary: 'Update an onboarding' })
  update(
    @Param(
      'onboardingId',
      new ParseUUIDPipe({
        exceptionFactory: (_errors) =>
          new ValidationException('Invalid onboarding id'),
      }),
    )
    onboardingId: string,
    @Body() updateOnboardingDto: OnboardingContinuityDto,
  ) {
    return this.onboardingService.update(onboardingId, updateOnboardingDto);
  }

  @Patch(':onboardingId/company-details')
  @ApiOperation({ summary: 'Set up company details (step 1)' })
  onboardCompanyDetails(
    @Param('onboardingId') onboardingId: string,
    @Body() companyDetailDto: Step1Dto,
  ) {
    return this.onboardingService.addCompanyDetails(
      onboardingId,
      companyDetailDto,
    );
  }

  @Patch(':onboardingId/leaders')
  @ApiOperation({ summary: 'Onbard leaders and controlling officers (step 2)' })
  onboardLeaders(
    @Param('onboardingId') onboardingId: string,
    @Body() leaders: Step2Dto,
  ) {
    return this.onboardingService.onboardLeaders(onboardingId, leaders);
  }

  @Patch(':onboardingId/financial-pulse')
  @ApiOperation({ summary: 'Set up org financial pulse (step 3)' })
  setUpFinanicalPulse(
    @Param('onboardingId') onboardingId: string,
    @Body() pulseDto: Step3Dto,
  ) {
    return this.onboardingService.setUpFinanicalPulse(onboardingId, pulseDto);
  }

  @Patch(':onboardingId/products')
  @ApiOperation({ summary: 'Select product modules of interest (step 4)' })
  setUpProductModules(
    @Param('onboardingId') onboardingId: string,
    @Body() step4Dto: Step4Dto,
  ) {
    return this.onboardingService.addProductModules(onboardingId, step4Dto);
  }

  @Patch(':onboardingId/complete')
  @ApiOperation({ summary: 'Complete the onboarding process' })
  completeOnboarding(
    @Param('onboardingId') onboardingId: string,
    // @Body() completionDto: OnboardingCompletionDto,
  ) {
    return this.onboardingService.completeOnboarding(onboardingId);
  }

  @Get()
  @SkipResponseInterceptor()
  @ApiOperation({ summary: 'Fetch all onboardings' })
  async findAll() {
    const { data, meta } = await this.onboardingService.fetchAllOnbaordings();
    return {
      message: 'ok',
      status: HttpStatus.OK,
      data,
      meta,
    };
  }

  @Delete(':onboardingId')
  @ApiOperation({ summary: 'Delete an onboarding' })
  remove(
    @Param(
      'onboardingId',
      new ParseUUIDPipe({
        exceptionFactory: (_errors) =>
          new ValidationException('Invalid onboarding id'),
      }),
    )
    id: string,
  ) {
    return this.onboardingService.remove(id);
  }
}
