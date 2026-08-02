import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterInput } from './dto/register.input';
import { LoginInput } from './dto/login.input';
import { VerifyCodeInput } from './dto/verify-code.input';
import { ForgotPasswordInput } from './dto/forgot-password.input';
import { ResetPasswordInput } from './dto/reset-password.input';
import { RefreshTokenInput } from './dto/refresh-token.input';
import { AuthResponse, MessageResponse } from './models/auth.model';
import { User } from './entities/user.entity';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Mutation(() => MessageResponse, {
    description: 'Ro\'yxatdan o\'tish, emailga tasdiqlash kodi yuboriladi',
  })
  register(@Args('input') input: RegisterInput): Promise<MessageResponse> {
    return this.authService.register(input);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Mutation(() => AuthResponse, {
    description: 'Ro\'yxatdan o\'tishni tasdiqlash kodi orqali yakunlash',
  })
  verifyCode(@Args('input') input: VerifyCodeInput): Promise<AuthResponse> {
    return this.authService.verifyCode(input);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Mutation(() => MessageResponse, {
    description: 'Tasdiqlash kodini qayta yuborish',
  })
  resendVerificationCode(@Args('email') email: string): Promise<MessageResponse> {
    return this.authService.resendVerificationCode(email);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Mutation(() => AuthResponse, { description: 'Tizimga kirish' })
  login(@Args('input') input: LoginInput): Promise<AuthResponse> {
    return this.authService.login(input);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Mutation(() => AuthResponse, { description: 'Access token yangilash' })
  refreshToken(@Args('input') input: RefreshTokenInput): Promise<AuthResponse> {
    return this.authService.refreshToken(input);
  }

  @UseGuards(JwtAuthGuard)
  @Mutation(() => MessageResponse, { description: 'Tizimdan chiqish' })
  logout(@CurrentUser() user: User): Promise<MessageResponse> {
    return this.authService.logout(user.id);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Mutation(() => MessageResponse, {
    description: 'Parolni unutganda tiklash kodini so\'rash',
  })
  forgotPassword(@Args('input') input: ForgotPasswordInput): Promise<MessageResponse> {
    return this.authService.forgotPassword(input);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Mutation(() => MessageResponse, {
    description: 'Tiklash kodi orqali yangi parol o\'rnatish',
  })
  resetPassword(@Args('input') input: ResetPasswordInput): Promise<MessageResponse> {
    return this.authService.resetPassword(input);
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => User, { description: 'Joriy foydalanuvchi' })
  me(@CurrentUser() user: User): User {
    return user;
  }
}
