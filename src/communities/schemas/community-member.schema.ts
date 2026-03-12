import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CommunityMemberDocument = HydratedDocument<CommunityMember>;

export enum CommunityMemberRole {
  OWNER = 'owner',
  MODERATOR = 'moderator',
  MEMBER = 'member',
}

export enum CommunityMemberStatus {
  ACTIVE = 'active',
  MUTED = 'muted',
  REMOVED = 'removed',
}

@Schema({ timestamps: true })
export class CommunityMember {
  @Prop({ type: Types.ObjectId, ref: 'Community', required: true, index: true })
  communityId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Users', required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({
    type: String,
    enum: Object.values(CommunityMemberRole),
    default: CommunityMemberRole.MEMBER,
  })
  role!: CommunityMemberRole;

  @Prop({
    type: String,
    enum: Object.values(CommunityMemberStatus),
    default: CommunityMemberStatus.ACTIVE,
  })
  status!: CommunityMemberStatus;

  @Prop({ default: null })
  joinedAt?: Date;
}

export const CommunityMemberSchema = SchemaFactory.createForClass(CommunityMember);

CommunityMemberSchema.index({ communityId: 1, userId: 1 }, { unique: true });