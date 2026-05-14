import {
  Controller,
  Get,
  Param,
  Post,
  Patch,
  Body,
  UseGuards,
  HttpStatus,
  Delete,
  ParseUUIDPipe,
} from '@nestjs/common';
import { DepartmentService } from '../services/department.service';
import {
  CurrentUser,
  RequiredPermissions,
  SkipResponseInterceptor,
} from '@app/common/decorators';
import { User } from '@app/common/entities';
import {
  DepartmentCreateDto,
  DepartmentEditDto,
} from '../dto/department-create.dto';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from 'apps/api-gateway/src/auth/guards/jwt-auth.guard';
import { PermissionGuard, PublicGuard } from '@app/common/guards';
import { DepartmentPermission } from '@app/common/enums/permissions.enum';

@Controller('departments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionGuard)
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @Post()
  @RequiredPermissions([DepartmentPermission.CREATE_DEPARTMENTS])
  @ApiOperation({ summary: 'Create a department' })
  async createDepartment(
    @CurrentUser() user: User,
    @Body() dto: DepartmentCreateDto,
  ) {
    return this.departmentService.createDepartment(user, dto);
  }

  @Get()
  @RequiredPermissions([DepartmentPermission.READ_DEPARTMENTS])
  @SkipResponseInterceptor()
  @ApiOperation({ summary: 'Fetch all departments in a company' })
  async fetchCompanyDepartments(@CurrentUser() user: User) {
    const { data, meta } = await this.departmentService.allDepartmantsInCompany(
      {
        where: { company: { companyId: user.company.companyId } },
        relations: { head: true, manager: true },
      },
    );
    return {
      message: 'ok',
      status: HttpStatus.OK,
      data,
      meta,
    };
  }

  @Get(':departmentId')
  @RequiredPermissions([DepartmentPermission.READ_DEPARTMENT])
  @ApiOperation({ summary: 'Get department details' })
  async departmentDetail(
    @CurrentUser() user: User,
    @Param('departmentId', ParseUUIDPipe) departmentId: string,
  ) {
    return this.departmentService.departmentDetail({
      where: { departmentId, company: { companyId: user.company.companyId } },
      relations: { manager: true, head: true, members: true, createdBy: true },
    });
  }

  @Patch(':departmentId')
  @RequiredPermissions([DepartmentPermission.UPDATE_DEPARTMENTS])
  @ApiOperation({ summary: 'Update/Edit department' })
  async updateDepartment(
    @CurrentUser() user: any,
    @Param('departmentId', ParseUUIDPipe) departmentId: string,
    @Body() dto: DepartmentEditDto,
  ) {
    const companyId = user.company.companyId;
    return this.departmentService.updateDepartment(
      {
        where: { company: { companyId }, departmentId },
        relations: { company: true },
      },
      dto,
    );
  }

  @Delete(':departmentId')
  @RequiredPermissions([DepartmentPermission.DELETE_DEPARTMENTS])
  @ApiOperation({ summary: 'Delete a department' })
  async deleteDepartment(
    @CurrentUser() user: any,
    @Param('departmentId', ParseUUIDPipe) departmentId: string,
  ) {
    return this.departmentService.deleteDepartment(user, departmentId);
  }
}
