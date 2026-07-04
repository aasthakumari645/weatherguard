import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '../users/users.module';
import { WeatherModule } from '../weather/weather.module';
import { TelegramModule } from '../telegram/telegram.module';
import { AlertLog, AlertLogSchema } from './alert-log.schema';
import { AlertsService } from './alerts.service';

@Module({
  imports: [
    UsersModule,
    WeatherModule,
    TelegramModule,
    MongooseModule.forFeature([{ name: AlertLog.name, schema: AlertLogSchema }]),
  ],
  providers: [AlertsService],
  exports: [AlertsService],
})
export class AlertsModule {}
