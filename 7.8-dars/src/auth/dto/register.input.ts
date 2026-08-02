import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

@InputType()
export class RegisterInput {
  @Field()
  @IsNotEmpty({ message: 'Ism-familiya kiritilishi shart' })
  @MaxLength(150)
  fullName: string;

  @Field()
  @IsEmail({}, { message: 'Email manzil noto\'g\'ri formatda' })
  email: string;

  @Field()
  @MinLength(6, { message: 'Parol kamida 6 belgidan iborat bo\'lishi kerak' })
  @MaxLength(64)
  password: string;
}
