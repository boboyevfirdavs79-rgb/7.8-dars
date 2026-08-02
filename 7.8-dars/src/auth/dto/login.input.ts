import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty } from 'class-validator';

@InputType()
export class LoginInput {
  @Field()
  @IsEmail({}, { message: 'Email manzil noto\'g\'ri formatda' })
  email: string;

  @Field()
  @IsNotEmpty({ message: 'Parol kiritilishi shart' })
  password: string;
}
