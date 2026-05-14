import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  ParseUUIDPipe,
  HttpStatus,
} from '@nestjs/common';
import {
  CreateExpenseDto,
  CreateExpenseReportDto,
  ManualExpenseCreateDto,
} from '../dto/create-expense.dto';
import { ReportUpdateDto, UpdateExpenseDto } from '../dto/update-expense.dto';
import { ExpenseService } from '../services/expense.service';
import { FileInterceptor } from '@nestjs/platform-express';

import { Ollama } from 'ollama';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { messages } from '../prompts/expense.prompt';
import { CurrentUser, SkipResponseInterceptor } from '@app/common/decorators';
import { User } from '@app/common/entities';
import { JwtAuthGuard } from 'apps/api-gateway/src/auth/guards/jwt-auth.guard';
import { ReportService } from '../services/report.service';
import { ReportStatusEnum } from '@app/common/enums';

const ollama = new Ollama({ host: process.env.OLLAMA_BASE, fetch });
@Controller('reports')
@ApiTags('Expense Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class ExpenseController {
  constructor(
    private readonly expenseService: ExpenseService,
    private readonly reportService: ReportService,
  ) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ description: 'Expense Receipt upload', type: CreateExpenseDto })
  @UseInterceptors(FileInterceptor('image'))
  async upload(@UploadedFile() file: Express.Multer.File) {
    // console.log(await ollama.list())
    // console.log(await ollama.ps())
    const base64 = file.buffer.toString('base64');
    const { message, total_duration } = await ollama.chat({
      // model: 'deepseek-ocr',
      model: 'minicpm-v',
      messages: [...messages, { role: 'user', content: '', images: [base64] }],
      stream: false,
    });
    const obj = JSON.parse(message.content);
    // console.log(obj, total_duration/60000)
    return { result: obj };
  }

  @Post('manual')
  @ApiOperation({ summary: 'Create Manual Expense Report' })
  async createManualExpense(
    @Body() dto: CreateExpenseReportDto,
    @CurrentUser() currentUser: User,
  ) {
    return this.expenseService.createManualExpenseReport(currentUser, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get my expense reports' })
  @SkipResponseInterceptor()
  async myExpenseReports(@CurrentUser() currentUser: User) {
    const { data, meta } = await this.reportService.fetchExpenseReorts({
      where: {
        reporter: { userId: currentUser.userId },
        company: { companyId: currentUser.company.companyId },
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

  @Get(':reportId')
  @ApiOperation({ summary: 'Get expense report details' })
  fetchExpenseDetail(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.reportService.fetchExpenseReportById({
      where: {
        reportId: reportId,
        company: { companyId: currentUser.company.companyId },
        // reporter: { userId: currentUser.userId },
      },
    });
  }

  @Delete(':reportId')
  @ApiOperation({ summary: 'Delete an expense report' })
  deleteReport(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.reportService.deleteExpenseReport({
      where: {
        reportId: reportId,
        company: { companyId: currentUser.company.companyId },
        reporter: { userId: currentUser.userId },
      },
    });
  }

  @Patch(':reportId')
  @ApiOperation({ summary: 'Update/Edit an expense report' })
  editReport(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Body() dto: ReportUpdateDto,
    @CurrentUser() currentUser: User,
  ) {
    return this.reportService.editExpenseReport(
      {
        where: {
          reportId: reportId,
          company: { companyId: currentUser.company.companyId },
          reporter: { userId: currentUser.userId },
        },
      },
      dto,
    );
  }

  // @Patch(':reportId/expenses/:expenseId')
  // @ApiOperation({ summary: 'Update an expense item' })
  // update(
  //   @Param('reportId', ParseUUIDPipe) reportId: string,
  //   @Param('expenseId', ParseUUIDPipe) expenseId: string,
  //   @CurrentUser() currentUser: User,
  //   @Body() updateExpenseDto: UpdateExpenseDto,
  // ) {
  //   return this.expenseService.update(
  //     currentUser,
  //     reportId,
  //     expenseId,
  //     updateExpenseDto,
  //   );
  // }

  @Delete(':reportId/expenses/:expenseId')
  @ApiOperation({ summary: 'Delete an expense item' })
  remove(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.expenseService.remove({
      where: {
        expenseId: expenseId,
        report: {
          reportId: reportId,
          reporter: { userId: currentUser.userId },
          company: { companyId: currentUser.company.companyId },
        },
      },
    });
  }
}
