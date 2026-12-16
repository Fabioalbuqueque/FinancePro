import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type TransactionDocument = Transaction & Document;

@Schema({ timestamps: true, collection: 'transactions' })
export class Transaction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, enum: ['user', 'family'] })
  ownerType: string;

  @Prop({ type: Types.ObjectId, required: true })
  ownerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Account', required: true })
  accountId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Category' })
  categoryId?: Types.ObjectId;

  @Prop({ required: true, enum: ['income', 'expense', 'transfer'] })
  type: string;

  @Prop({ required: true, min: 0 })
  amountCents: number;

  @Prop({ required: true, trim: true })
  description: string;

  @Prop({ required: true, enum: ['pending', 'paid', 'cancelled'], default: 'paid' })
  status: string;

  @Prop({ required: true })
  date: Date;

  @Prop({ type: Types.ObjectId, ref: 'Transaction' })
  transferId?: Types.ObjectId;
}

export const TransactionSchema = SchemaFactory.createForClass(Transaction);

// Índices unidimensionais
TransactionSchema.index({ userId: 1 });
TransactionSchema.index({ ownerId: 1 });
TransactionSchema.index({ ownerType: 1 });
TransactionSchema.index({ status: 1 });
TransactionSchema.index({ type: 1 });
TransactionSchema.index({ date: 1 });
TransactionSchema.index({ transferId: 1 });
TransactionSchema.index({ accountId: 1 });
TransactionSchema.index({ categoryId: 1 });

// Índices compósitos (ordem importa para performance)
TransactionSchema.index({ ownerId: 1, date: -1 });
TransactionSchema.index({ ownerType: 1, ownerId: 1, date: -1 });
TransactionSchema.index({ accountId: 1, date: -1 });
TransactionSchema.index({ categoryId: 1, date: -1 });
TransactionSchema.index({ userId: 1, createdAt: -1 });
