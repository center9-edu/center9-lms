import { Body, Controller, Get, HttpCode, Ip, Post, Res } from '@nestjs/common';
import { parseBody } from '../parse-body.js';
import { AllowPendingPasswordChange, CurrentSession, Public } from './auth.decorators.js';
import { changePasswordSchema, loginSchema } from './auth.dto.js';
import type { AuthContext, SessionUserDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { SESSION_COOKIE, sessionCookieOptions } from './session-cookie.js';
import type { CookieResponse } from './session-cookie.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  // The token goes only into an httpOnly cookie; the body carries the user, never the token.
  async login(@Body() body: unknown, @Ip() ip: string, @Res({ passthrough: true }) res: CookieResponse): Promise<SessionUserDto> {
    const { username, password } = parseBody(loginSchema, body);
    const { token, user } = await this.auth.login(username, password, ip);
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    return user;
  }

  @AllowPendingPasswordChange()
  @Get('me')
  me(@CurrentSession() session: AuthContext): SessionUserDto {
    return session.user;
  }

  @AllowPendingPasswordChange()
  @Post('logout')
  @HttpCode(204)
  async logout(@CurrentSession() session: AuthContext, @Res({ passthrough: true }) res: CookieResponse): Promise<void> {
    await this.auth.logout(session);
    res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions(), maxAge: undefined });
  }

  @AllowPendingPasswordChange()
  @Post('password')
  @HttpCode(204)
  changePassword(@CurrentSession() session: AuthContext, @Body() body: unknown): Promise<void> {
    const { currentPassword, newPassword } = parseBody(changePasswordSchema, body);
    return this.auth.changePassword(session, currentPassword, newPassword);
  }
}
