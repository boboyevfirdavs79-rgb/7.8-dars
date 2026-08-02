import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('MAIL_HOST'),
      port: this.configService.get<number>('MAIL_PORT'),
      secure: this.configService.get<boolean>('MAIL_SECURE', false),
      auth: {
        user: this.configService.get<string>('MAIL_USER'),
        pass: this.configService.get<string>('MAIL_PASSWORD'),
      },
    });
  }

  async sendVerificationCode(email: string, code: string): Promise<void> {
    await this.sendMail(
      email,
      'Emailni tasdiqlash',
      `<p>Ro'yxatdan o'tishni yakunlash uchun tasdiqlash kodi: <b>${code}</b></p>
       <p>Kod 10 daqiqa davomida amal qiladi.</p>`,
    );
  }

  async sendResetCode(email: string, code: string): Promise<void> {
    await this.sendMail(
      email,
      'Parolni tiklash',
      `<p>Parolni tiklash uchun kod: <b>${code}</b></p>
       <p>Agar bu so'rovni siz yubormagan bo'lsangiz, bu xatni e'tiborsiz qoldiring.</p>`,
    );
  }

  private async sendMail(to: string, subject: string, html: string) {
    try {
      await this.transporter.sendMail({
        from: this.configService.get<string>('MAIL_FROM', 'no-reply@example.com'),
        to,
        subject,
        html,
      });
    } catch (error) {
      this.logger.error(`Email yuborishda xatolik: ${to}`, error);
      throw error;
    }
  }
}
