import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, Length } from 'class-validator';

@InputType()
export class VerifyCodeInput {
  @Field()
  @IsEmail({}, { message: 'Email manzil noto\'g\'ri formatda' })
  email: string;

  @Field()
  @IsNotEmpty({ message: 'Tasdiqlash kodi kiritilishi shart' })
  @Length(4, 6, { message: 'Kod 4-6 xonali bo\'lishi kerak' })
  code: string;
}
