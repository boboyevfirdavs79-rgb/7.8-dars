import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

import { User } from './entities/user.entity';
import { RegisterInput } from './dto/register.input';
import { LoginInput } from './dto/login.input';
import { VerifyCodeInput } from './dto/verify-code.input';
import { ForgotPasswordInput } from './dto/forgot-password.input';
import { ResetPasswordInput } from './dto/reset-password.input';
import { RefreshTokenInput } from './dto/refresh-token.input';
import { AuthResponse, MessageResponse } from './models/auth.model';
import { MailService } from './mail/mail.service';

const CODE_TTL_MINUTES = 10;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
  ) {}

  // ---------- Yordamchi funksiyalar ----------

  private generateCode(): string {
    // 6 xonali kod
    return crypto.randomInt(100000, 999999).toString();
  }

  private getExpiryDate(): Date {
    return new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);
  }

  // Access + refresh token yaratadi va hashini DB'ga yozadi
  private async issueTokens(user: User): Promise<{ accessToken: string; refreshToken: string }> {
    const payload = { sub: user.id, email: user.email };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '30d'),
    });

    user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await this.userRepository.save(user);

    return { accessToken, refreshToken };
  }

  // ---------- 1. Register ----------

  async register(input: RegisterInput): Promise<MessageResponse> {
    const existing = await this.userRepository.findOne({
      where: { email: input.email },
    });

    if (existing && existing.isVerified) {
      throw new ConflictException('Bu email allaqachon ro\'yxatdan o\'tgan');
    }

    const hashedPassword = await bcrypt.hash(input.password, 10);
    const code = this.generateCode();
    const expires = this.getExpiryDate();

    if (existing && !existing.isVerified) {
      // Tasdiqlanmagan — yangilaymiz
      existing.fullName = input.fullName;
      existing.password = hashedPassword;
      existing.verificationCode = code;
      existing.verificationCodeExpires = expires;
      await this.userRepository.save(existing);
    } else {
      const user = this.userRepository.create({
        fullName: input.fullName,
        email: input.email,
        password: hashedPassword,
        isVerified: false,
        verificationCode: code,
        verificationCodeExpires: expires,
      });
      await this.userRepository.save(user);
    }

    await this.mailService.sendVerificationCode(input.email, code);

    return {
      success: true,
      message: 'Tasdiqlash kodi emailingizga yuborildi',
    };
  }

  // ---------- 2. Verify code ----------

  async verifyCode(input: VerifyCodeInput): Promise<AuthResponse> {
    const user = await this.userRepository.findOne({
      where: { email: input.email },
    });

    if (!user) {
      throw new NotFoundException('Foydalanuvchi topilmadi');
    }

    if (user.isVerified) {
      throw new BadRequestException('Email allaqachon tasdiqlangan');
    }

    if (!user.verificationCode || user.verificationCode !== input.code) {
      throw new BadRequestException('Kod noto\'g\'ri');
    }

    if (!user.verificationCodeExpires || user.verificationCodeExpires < new Date()) {
      throw new BadRequestException('Kod muddati tugagan, qaytadan so\'rang');
    }

    user.isVerified = true;
    user.verificationCode = null;
    user.verificationCodeExpires = null;
    await this.userRepository.save(user);

    const { accessToken, refreshToken } = await this.issueTokens(user);

    return { accessToken, refreshToken, user };
  }

  // ---------- 3. Login ----------

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await this.userRepository.findOne({
      where: { email: input.email },
    });

    if (!user) {
      throw new UnauthorizedException('Email yoki parol noto\'g\'ri');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Email yoki parol noto\'g\'ri');
    }

    if (!user.isVerified) {
      throw new UnauthorizedException('Email tasdiqlanmagan. Avval kodni tasdiqlang');
    }

    const { accessToken, refreshToken } = await this.issueTokens(user);

    return { accessToken, refreshToken, user };
  }

  // ---------- 4. Refresh token ----------

  async refreshToken(input: RefreshTokenInput): Promise<AuthResponse> {
    let payload: { sub: string; email: string };

    try {
      payload = await this.jwtService.verifyAsync(input.refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token yaroqsiz');
    }

    const user = await this.userRepository.findOne({ where: { id: payload.sub } });

    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('Refresh token yaroqsiz');
    }

    const matches = await bcrypt.compare(input.refreshToken, user.refreshTokenHash);
    if (!matches) {
      throw new UnauthorizedException('Refresh token yaroqsiz');
    }

    // Rotatsiya: eskisi bekor, yangisi beriladi
    const { accessToken, refreshToken } = await this.issueTokens(user);

    return { accessToken, refreshToken, user };
  }

  // ---------- 5. Logout ----------

  async logout(userId: string): Promise<MessageResponse> {
    await this.userRepository.update(userId, { refreshTokenHash: null });
    return { success: true, message: 'Tizimdan chiqildi' };
  }

  // ---------- 6. Forgot password ----------

  async forgotPassword(input: ForgotPasswordInput): Promise<MessageResponse> {
    const user = await this.userRepository.findOne({
      where: { email: input.email },
    });

    // Email enumeration'dan himoya: har doim success qaytaramiz
    if (user) {
      const code = this.generateCode();
      user.resetCode = code;
      user.resetCodeExpires = this.getExpiryDate();
      await this.userRepository.save(user);
      await this.mailService.sendResetCode(user.email, code);
    }

    return {
      success: true,
      message: 'Agar bunday email mavjud bo\'lsa, tiklash kodi yuborildi',
    };
  }

  // ---------- 7. Reset password ----------

  async resetPassword(input: ResetPasswordInput): Promise<MessageResponse> {
    const user = await this.userRepository.findOne({
      where: { email: input.email },
    });

    if (!user || !user.resetCode || user.resetCode !== input.code) {
      throw new BadRequestException('Kod noto\'g\'ri');
    }

    if (!user.resetCodeExpires || user.resetCodeExpires < new Date()) {
      throw new BadRequestException('Kod muddati tugagan, qaytadan so\'rang');
    }

    user.password = await bcrypt.hash(input.newPassword, 10);
    user.resetCode = null;
    user.resetCodeExpires = null;
    // Xavfsizlik: parol o'zgarsa eski sessiyalar bekor bo'ladi
    user.refreshTokenHash = null;
    await this.userRepository.save(user);

    return {
      success: true,
      message: 'Parol muvaffaqiyatli yangilandi',
    };
  }

  // ---------- 8. Kodni qayta yuborish ----------

  async resendVerificationCode(email: string): Promise<MessageResponse> {
    const user = await this.userRepository.findOne({ where: { email } });

    if (!user) {
      throw new NotFoundException('Foydalanuvchi topilmadi');
    }
    if (user.isVerified) {
      throw new BadRequestException('Email allaqachon tasdiqlangan');
    }

    const code = this.generateCode();
    user.verificationCode = code;
    user.verificationCodeExpires = this.getExpiryDate();
    await this.userRepository.save(user);
    await this.mailService.sendVerificationCode(email, code);

    return { success: true, message: 'Kod qayta yuborildi' };
  }
}
