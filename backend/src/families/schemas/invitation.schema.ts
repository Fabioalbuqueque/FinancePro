import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type InvitationDocument = Invitation & Document;

@Schema({ timestamps: true, collection: 'invitations' })
export class Invitation {
  @Prop({ type: Types.ObjectId, ref: 'Family', required: true })
  familyId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  invitedBy: Types.ObjectId;

  @Prop({ required: true, enum: ['pending', 'accepted', 'rejected'], default: 'pending' })
  status: string;

  @Prop({ required: true, enum: ['admin', 'member'], default: 'member' })
  role: string;

  @Prop({ type: Date })
  expiresAt?: Date;
}

export const InvitationSchema = SchemaFactory.createForClass(Invitation);

// Índices unidimensionais
InvitationSchema.index({ familyId: 1 });
InvitationSchema.index({ email: 1 });
InvitationSchema.index({ status: 1 });

// Índice compósito
InvitationSchema.index({ familyId: 1, email: 1, status: 1 });

// Índice TTL para auto-exclusão de convites expirados (30 dias)
InvitationSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 86400 * 30, // 30 dias
    background: true,
  },
);
