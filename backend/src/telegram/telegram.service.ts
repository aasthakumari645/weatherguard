import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import TelegramBot from 'node-telegram-bot-api';
import { UsersService } from '../users/users.service';

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private bot: TelegramBot | null = null;
  private botUsername: string = '';

  constructor(private readonly usersService: UsersService) {}

  async onModuleInit() {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      this.logger.warn('TELEGRAM_BOT_TOKEN not set — Telegram bot disabled.');
      return;
    }
    try {
      this.bot = new TelegramBot(token, { polling: true });
      const me = await this.bot.getMe();
      this.botUsername = me.username || '';
      this.logger.log(`Telegram bot @${this.botUsername} started (long-polling).`);
      this.registerHandlers();
    } catch (err: any) {
      this.logger.error(`Failed to start Telegram bot: ${err?.message}`);
      this.bot = null;
    }
  }

  async onModuleDestroy() {
    if (this.bot) {
      try {
        await this.bot.stopPolling();
      } catch (e) {
        // swallow
      }
    }
  }

  getBotUsername(): string {
    return this.botUsername;
  }

  private registerHandlers() {
    if (!this.bot) return;

    this.bot.onText(/^\/start(?:\s+(\S+))?$/, async (msg, match) => {
      const chatId = msg.chat.id;
      const code = match?.[1]?.trim();
      const username = msg.from?.username;

      if (!code) {
        await this.bot!.sendMessage(
          chatId,
          [
            'Welcome to WeatherGuard.',
            '',
            'To link your account, open the dashboard, copy your unique linking code,',
            'and tap the "Open Telegram" button — or send:',
            '',
            '`/start YOUR_CODE`',
          ].join('\n'),
          { parse_mode: 'Markdown' },
        );
        return;
      }

      const user = await this.usersService.linkTelegramByCode(
        code,
        String(chatId),
        username,
      );
      if (!user) {
        await this.bot!.sendMessage(
          chatId,
          'Invalid or expired linking code. Please generate a new one in the dashboard.',
        );
        return;
      }
      const status =
        user.status === 'approved'
          ? 'Your account is approved — weather alerts will begin arriving on schedule.'
          : 'Your account is pending admin approval. You will start receiving alerts once approved.';
      await this.bot!.sendMessage(
        chatId,
        `Linked as *${user.email}*.\n\n${status}`,
        { parse_mode: 'Markdown' },
      );
    });

    this.bot.on('polling_error', (err) => {
      this.logger.debug(`polling_error: ${err.message}`);
    });
  }

  async sendMessage(chatId: string | number, text: string): Promise<boolean> {
    if (!this.bot) throw new Error('Telegram bot not initialized');
    await this.bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
    return true;
  }
}
