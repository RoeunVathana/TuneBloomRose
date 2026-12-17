import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthService } from './auth.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('providers')
  getProviders() {
    return {
      google: this.authService.isGoogleConfigured(),
      passwordResetEmail: this.authService.isPasswordResetEmailConfigured(),
    };
  }

  @Get('google')
  startGoogleAuth(@Query('origin') origin: string | undefined, @Res() res: Response) {
    if (!this.authService.isGoogleConfigured()) {
      const fallback = this.authService.getDefaultFrontendUrl();
      res.redirect(`${fallback}/login?error=google_not_configured`);
      return;
    }

    const url = this.authService.buildGoogleAuthorizationUrl(origin);
    res.redirect(url);
  }

  @Get('google/callback')
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Res() res: Response,
  ) {
    const fallback = this.authService.getDefaultFrontendUrl();

    if (oauthError || !code || !state) {
      res.redirect(`${fallback}/login?error=google_cancelled`);
      return;
    }

    try {
      const { accessToken, frontendUrl } = await this.authService.handleGoogleCallback(code, state);
      res.redirect(`${frontendUrl}/auth/callback#token=${encodeURIComponent(accessToken)}`);
    } catch {
      res.redirect(`${fallback}/login?error=google_auth_failed`);
    }
  }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  requestPasswordReset(@Body() dto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.authService.getProfile(user.id);
  }
}
