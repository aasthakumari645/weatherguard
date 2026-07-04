import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AlertLogDocument = HydratedDocument<AlertLog>;

@Schema({ collection: 'alert_logs', timestamps: true })
export class AlertLog {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop()
  email: string;

  @Prop()
  city: string;

  @Prop()
  chatId: string;

  @Prop()
  message: string;

  @Prop()
  temperature: number;

  @Prop()
  description: string;

  @Prop({ required: true, enum: ['sent', 'failed'] })
  status: 'sent' | 'failed';

  @Prop()
  error: string;
}

export const AlertLogSchema = SchemaFactory.createForClass(AlertLog);
