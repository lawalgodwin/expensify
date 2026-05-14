import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
  UseGuards,
  HttpStatus,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import { UsersService } from './users.service';
// import { InviteUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ApiBearerAuth, ApiOperation, ApiParam } from '@nestjs/swagger';
import { PermissionGuard } from '@app/common/guards';
import {
  CurrentUser,
  CurrentUserCompany,
  RequiredPermissions,
  SkipResponseInterceptor,
} from '@app/common/decorators';
import { UserPermission } from '@app/common/enums/permissions.enum';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { Company, User } from '@app/common/entities';
import {
  InvitationCodeVerificationDto,
  PasswordSetDto,
} from './dto/create-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { FindOptionsWhere, IsNull, Not } from 'typeorm';

@Controller('users')
@ApiBearerAuth()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // @Post()
  // @ApiOperation({ summary: 'Create a new user' })
  // create(
  //   @CurrentUser() currentUser: any,
  //   @Body() createUserDto: InviteUserDto,
  // ) {
  //   console.log(currentUser);
  //   return this.usersService.inviteSingleUser(currentUser, createUserDto);
  // }

  @Get()
  @RequiredPermissions([UserPermission.READ_USERS])
  @UseGuards(JwtAuthGuard, PermissionGuard)
  @SkipResponseInterceptor()
  @ApiOperation({ summary: 'Retrieve all users in a company' })
  async findAll(
    @CurrentUserCompany() company: Company,
    @Query(new ValidationPipe({ transform: true })) queryDto: UserQueryDto,
  ) {
    let { invited } = queryDto;
    const whereClause: FindOptionsWhere<User> = {
      company: { companyId: company.companyId },
      invitation: Not(IsNull()), // Default to invited users if invited is not specified
    };

    // if (invited === true) {
    //   whereClause.invitation = Not(IsNull()); // Only invited users (those with a non-null invitation code);
    // }
    if (invited === undefined) {
      delete whereClause.invitation; // Remove the invitation filter to return all users
    }
    if (invited === false) {
      whereClause.invitation = IsNull(); // Only non-invited users (those with a null invitation code);
    }
    // If invited is undefined, return all users (no filter applied)

    const { data, meta } = await this.usersService.findAll({
      where: { ...whereClause },
      relations: ['department', 'manager'],
      // relations: ['department', 'department.manager'],
    });

    return {
      message: 'ok',
      status: HttpStatus.OK,
      data,
      meta,
    };
  }

  // @Post('invite')
  // @UseGuards(JwtAuthGuard)
  // @ApiOperation({ summary: 'Invite a new user' })
  // inviteAUser(
  //   @CurrentUser() currentUser: any,
  //   @Body() createUserDto: InviteUserDto,
  // ) {
  //   return this.usersService.inviteSingleUser(currentUser, createUserDto);
  // }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Fetch my details' })
  async me(@CurrentUser() user: User) {
    return this.usersService.findOne({
      where: { userId: user.userId },
      relations: {
        villetoRole: true,
        department: true,
        manager: true,
        company: true,
      },
    });
  }

  @Get(':identifier')
  @ApiOperation({ summary: 'Retrieve a user by ID or email' })
  @ApiParam({
    name: 'identifier',
    description: 'Either the user ID (UUID) or email address',
    type: 'string',
  })
  async findOne(@Param('identifier') identifier: string) {
    // Check if the identifier is a UUID
    const isUUID =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        identifier,
      );

    if (isUUID) {
      // If it's a UUID, search by userId
      return this.usersService.findOne({
        where: { userId: identifier },
        relations: ['company', 'role'],
      });
    } else {
      // Otherwise, search by email
      await this.usersService.findOne({
        where: { email: identifier },
      });
      return 'success';
    }
  }

  @Patch(':userId')
  @ApiOperation({ summary: 'Update a user by ID' })
  update(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(userId, updateUserDto);
  }

  @Delete(':userId')
  @ApiOperation({ summary: 'Delete a user by ID' })
  remove(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.usersService.remove(userId);
  }

  @Post('invitation/password-set')
  @ApiOperation({ summary: 'Set a user password during invitation acceptance' })
  acceptIviteAndSetPassword(@Body() passwordSetDto: PasswordSetDto) {
    return this.usersService.setUserPassword(passwordSetDto);
  }

  @Post('invitation/verification')
  @ApiOperation({ summary: 'Verify user invitation code' })
  verifyUserInvitation(@Body() dto: InvitationCodeVerificationDto) {
    return this.usersService.validateUserInvitation(dto);
  }
}
