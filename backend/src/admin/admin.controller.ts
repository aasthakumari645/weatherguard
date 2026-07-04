import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { UsersService } from '../users/users.service';
import { WeatherService } from '../weather/weather.service';
import { AlertsService } from '../alerts/alerts.service';
import { TelegramService } from '../telegram/telegram.service';
import { JwtAuthGuard, AdminGuard } from '../auth/guards';
import { UserDocument, UserStatus } from '../users/user.schema';

function serializeUser(u: UserDocument) {
  return {
    id: u._id.toString(),
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    provider: u.provider,
    isAdmin: !!u.isAdmin,
    status: u.status,
    city: u.city,
    reason: u.reason,
    telegramLinkCode: u.telegramLinkCode,
    telegramChatId: u.telegramChatId,
    telegramUsername: u.telegramUsername,
    alertsEnabled: u.alertsEnabled,
    approvedAt: u.approvedAt,
    approvedBy: u.approvedBy,
    lastAlertAt: u.lastAlertAt,
    createdAt: (u as any).createdAt,
  };
}

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly usersService: UsersService,
    private readonly weatherService: WeatherService,
    private readonly alertsService: AlertsService,
    private readonly telegramService: TelegramService,
  ) {}

  @Get('stats')
  async stats() {
    const counts = await this.usersService.countByStatus();
    const alertsSent = await this.alertsService.countTotalSent();
    return {
      pending: counts.pending,
      approved: counts.approved,
      rejected: counts.rejected,
      linked: counts.linked,
      alertsSent,
      botUsername: this.telegramService.getBotUsername(),
    };
  }

  @Get('users')
  async allUsers() {
    const users = await this.usersService.findAllForAdmin();
    return { users: users.map(serializeUser) };
  }

  @Get('users/pending')
  async pending() {
    const users = await this.usersService.findPending();
    return { users: users.map(serializeUser) };
  }

  @Post('users/:id/approve')
  async approve(@Param('id') id: string, @Req() req: Request) {
    const admin = req.user as UserDocument;
    const u = await this.usersService.setStatus(id, 'approved', admin.email);
    if (!u) throw new NotFoundException('User not found');
    await this.notifyStatusChange(u, 'approved');
    return { user: serializeUser(u) };
  }

  @Post('users/:id/reject')
  async reject(@Param('id') id: string) {
    const u = await this.usersService.setStatus(id, 'rejected');
    if (!u) throw new NotFoundException('User not found');
    await this.notifyStatusChange(u, 'rejected');
    return { user: serializeUser(u) };
  }

  @Post('users/:id/set-status')
  async setStatus(@Param('id') id: string, @Body() body: { status: UserStatus }) {
    if (!['pending', 'approved', 'rejected'].includes(body.status)) {
      throw new BadRequestException('Invalid status');
    }
    const u = await this.usersService.setStatus(id, body.status);
    if (!u) throw new NotFoundException('User not found');
    await this.notifyStatusChange(u, body.status);
    return { user: serializeUser(u) };
  }

  private async notifyStatusChange(user: UserDocument, status: UserStatus) {
    if (!user.telegramChatId) return; // no linked chat — silently skip
    if (status === 'pending') return; // no need to notify on pending
    try {
      const message =
        status === 'approved'
          ? [
              `*WeatherGuard — Access Approved* ✅`,
              ``,
              `Your access for *${user.city || 'your city'}* has been authorised.`,
              `You will start receiving weather alerts every 6 hours.`,
            ].join('\n')
          : [
              `*WeatherGuard — Access Rejected* ⛔`,
              ``,
              `Your request for *${user.city || 'your city'}* has been declined by an administrator.`,
              `Automatic alerts have been paused. You may resubmit a new request from the dashboard.`,
            ].join('\n');
      await this.telegramService.sendMessage(user.telegramChatId, message);
    } catch (e) {
      // best-effort — don't fail the admin action if Telegram is down
    }
  }

  @Get('users/:id/weather')
  async userWeather(@Param('id') id: string) {
    const u = await this.usersService.findById(id);
    if (!u) throw new NotFoundException('User not found');
    if (!u.city) throw new BadRequestException('User has no city set');
    const weather = await this.weatherService.getCurrentByCity(u.city);
    return { user: serializeUser(u), weather };
  }

  @Get('alerts/logs')
  async logs() {
    const logs = await this.alertsService.listRecentLogs(200);
    return { logs };
  }

  @Post('alerts/run-now')
  async runNow() {
    const result = await this.alertsService.runAlertsForAllApproved();
    return result;
  }
}
