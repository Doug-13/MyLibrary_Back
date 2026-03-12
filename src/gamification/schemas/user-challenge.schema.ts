import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserChallengeDocument = UserChallenge & Document;

@Schema({ timestamps: true, collection: 'user_challenges' })
export class UserChallenge {
    @Prop({ required: true })
    userId!: string;

    @Prop({ required: true })
    challengeId!: string;

    @Prop({ default: 0 })
    progress!: number;

    @Prop({ default: false })
    completed!: boolean;

    @Prop({ type: Date, default: null })
    completedAt!: Date | null;

    @Prop({ default: false })
    claimed!: boolean;
}

export const UserChallengeSchema = SchemaFactory.createForClass(UserChallenge);