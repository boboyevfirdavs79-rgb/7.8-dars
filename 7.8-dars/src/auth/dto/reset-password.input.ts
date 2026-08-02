import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, Length, MinLength, MaxLength } from 'class-validator';

@InputType()
export class ResetPasswordInput {
  @Field()
  @IsEmail({}, { message: 'Email manzil noto\'g\'ri formatda' })
  email: string;

  @Field()
  @IsNotEmpty({ message: 'Kod kiritilishi shart' })
  @Length(4, 6)
  code: string;

  @Field()
  @MinLength(6, { message: 'Yangi parol kamida 6 belgidan iborat bo\'lishi kerak' })
  @MaxLength(64)
  newPassword: string;
}
