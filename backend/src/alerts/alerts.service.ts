import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UsersService } from '../users/users.service';
import { WeatherService, CurrentWeather } from '../weather/weather.service';
import { TelegramService } from '../telegram/telegram.service';
import { AlertLog, AlertLogDocument } from './alert-log.schema';

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly weatherService: WeatherService,
    private readonly telegramService: TelegramService,
    @InjectModel(AlertLog.name)
    private readonly alertLogModel: Model<AlertLogDocument>,
  ) {}

  // Every 6 hours: 00:00, 06:00, 12:00, 18:00 UTC
  @Cron('0 0 */6 * * *')
  async scheduledWeatherAlerts() {
    this.logger.log('Running scheduled weather alerts job (every 6h)');
    await this.runAlertsForAllApproved();
  }

  async runAlertsForAllApproved(): Promise<{
    sent: number;
    failed: number;
    total: number;
  }> {
    const users = await this.usersService.findApprovedForAlerts();
    let sent = 0;
    let failed = 0;

    // Cache weather per city to reduce API calls
    const weatherCache = new Map<string, CurrentWeather>();

    for (const user of users) {
      const cityKey = user.city.trim().toLowerCase();
      try {
        let weather = weatherCache.get(cityKey);
        if (!weather) {
          weather = await this.weatherService.getCurrentByCity(user.city);
          weatherCache.set(cityKey, weather);
        }
        const message = this.formatAlertMessage(weather);
        await this.telegramService.sendMessage(user.telegramChatId, message);
        await this.usersService.markAlertSent(user._id.toString());
        await this.alertLogModel.create({
          userId: user._id.toString(),
          email: user.email,
          city: user.city,
          chatId: user.telegramChatId,
          message,
          temperature: weather.temperature,
          description: weather.description,
          status: 'sent',
        });
        sent += 1;
      } catch (err: any) {
        failed += 1;
        this.logger.error(
          `Failed alert for ${user.email} / ${user.city}: ${err?.message}`,
        );
        await this.alertLogModel.create({
          userId: user._id.toString(),
          email: user.email,
          city: user.city,
          chatId: user.telegramChatId,
          status: 'failed',
          error: err?.message?.slice(0, 500),
        });
      }
    }
    return { sent, failed, total: users.length };
  }

  private formatAlertMessage(w: CurrentWeather): string {
    const time = new Date().toUTCString();
    return [
      `*WeatherGuard Alert — ${w.city}${w.country ? ', ' + w.country : ''}*`,
      '',
      `Conditions: *${w.description}*`,
      `Temperature: *${w.temperature}°C* (feels ${w.feelsLike}°C)`,
      `Humidity: ${w.humidity}%`,
      `Wind: ${w.windSpeed} m/s`,
      '',
      `\`${time}\``,
    ].join('\n');
  }

  async listRecentLogs(limit = 100): Promise<AlertLogDocument[]> {
    return this.alertLogModel
      .find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }

  async countTotalSent(): Promise<number> {
    return this.alertLogModel.countDocuments({ status: 'sent' });
  }
}
