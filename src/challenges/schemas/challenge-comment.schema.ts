import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ChallengeCommentDocument = HydratedDocument<ChallengeComment>;

@Schema({ timestamps: true })
export class ChallengeComment {
  @Prop({ type: Types.ObjectId, required: true, ref: 'ChallengePost' })
  postId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, ref: 'Challenge' })
  challengeId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, ref: 'User' })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  content!: string;
}

export const ChallengeCommentSchema = SchemaFactory.createForClass(ChallengeComment);