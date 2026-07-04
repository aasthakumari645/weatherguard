import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface CurrentWeather {
  city: string;
  country: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  description: string;
  icon: string;
  main: string;
}

@Injectable()
export class WeatherService {
  private readonly logger = new Logger(WeatherService.name);

  constructor(private readonly httpService: HttpService) {}

  async getCurrentByCity(city: string): Promise<CurrentWeather> {
    const apiKey = process.env.OPENWEATHER_API_KEY;
    const url = 'https://api.openweathermap.org/data/2.5/weather';
    const params = { q: city, appid: apiKey, units: 'metric' };

    const response = await firstValueFrom(
      this.httpService.get(url, { params, timeout: 10_000 }),
    );
    const d: any = response.data;
    return {
      city: d.name,
      country: d.sys?.country,
      temperature: Math.round(d.main?.temp),
      feelsLike: Math.round(d.main?.feels_like),
      humidity: d.main?.humidity,
      windSpeed: d.wind?.speed,
      description: d.weather?.[0]?.description,
      icon: d.weather?.[0]?.icon,
      main: d.weather?.[0]?.main,
    };
  }
}
