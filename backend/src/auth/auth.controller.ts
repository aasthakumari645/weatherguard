import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Request, Response } from 'express';
import { UsersService } from '../users/users.service';
import { UserDocument } from '../users/user.schema';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards';
import { TelegramService } from '../telegram/telegram.service';

class DevLoginDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsIn(['google', 'github', 'dev'])
  provider?: 'google' | 'github' | 'dev';
}

class RequestAccessDto {
  @IsString()
  @MaxLength(80)
  city: string;

  @IsString()
  @MaxLength(500)
  reason: string;
}

function serialize(user: UserDocument, extras: { botUsername?: string } = {}) {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    provider: user.provider,
    isAdmin: !!user.isAdmin,
    status: user.status,
    city: user.city,
    reason: user.reason,
    telegramLinkCode: user.telegramLinkCode,
    telegramChatId: user.telegramChatId,
    telegramUsername: user.telegramUsername,
    alertsEnabled: user.alertsEnabled,
    botUsername: extras.botUsername,
  };
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
    private readonly telegramService: TelegramService,
  ) {}

  private frontendUrl(): string {
    return process.env.FRONTEND_URL || '/';
  }

  private isOAuthConfigured(provider: 'google' | 'github'): boolean {
    if (provider === 'google') {
      return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
    }
    return !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  }

  // ---------------- Google OAuth ----------------
  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleLogin() {
    // Guard triggers redirect
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const user = req.user as UserDocument;
    const token = this.authService.sign(user);
    res.redirect(`${this.frontendUrl()}/oauth/callback?token=${encodeURIComponent(token)}`);
  }

  // ---------------- GitHub OAuth ----------------
  @Get('github')
  @UseGuards(AuthGuard('github'))
  githubLogin() {
    // Guard triggers redirect
  }

  @Get('github/callback')
  @UseGuards(AuthGuard('github'))
  async githubCallback(@Req() req: Request, @Res() res: Response) {
    const user = req.user as UserDocument;
    const token = this.authService.sign(user);
    res.redirect(`${this.frontendUrl()}/oauth/callback?token=${encodeURIComponent(token)}`);
  }

  // ---------------- Config / Provider status ----------------
  @Get('providers')
  providers() {
    return {
      google: this.isOAuthConfigured('google'),
      github: this.isOAuthConfigured('github'),
      dev: (process.env.AUTH_DEV_LOGIN_ENABLED || 'true').toLowerCase() === 'true',
      botUsername: this.telegramService.getBotUsername(),
    };
  }

  // ---------------- Dev / Demo Login (JSON) ----------------
  // For preview & testing. Emulates a social login by provider + email.
  @Post('dev/login')
  async devLogin(@Body() dto: DevLoginDto) {
    if ((process.env.AUTH_DEV_LOGIN_ENABLED || 'true').toLowerCase() !== 'true') {
      throw new UnauthorizedException('Dev login is disabled');
    }
    const provider = dto.provider || 'dev';
    const user = await this.usersService.findOrCreateFromOAuth({
      provider,
      providerId: `dev:${dto.email.toLowerCase()}`,
      email: dto.email,
      name: dto.name,
    });
    const token = this.authService.sign(user);
    return {
      token,
      user: serialize(user, { botUsername: this.telegramService.getBotUsername() }),
    };
  }

  // ---------------- Current user ----------------
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: Request) {
    const user = req.user as UserDocument;
    return {
      user: serialize(user, { botUsername: this.telegramService.getBotUsername() }),
    };
  }

  // ---------------- Request Access ----------------
  @Post('me/request-access')
  @UseGuards(JwtAuthGuard)
  async requestAccess(@Req() req: Request, @Body() dto: RequestAccessDto) {
    const user = req.user as UserDocument;
    const updated = await this.usersService.submitAccessRequest(
      user._id.toString(),
      dto.city.trim(),
      dto.reason.trim(),
    );
    return {
      user: serialize(updated, { botUsername: this.telegramService.getBotUsername() }),
    };
  }

  // ---------------- Regenerate Telegram Link Code ----------------
  @Post('me/regenerate-link-code')
  @UseGuards(JwtAuthGuard)
  async regenerateLinkCode(@Req() req: Request) {
    const user = req.user as UserDocument;
    const updated = await this.usersService.regenerateLinkCode(user._id.toString());
    return {
      user: serialize(updated!, { botUsername: this.telegramService.getBotUsername() }),
    };
  }
}
