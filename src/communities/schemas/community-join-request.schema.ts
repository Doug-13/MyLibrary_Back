import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CommunityJoinRequestDocument = HydratedDocument<CommunityJoinRequest>;

export enum JoinRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  CANCELED = 'canceled',
}

@Schema({ timestamps: true })
export class CommunityJoinRequest {
  @Prop({ type: Types.ObjectId, ref: 'Community', required: true, index: true })
  communityId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ type: [String], default: [] })
  answers!: string[];

  @Prop({
    type: String,
    enum: Object.values(JoinRequestStatus),
    default: JoinRequestStatus.PENDING,
  })
  status!: JoinRequestStatus;

  @Prop({ type: Types.ObjectId, ref: 'Users', default: null })
  reviewedBy?: Types.ObjectId;

  @Prop({ default: null })
  reviewedAt?: Date;
}

export const CommunityJoinRequestSchema =
  SchemaFactory.createForClass(CommunityJoinRequest);

CommunityJoinRequestSchema.index(
  { communityId: 1, userId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);