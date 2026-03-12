import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ChallengeParticipantDocument = HydratedDocument<ChallengeParticipant>;

export enum InviteStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  DECLINED = 'declined',
  LEFT = 'left',
}

@Schema({ timestamps: true })
export class ChallengeParticipant {
  @Prop({ type: Types.ObjectId, required: true, ref: 'Challenge' })
  challengeId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({ required: true, enum: ['creator', 'participant'], default: 'participant' })
  role!: 'creator' | 'participant';

  @Prop({ required: true, enum: Object.values(InviteStatus), default: InviteStatus.PENDING })
  inviteStatus!: InviteStatus;

  @Prop({ default: 0 })
  progressValue!: number;

  @Prop()
  joinedAt?: Date;

  @Prop()
  leftAt?: Date;

  @Prop()
  completedAt?: Date;
}

export const ChallengeParticipantSchema =
  SchemaFactory.createForClass(ChallengeParticipant);

ChallengeParticipantSchema.index({ challengeId: 1, userId: 1 }, { unique: true });