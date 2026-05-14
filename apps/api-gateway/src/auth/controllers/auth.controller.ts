import {
  Controller,
  Post,
  UseGuards,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  Body,
  UnauthorizedException,
  Get,
  Patch,
} from '@nestjs/common';
import { LocalAuthGuard } from '../guards/local-auth.guard';
import type { Request, Response } from 'express';
import { SessionService } from '../services/session.service';
import { ApiBearerAuth, ApiCookieAuth, ApiOperation } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { LoginDto } from '../dtos/login.dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { AuthService } from '../services/auth.service';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
} from '@app/common/constants';
import {
  PasswordChangeDto,
  PasswordResetDto,
  PasswordResetRequestDto,
} from '../dtos/auth.dto';
import { CurrentUser } from '@app/common/decorators';
import { User } from '@app/common/entities';

@Controller('auth')
@ApiBearerAuth()
export class AuthController {
  constructor(
    private authService: AuthService,
    private sessions: SessionService,
    private configService: ConfigService,
  ) {}

  @UseGuards(LocalAuthGuard)
  @Post('login')
  @ApiOperation({ summary: 'Logs in a user' })
  async login(
    @Body() _loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = req.user as any;
    const meta = {
      ip: req.ip ?? '',
      ua: req.get('user-agent') ?? '',
    };
    const { accessToken, refreshToken } = await this.authService.login(
      user,
      meta,
    );
    // set refresh token cookie (HttpOnly)
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      secure: true,
      // secure: process.env.NODE_ENV === 'production',
      sameSite: 'none',
      // sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge:
        this.configService.getOrThrow<number>('REFRESH_TOKEN_EXPIRES_SEC') *
        1000,
      path: '/auth/refresh', // limit send only to refresh endpoint (optional). If login and refresh endpoints both on same origin, might set to '/'
    });
    res.cookie(ACCESS_TOKEN_COOKIE_NAME, accessToken, {
      httpOnly: true, // not accessible via JS
      secure: true,
      // secure: process.env.NODE_ENV === 'production',
      sameSite: 'none',
      // sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge:
        this.configService.getOrThrow<number>('ACCESS_TOKEN_EXPIRES_SEC') *
        1000,
      path: '/events', // accessible to endpoints that need it
    });
    return { accessToken, user };
  }

  @Post('refresh')
  @ApiCookieAuth(REFRESH_TOKEN_COOKIE_NAME)
  @ApiOperation({ summary: 'Refreshes access token using refresh token' })
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (!token) return res.status(401).json({ message: 'No refresh token' });

    // token format: sessionId.userId.rawSecret
    const parts = token.split('.');
    if (parts.length < 3) {
      await this.handleFailedRefreshAttempt(parts[1]); // best effort
      return res.status(401).json({ message: 'Malformed token' });
    }
    const sessionId = parts[0];
    const userId = parts[1];
    const rawSecret = parts.slice(2).join('.');

    // verify
    const verify = await this.sessions.verifySession(
      sessionId,
      userId,
      rawSecret,
    );

    if (!verify.ok) {
      // reuse or missing: revoke all sessions for the user if possible
      // If not_found we still have userId so revoke all
      try {
        await this.sessions.revokeAllSessions(userId);
      } catch (e) {
        // ignore
      }
      throw new UnauthorizedException('Invalid refresh token');
    }

    // rotate: create new session and delete old one
    const meta = { ip: req.ip ?? '', ua: req.get('user-agent') ?? '' };
    const newRefreshToken = await this.sessions.rotateSession(
      sessionId,
      userId,
      meta,
    );

    // issue new access token
    const newAccessToken = await this.issueNewAccessToken(userId);

    // set cookie with rotated token
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'none',
      maxAge:
        this.configService.getOrThrow<number>('REFRESH_TOKEN_EXPIRES_SEC') *
        1000,
      path: '/auth/refresh',
    });

    return { accessToken: newAccessToken };
  }
  @Post('logout')
  @ApiOperation({ summary: 'Logs out the current user' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const sessionId = req.cookies?.sessionid;
    if (sessionId) await this.sessions.deleteSession(sessionId);
    res.clearCookie('sessionid');
    return { ok: true };
  }

  // revoke all sessions for user (logout everywhere)
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logs out the current user from all devices' })
  @UseGuards(JwtAuthGuard)
  async logoutAll(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // require Authorization (bearer token) or otherwise ascertain current user; protect this route with JwtAuthGuard
    const user = (req as any).user;
    if (!user?.userId) throw new UnauthorizedException('Unauthorized');

    await this.sessions.revokeAllSessions(user.userId);
    res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, { path: '/auth/refresh' });
    return { ok: true };
  }

  @Get('permissions')
  @ApiOperation({ summary: 'All Permissions' })
  async allPermissions() {
    return this.authService.getAllPermissions();
  }

  @Patch('password/update')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update password' })
  async updatePassword(
    @Body() dto: PasswordChangeDto,
    @CurrentUser() user: User,
  ) {
    return this.authService.updateOrChangePassword(user, dto);
  }

  @Post('password/reset/initiate')
  @ApiOperation({ summary: 'Initiate Password reset/forget token request' })
  async resetPassword(@Body() dto: PasswordResetRequestDto) {
    return this.authService.sendPasswordResetEmail(dto.email);
  }

  @Patch('password/reset/complete')
  @ApiOperation({ summary: 'Complete password reset' })
  async completeResetPassword(@Body() dto: PasswordResetDto) {
    return this.authService.completePasswordReset(dto);
  }

  private async handleFailedRefreshAttempt(userId?: string) {
    if (!userId) return;
    try {
      await this.sessions.revokeAllSessions(userId);
    } catch (e) {
      // ignore
    }
  }

  private async issueNewAccessToken(userId: string) {
    const payload = { sub: userId };
    const accessToken = await this.authService.login(payload);
    return accessToken;
  }
}
