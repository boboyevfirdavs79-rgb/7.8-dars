import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
@Entity('users')
export class User {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ length: 150 })
  fullName: string;

  @Field()
  @Column({ unique: true })
  email: string;

  // Maxfiy
  @Column()
  password: string;

  @Field()
  @Column({ default: false })
  isVerified: boolean;

  // Tasdiqlash kodi
  @Column({ nullable: true })
  verificationCode: string | null;

  @Column({ type: 'datetime', nullable: true })
  verificationCodeExpires: Date | null;

  // Tiklash kodi
  @Column({ nullable: true })
  resetCode: string | null;

  @Column({ type: 'datetime', nullable: true })
  resetCodeExpires: Date | null;

  // Refresh token hash
  @Column({ nullable: true })
  refreshTokenHash: string | null;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
