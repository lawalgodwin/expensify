import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { PolicyService } from './policy.service';
import { UpdatePolicyDto } from './dto/update-policy.dto';
import type { PolicyManageActionType } from './dto/update-policy.dto';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CurrentUser, SkipResponseInterceptor } from '@app/common/decorators';
import { User } from '@app/common/entities';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CreatePolicyDto } from '@app/common/dto/policy.dto';

@Controller('policy')
@ApiBearerAuth()
export class PolicyController {
  constructor(private readonly policyService: PolicyService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new policy' })
  @UseGuards(JwtAuthGuard)
  create(
    @CurrentUser() authUser: User,
    @Body() createPolicyDto: CreatePolicyDto,
  ) {
    return this.policyService.createNewExpensePolicy(authUser, createPolicyDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all policies' })
  @SkipResponseInterceptor()
  @UseGuards(JwtAuthGuard)
  async findAll(@CurrentUser() authUser: User) {
    const companyId = authUser.company.companyId;
    const { data, meta } = await this.policyService.findAllExpensePolicies({
      where: { company: { companyId } },
      relations: { createdBy: true },
    });
    return { message: 'ok', status: HttpStatus.OK, data, meta };
  }

  @Get(':policyId')
  @ApiOperation({ summary: 'Get a policy by ID' })
  @UseGuards(JwtAuthGuard)
  findOne(@Param('policyId') policyId: string, @CurrentUser() authUser: User) {
    const companyId = authUser.company.companyId;
    return this.policyService.findExpensePolicy({
      where: { policyId: policyId, company: { companyId } },
      relations: {
        applicableRoles: true,
        approvers: true,
        expenseCategories: true,
      },
    });
  }

  @Patch(':policyId')
  @ApiOperation({ summary: 'Update a policy by ID' })
  update(
    @Param('policyId', ParseUUIDPipe) policyId: string,
    @Body() updatePolicyDto: UpdatePolicyDto,
  ) {
    return this.policyService.updateExpensePolicy(policyId, updatePolicyDto);
  }

  @Delete(':policyId')
  @ApiOperation({ summary: 'Delete a policy by ID' })
  remove(@Param('policyId', ParseUUIDPipe) policyId: string) {
    return this.policyService.removeExpensePolicy(+policyId);
  }

  @Patch(':policyId/:action')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Activate | Deactivate a policy by ID' })
  approveOrRejectPolicy(
    @Param('policyId', ParseUUIDPipe) policyId: string,
    @Param('action') action: PolicyManageActionType,
    @CurrentUser() authUser: User,
  ) {
    return this.policyService.approveOrRejectPolcy(authUser, policyId, action);
  }
}
