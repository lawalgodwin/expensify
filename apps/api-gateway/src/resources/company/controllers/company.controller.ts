import {
  Controller,
  Get,
  Param,
  Delete,
  ParseUUIDPipe,
  HttpStatus,
  BadRequestException,
  UploadedFile,
  UseInterceptors,
  HttpCode,
  UseGuards,
  Post,
  Body,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from '../../users/users.service';
import { CompanyService } from '../services/company.service';
import { CurrentUser, SkipResponseInterceptor } from '@app/common/decorators';
import { ImportService } from '../services/import.service';
import { User } from '@app/common/entities';
import { JwtAuthGuard } from 'apps/api-gateway/src/auth/guards/jwt-auth.guard';
import { BulkCreateUsersDto } from '../dto/create-company.dto';
import { ReportService } from '../../expense/services/report.service';
import { IsNull, Not } from 'typeorm';
import { Multer } from 'multer';
import {
  AdminInvitationDto,
  AdminsInvitationDto,
  EmployeesInvitationDto,
} from '../../users/dto/create-user.dto';
import {
  CreateExpenseCategoryDto,
  CreateExpensePolicyDto,
} from '../../expense/dto/expense-category.dto';
import { CategorySearchDto } from '../dto/search.dto';

@Controller('companies')
@ApiBearerAuth()
export class CompanyController {
  constructor(
    private readonly companyService: CompanyService,
    private readonly userService: UsersService,
    private readonly importService: ImportService,
    private readonly reportService: ReportService,
  ) {}

  @Get()
  @SkipResponseInterceptor()
  @ApiOperation({ summary: 'Fetch all companies' })
  async findAll() {
    const { data, meta } = await this.companyService.findAll();
    return {
      message: 'ok',
      status: HttpStatus.OK,
      data,
      meta,
    };
  }

  // @Get(':email')
  // @ApiOperation({ summary: 'Retrieve a company by user email' })
  // findOneByUserEmail(@Param('email') email: string) {
  //   return this.userService.findOne({where: {email}, relations: ['company']});
  // }

  @Get(':companyId')
  @ApiOperation({ summary: 'Fetch a company using its ID' })
  findOne(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.companyService.findOne({
      where: { companyId },
    });
  }

  @Delete(':companyId')
  @ApiOperation({ summary: 'Remove a company using its ID' })
  remove(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.companyService.hardDelete(companyId);
  }

  @Post('logo')
  @ApiOperation({ summary: 'Upload or update company logo' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ description: 'Company logo upload', type: BulkCreateUsersDto })
  @UseInterceptors(FileInterceptor('file'))
  @UseGuards(JwtAuthGuard)
  async uploadCompanyLogo(
    @CurrentUser() currentUser: User,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException(
        'Image file is required in form field "file"',
      );
    }

    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Invalid file type; expected an image');
    }

    return this.companyService.uploadCompanyLogo(currentUser, file);
  }

  @Get('expense/categories')
  @ApiOperation({ summary: 'Fetch company expense categories' })
  @UseGuards(JwtAuthGuard)
  companyExpenseCategories(
    @CurrentUser() currentUser: User,
    @Query(new ValidationPipe({ transform: true })) filter: CategorySearchDto,
  ) {
    const companyId = currentUser.company.companyId;
    const { withPolicies } = filter;
    return this.companyService.fetchCompanyExpenseCategories(
      companyId,
      withPolicies,
    );
  }

  @Post('expense/categories')
  @ApiOperation({ summary: 'Create company expense categories' })
  @UseGuards(JwtAuthGuard)
  createCompanyExpenseCategories(
    @CurrentUser() currentUser: User,
    @Body() dto: CreateExpenseCategoryDto,
  ) {
    return this.companyService.createCompanyExpenseCategory(currentUser, dto);
  }

  @Post('expense/policies')
  @ApiOperation({ summary: 'Create company expense policy/policies' })
  @UseGuards(JwtAuthGuard)
  createCompanyExpensePolicies(
    @CurrentUser() currentUser: User,
    @Body() dto: CreateExpensePolicyDto,
  ) {
    return this.companyService.createCompanyExpensePolicy(currentUser, dto);
  }

  @Get('expense/reports')
  @SkipResponseInterceptor()
  @ApiOperation({ summary: 'Fetch company expense reports' })
  @UseGuards(JwtAuthGuard)
  async companyExpenseReports(@CurrentUser() currentUser: User) {
    const companyId = currentUser.company.companyId;
    const { data, meta } = await this.reportService.fetchExpenseReorts({
      where: {
        company: { companyId },
        reporter: Not(IsNull()),
      },
      relations: ['reporter', 'reporter.department', 'expenses'],
    });
    return {
      message: 'ok',
      status: HttpStatus.OK,
      data,
      meta,
    };
  }

  @Post('bulk/import')
  @ApiOperation({ summary: 'Bulk users/departments setup' })
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ description: 'Bult user import', type: BulkCreateUsersDto })
  @UseInterceptors(FileInterceptor('file'))
  @UseGuards(JwtAuthGuard)
  async uploadUsersCsv(
    @CurrentUser() currentUser: User,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException(
        'CSV file is required in form field "file"',
      );
    }

    if (
      file.mimetype !== 'text/csv' &&
      file.mimetype !== 'application/vnd.ms-excel'
    ) {
      throw new BadRequestException('Invalid file type; expected CSV');
    }

    const result = await this.importService.importCsvBuffer(
      file.buffer,
      currentUser,
    );
    return result;
  }

  @Post('employees/invites')
  @ApiOperation({ summary: 'Bulk company employees invites' })
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async inviteEmployees(
    @CurrentUser() currentUser: User,
    @Body() dto: EmployeesInvitationDto,
  ) {
    return this.userService.inviteEmployees(currentUser, dto);
  }

  @Post('admins/invites')
  @ApiOperation({ summary: 'Bulk company admins invites' })
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async inviteAdmins(
    @CurrentUser() currentUser: User,
    @Body() dto: AdminsInvitationDto,
  ) {
    return this.userService.inviteAdmins(currentUser, dto);
  }

  @Get('expense/categories/:categoryId')
  @ApiOperation({ summary: 'Fetch a company expense category by its ID' })
  @UseGuards(JwtAuthGuard)
  async findCompanyExpenseCategory(
    @CurrentUser() currentUser: User,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
  ) {
    const companyId = currentUser.company.companyId;
    return this.companyService.findCompanyExpenseCategory(
      companyId,
      categoryId,
    );
  }
}
