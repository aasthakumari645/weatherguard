import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

export type UserStatus = 'pending' | 'approved' | 'rejected';
export type AuthProvider = 'google' | 'github' | 'dev';

@Schema({ collection: 'users', timestamps: true })
export class User {
  @Prop({ required: true, index: true })
  email: string;

  @Prop()
  name: string;

  @Prop()
  avatarUrl: string;

  @Prop({ required: true, enum: ['google', 'github', 'dev'] })
  provider: AuthProvider;

  @Prop({ index: true })
  providerId: string;

  @Prop({ default: false })
  isAdmin: boolean;

  @Prop({ required: true, enum: ['pending', 'approved', 'rejected'], default: 'pending' })
  status: UserStatus;

  @Prop()
  city: string;

  @Prop()
  reason: string;

  @Prop({ index: true })
  telegramLinkCode: string;

  @Prop()
  telegramChatId: string;

  @Prop()
  telegramUsername: string;

  @Prop({ default: true })
  alertsEnabled: boolean;

  @Prop()
  approvedAt: Date;

  @Prop()
  approvedBy: string;

  @Prop()
  lastAlertAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
