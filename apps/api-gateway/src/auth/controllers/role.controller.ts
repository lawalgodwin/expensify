import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RoleService } from '../services/role.service';
import { CurrentUser, SkipResponseInterceptor } from '@app/common/decorators';
import { RoleCreateDto, RoleQueryDto, RoleUpdateDto } from '../dtos/role.dto';
import { User } from '@app/common/entities';

@Controller('roles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new role for the company' })
  async createRole(
    @CurrentUser() currentUser: any,
    @Body() dto: RoleCreateDto,
  ) {
    return this.roleService.createRole(currentUser, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all roles for the company' })
  @SkipResponseInterceptor()
  async companyRoles(
    @CurrentUser() currentUser: User,
    @Query(new ValidationPipe({ transform: true })) query: RoleQueryDto,
  ) {
    const { type } = query;
    const { data, meta } = await this.roleService.allRoles(
      {
        where: { company: { companyId: currentUser.company.companyId } },
        relations: { users: true, createdBy: true },
        loadEagerRelations: false,
      },
      type,
    );
    return {
      message: 'ok',
      status: HttpStatus.OK,
      data,
      meta,
    };
  }

  @Get(':roleId')
  @ApiOperation({ summary: 'Fetch a specific role by ID for the company' })
  async fetchACompanyRole(
    @CurrentUser() currentUser: User,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ) {
    return this.roleService.getRoleBy({
      where: { company: { companyId: currentUser.company.companyId }, roleId },
      relations: { permissions: true, users: true, createdBy: true },
    });
  }

  @Patch(':roleId')
  @ApiOperation({ summary: 'Update a specific role by ID for the company' })
  async updateACompanyRole(
    @CurrentUser() currentUser: User,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body() dto: RoleUpdateDto,
  ) {
    return this.roleService.updateRole(
      {
        where: {
          company: { companyId: currentUser.company.companyId },
          roleId,
        },
      },
      dto,
    );
  }

  @Delete(':roleId')
  @ApiOperation({ summary: 'Delete a specific role by ID for the company' })
  async deleteACompanyRole(
    @CurrentUser() currentUser: User,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ) {
    return this.roleService.deleteRole({
      company: { companyId: currentUser.company.companyId },
      roleId,
    });
  }
}
