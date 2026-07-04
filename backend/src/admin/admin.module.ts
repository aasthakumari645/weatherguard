import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { WeatherModule } from '../weather/weather.module';
import { AlertsModule } from '../alerts/alerts.module';
import { TelegramModule } from '../telegram/telegram.module';
import { AuthModule } from '../auth/auth.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [UsersModule, WeatherModule, AlertsModule, TelegramModule, AuthModule],
  controllers: [AdminController],
})
export class AdminModule {}
